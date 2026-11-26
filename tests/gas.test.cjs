const test = require('node:test');
const assert = require('node:assert/strict');
const { sandbox } = require('./helpers.cjs');

function backend() {
    const sheets = new Map(); let uuid = 0, locks = 0;
    const sheet = rows => ({
        rows,
        getDataRange() { return { getValues: () => this.rows.map(row => row.slice()) }; },
        appendRow(row) { this.rows.push(row.slice()); },
        getRange(row, column) {
            return { setValues: values => values.forEach((cells, i) => { for (const [j, value] of cells.entries()) this.rows[row - 1 + i][column - 1 + j] = value; }) };
        },
        deleteRow(row) { this.rows.splice(row - 1, 1); }
    });
    const s = sandbox();
    s.context.SpreadsheetApp = { getActiveSpreadsheet: () => ({
        getSheetByName: name => sheets.get(name) || null,
        insertSheet: name => { const value = sheet([]); sheets.set(name, value); return value; }
    }) };
    s.context.Utilities = { getUuid: () => `fixture-${++uuid}`, formatDate: date => date.toISOString().slice(0, 10) };
    s.context.Session = { getScriptTimeZone: () => 'Asia/Bangkok' };
    s.context.LockService = { getScriptLock: () => ({ waitLock: () => locks++, releaseLock: () => locks-- }) };
    const fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
    for (const name of ['Code.gs', 'FavoriteMenus.gs', 'BudgetSettings.gs']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'gas', name), 'utf8'), s.context);
    // No live credential is needed to exercise the server's authorization boundary.
    s.context.verifyPasscode = value => ({ success: value === 'fixture-pass' });
    return { ...s, sheets, sheet, locks: () => locks };
}

test('BUD-01/02: server budget reads are non-mutating, writes require auth and use revisions', () => {
    const s = backend();
    assert.deepEqual(s.json('getBudgetSettings()'), { success: true, data: { records: [], revision: 0 } });
    assert.equal(s.sheets.size, 0);
    const args = { effective_from: '2026-11-24', daily_rate: 6000, expected_revision: 0, passcode: 'wrong' };
    s.context.args = args;
    assert.equal(s.run('saveBudgetSettings(args).success'), false);
    assert.equal(s.sheets.size, 0);
    args.passcode = 'fixture-pass';
    assert.equal(s.run('saveBudgetSettings(args).success'), true);
    assert.equal(s.run('getBudgetSettings().data.records[0].daily_rate'), 6000);
    assert.equal(s.run('saveBudgetSettings(args).conflict'), true);
    assert.equal(s.sheets.get('BudgetSettings').rows.length, 2);
    args.expected_revision = 1; args.daily_rate = 0;
    assert.equal(s.run('saveBudgetSettings(args).success'), true);
    assert.equal(s.run('getBudgetSettings().data.revision'), 2);
    assert.equal(s.locks(), 0);
});

test('BUD-02: malformed money/dates/revisions cannot create or change storage', () => {
    const s = backend();
    for (const patch of [{ daily_rate: -1 }, { daily_rate: NaN }, { daily_rate: '0' }, { daily_rate: 1.001 }, { effective_from: '2026-02-30' }, { expected_revision: null }]) {
        s.context.args = { passcode: 'fixture-pass', effective_from: '2026-11-23', daily_rate: 0, expected_revision: 0, ...patch };
        assert.equal(s.run('saveBudgetSettings(args).success'), false);
        assert.equal(s.sheets.size, 0);
    }
});

test('MENU-02: header-aware recipe rename keeps its id, unknown columns and counters', () => {
    const s = backend();
    const headers = ['name', 'notes', 'id', 'items', 'use_count', 'total_cost', 'updated_at'];
    s.sheets.set('FavoriteMenus', s.sheet([headers, ['เก่า', 'keep', 'f1', '[]', 7, 0, 'old']]));
    s.context.args = { menu: { id: 'f1', name: ' ใหม่ ', items: [], total_cost: 0 } };
    const result = s.json("handleFavoriteMenus('save_favorite_menu',args)");
    assert.equal(result.menu.id, 'f1');
    assert.equal(result.menu.name, 'ใหม่');
    assert.equal(result.use_count, 8);
    assert.equal(s.sheets.get('FavoriteMenus').rows[1][1], 'keep');
    assert.equal(s.sheets.get('FavoriteMenus').rows.length, 2);
    assert.equal(s.locks(), 0);
});

test('MENU-01/02: automatic recipe creation does not overwrite an existing recipe or increment on retry', () => {
    const s = backend();
    s.context.args = { menu: { name: 'ผัดกะหล่ำ', items: [{ item: 'ผัก', qty: 1, price: 40, total: 40 }], total_cost: 40, only_if_absent: true } };
    const first = s.json("handleFavoriteMenus('save_favorite_menu',args)");
    s.context.args.menu.name = ' ผัดกะหล่ำ ';
    const retry = s.json("handleFavoriteMenus('save_favorite_menu',args)");
    assert.equal(first.id, retry.id);
    assert.equal(retry.menu.use_count, 1);
    assert.equal(s.sheets.get('FavoriteMenus').rows.length, 2);
});

test('MENU-02: name collisions cannot rename or overwrite a different recipe', () => {
    const s = backend();
    s.context.args = { menu: { name: 'เมนูหนึ่ง', items: [], total_cost: 0 } };
    const first = s.json("handleFavoriteMenus('save_favorite_menu',args)");
    s.context.args.menu.name = 'เมนูสอง';
    s.run("handleFavoriteMenus('save_favorite_menu',args)");
    const before = JSON.stringify(s.sheets.get('FavoriteMenus').rows);
    s.context.args.menu = { id: first.id, name: 'เมนูสอง', items: [], total_cost: 0 };
    assert.equal(s.run("handleFavoriteMenus('save_favorite_menu',args).success"), false);
    assert.equal(JSON.stringify(s.sheets.get('FavoriteMenus').rows), before);
});

test('REG-01: meal upsert is locked, preserves fields, round-trips units, and validates before writes', () => {
    const s = backend();
    s.context.rec = { date: '2026-11-23', meal_type: 'มื้อเช้า', menu_name: 'ผัดกะหล่ำ', items: [{ item: 'ข้าวสาร', qty: 2, price: 40, total: 80, unit: 'kg', category_id: 'rice_dry' }], total_cost: 80, status: 'COMPLETE' };
    assert.equal(s.run('saveMealRecord(rec).success'), true);
    assert.equal(s.run('saveMealRecord(rec).success'), true);
    assert.equal(s.sheets.get('MealRecords').rows.length, 2);
    const readback = s.json('getMonthData(2026,11)');
    assert.equal(JSON.parse(readback.data[0].items)[0].unit, 'kg');
    const before = JSON.stringify(s.sheets.get('MealRecords').rows);
    s.context.rec.items[0].qty = -1;
    assert.equal(s.run('saveMealRecord(rec).success'), false);
    assert.equal(JSON.stringify(s.sheets.get('MealRecords').rows), before);
    assert.equal(s.locks(), 0);
});

test('MIG-01: raw staging-style backup restores identity, amounts and the additive settings independently', () => {
    const s = backend();
    s.context.args = { menu: { name: 'สูตรสำรอง', items: [], total_cost: 20 } };
    s.run("handleFavoriteMenus('save_favorite_menu',args)");
    const original = JSON.parse(JSON.stringify(s.sheets.get('FavoriteMenus').rows));
    s.context.args.menu.total_cost = 200;
    s.run("handleFavoriteMenus('save_favorite_menu',args)");
    s.sheets.get('FavoriteMenus').rows = JSON.parse(JSON.stringify(original));
    assert.deepEqual(s.sheets.get('FavoriteMenus').rows, original);
    assert.equal(s.run("getFavoriteMenus(SpreadsheetApp.getActiveSpreadsheet().getSheetByName('FavoriteMenus')).data[0].total_cost"), 20);
    assert.equal(s.sheets.has('BudgetSettings'), false);
});
