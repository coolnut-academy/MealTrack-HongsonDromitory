const test = require('node:test');
const assert = require('node:assert/strict');
const { sandbox } = require('./helpers.cjs');

function setup() { return sandbox(['js/config.js', 'js/reportData.js', 'js/standardPrices.js', 'js/budgetSettings.js']); }
function report(s, records) {
    s.context.fixture = records;
    return s.json("ReportData.buildReportSnapshot(fixture,{start:'2026-11-01',end:'2026-12-31'})");
}
const meal = items => ({ date: '2026-11-23', meal_type: 'มื้อเช้า', items, total_cost: items.reduce((sum, r) => sum + (r.total || 0), 0), status: 'COMPLETE' });

test('BUD-03: effective rates include zero and preserve the previous period', () => {
    const s = setup();
    s.run("BudgetSettings.records=[{effective_from:'2026-11-24',daily_rate:6000,revision:1},{effective_from:'2026-11-25',daily_rate:0,revision:2}]");
    assert.equal(s.run("BudgetSettings.sumForDates(['2026-11-23','2026-11-24','2026-11-25'])"), 11780);
    assert.equal(s.run("BudgetSettings.resolveForDate('2026-11-22')"), 5780);
    assert.equal(s.run('BudgetSettings.sumForDates([])'), 0);
});

test('BUD-02: blank, negatives, nonfinite, excessive precision and impossible dates are rejected', () => {
    const s = setup();
    for (const value of ['', '-1', 'Infinity', 'text', '1.001']) {
        s.context.value = value;
        assert.throws(() => s.run("BudgetSettings.validate(value,'2026-11-23')"));
    }
    assert.equal(s.run("BudgetSettings.validate('0','2026-11-23')"), 0);
    assert.throws(() => s.run("BudgetSettings.validate('40','2026-02-30')"));
});

test('CAT-01/CAT-02: legacy master round-trip has 3 ingredient groups plus gas, preserves all prices and units', () => {
    const s = setup();
    const before = s.json('DEFAULT_STANDARD_PRICES');
    const mapped = s.json('StandardPrices.mergeWithDefaults(DEFAULT_STANDARD_PRICES)');
    const flattened = data => data.categories.flatMap(c => c.items).sort((a, b) => a.name.localeCompare(b.name));
    assert.deepEqual(flattened(mapped), flattened(before));
    assert.deepEqual(mapped.categories.map(c => c.id), ['meat', 'rice_dry', 'produce', 'cooking_gas']);
    s.context.mapped = mapped;
    assert.deepEqual(s.json('StandardPrices.mergeWithDefaults(mapped)'), mapped);
    assert.ok(mapped.categories.find(c => c.id === 'rice_dry').items.some(i => i.name === 'ข้าวสาร'));
    assert.ok(mapped.categories.find(c => c.id === 'rice_dry').items.some(i => i.name === 'ไข่ไก่'));
});

test('PRICE-01: historical Admin examples produce 40 and 180 without reading current prices', () => {
    const s = setup();
    const records = [meal([{ item: 'ข้าวสาร', qty: 771, price: 40, total: 30840, unit: 'กิโลกรัม' }, { item: 'หมูแดง', qty: 120.5, price: 180, total: 21690, unit: 'กิโลกรัม' }])];
    const original = JSON.stringify(records);
    const result = report(s, records);
    assert.equal(result.rows.find(r => r.name === 'ข้าวสาร').unitPrice, 40);
    assert.equal(result.rows.find(r => r.name === 'หมูแดง').unitPrice, 180);
    assert.equal(JSON.stringify(records), original);
});

test('PRICE-02: weighted price is 46, not the arithmetic mean of 40 and 50', () => {
    const result = report(setup(), [meal([{ item: 'ข้าวสาร', qty: 2, price: 40, total: 80, unit: 'kg' }, { item: 'ข้าวสาร', qty: 3, price: 50, total: 150, unit: 'กิโลกรัม' }])]);
    assert.equal(result.rows.length, 1);
    assert.equal(result.rows[0].qty, 5);
    assert.equal(result.rows[0].total, 230);
    assert.equal(result.rows[0].unitPrice, 46);
    assert.equal(result.rows[0].priceBasis, 'weighted');
});

test('PRICE-03: mixed units split, explicit zero totals survive, tiny quantities retain precision', () => {
    const result = report(setup(), [meal([
        { item: 'ข้าวสาร', qty: 2, price: 40, total: 0, unit: 'kg' },
        { item: 'ข้าวสาร', qty: 1, price: 100, total: 100, unit: 'ถุง' },
        { item: 'custom', qty: 0.0001, price: 100, total: 0.01, unit: 'กิโลกรัม', category_id: 'produce' }
    ])]);
    assert.equal(result.rows.length, 3);
    assert.equal(result.rows.find(r => r.unit === 'กิโลกรัม' && r.name === 'ข้าวสาร').total, 0);
    assert.equal(result.rows.find(r => r.name === 'custom').qty, 0.0001);
});

test('PRICE-03/CAT-03: negative and zero quantities stay visible with an unknown unit price', () => {
    const result = report(setup(), [meal([{ item: 'หมูแดง', qty: -1, price: 40, total: -40, unit: 'kg' }, { item: 'แก๊สหุงต้ม', qty: 0, price: 650, total: 10, unit: 'ถัง' }])]);
    assert.equal(result.rows.length, 2);
    assert.ok(result.rows.every(r => r.unitPrice === null));
    assert.equal(result.totals.item, -30);
    assert.equal(result.totals.gas, 10);
    assert.equal(result.totals.ingredient, -40);
});

test('CAT-03/REP-01: gas is counted once and meal/item discrepancy is disclosed', () => {
    const s = setup();
    const records = [meal([{ item: 'ข้าวสาร', qty: 2, price: 40, total: 80, unit: 'kg' }, { item: 'แก๊สหุงต้ม', qty: 1, price: 650, total: 650, unit: 'ถัง' }])];
    records[0].total_cost = 740;
    const result = report(s, records);
    assert.equal(result.totals.ingredient + result.totals.gas, 730);
    assert.equal(result.totals.delta, 10);
    assert.equal(result.ingredientRows.length, 1);
    assert.equal(result.gasRows.length, 1);
    assert.equal(result.rows.find(r => r.name === 'ข้าวสาร').share, 80 / 730);
});

test('CAT-02/PRICE-03: malformed rows and missing amounts do not become a complete zero total', () => {
    const result = report(setup(), [{ date: '2026-11-23', meal_type: 'มื้อเช้า', total_cost: 10, items: [{ item: 'unknown', qty: 1, unit: 'ขวด' }, null] }]);
    assert.equal(result.totals.incomplete, true);
    assert.equal(result.rows[0].total, null);
    assert.equal(result.rows[0].unitPrice, null);
    assert.ok(result.diagnostics.length);
});

test('REP-02: range reader loads all months without changing the calendar or calling mutations', async () => {
    const s = setup(), calls = [];
    s.context.monthData = { sentinel: 'unchanged' };
    s.context.API.getMonthData = async (year, month) => {
        calls.push([year, month]);
        return { success: true, data: [{ date: month === 12 ? '2026-12-31' : '2027-01-01', meal_type: 'มื้อเช้า', items: [], total_cost: 1 }] };
    };
    s.context.API.getStandardPrices = async () => ({ success: true, data: null });
    const snapshot = await s.run("ReportData.loadRange('2026-12-31','2027-01-01')");
    assert.equal(snapshot.complete, true);
    assert.equal(snapshot.meals.length, 2);
    assert.deepEqual(calls.sort(), [[2026, 12], [2027, 1]]);
    assert.deepEqual(s.context.monthData, { sentinel: 'unchanged' });
});

test('REP-02: one failed month makes the report incomplete', async () => {
    const s = setup();
    s.context.API.getMonthData = async (_, month) => ({ success: month === 11, data: [] });
    s.context.API.getStandardPrices = async () => ({ success: true, data: null });
    const snapshot = await s.run("ReportData.loadRange('2026-11-01','2026-12-31')");
    assert.equal(snapshot.complete, false);
    assert.equal(snapshot.missingMonths[0], '2026-12');
});

test('REP-02/MIG-01: refresh removes server-deleted rows and archives unsent legacy records as drafts', () => {
    const s = sandbox(['js/calendar.js']);
    s.run("currentYear=2026;currentMonth=11;monthData={'2026-11-23':{'มื้อเช้า':{menu_name:'old',items:[],_localSaveTime:1}},'2026-12-01':{'มื้อเช้า':{menu_name:'keep'}}};organizeMonthDataCache([])");
    assert.equal(s.run("monthData['2026-11-23']"), undefined);
    assert.equal(s.run("monthData['2026-12-01']['มื้อเช้า'].menu_name"), 'keep');
    assert.ok(s.store.has('meal_pending_2026-11-23_มื้อเช้า'));
});

test('MENU-04: a low-ranked recipe is searchable beyond the first 30', () => {
    const s = sandbox(['js/favoriteMenus.js']);
    s.run("FavoriteMenus._saveToCache(Array.from({length:40},(_,i)=>({id:String(i),name:'เมนู '+i,use_count:40-i,items:[]})))");
    assert.equal(s.run("FavoriteMenus.search('เมนู 39')[0].id"), '39');
});

test('PRICE-03: ambiguous legacy master units cannot silently pick the first unit', () => {
    const s = setup();
    s.context.masters = { '2026-11': { categories: [{ name: 'อาหารแห้ง/เครื่องปรุง', items: [{ name: 'custom', unit: 'ถุง', price: 10 }, { name: 'custom', unit: 'ขวด', price: 20 }] }] } };
    const meta = s.json("ReportData.metadata({item:'custom'},'2026-11-23',masters)");
    assert.equal(meta.unit, '');
    assert.equal(meta.provenance, 'unknown');
});

test('CAT-02/MIG-01: unknown legacy category remains attached to an item after repeated projections', () => {
    const s = setup();
    s.run("const unknown={categories:[{name:'อาหารสดอื่นที่ยังไม่ยืนยัน',items:[{name:'custom',unit:'กล่อง',price:9}]}]}; const once=CategoryPolicy.projectMaster(unknown);const twice=CategoryPolicy.projectMaster(once)");
    assert.equal(s.run("twice.categories.find(c=>c.id==='review').items[0].legacy_category"), 'อาหารสดอื่นที่ยังไม่ยืนยัน');
    assert.equal(s.run("twice.categories.find(c=>c.id==='review').items[0].price"), 9);
});

test('CAT-02/MIG-01: persisted monthly catalog remains readable by the baseline frontend without duplicate defaults', () => {
    const s = setup();
    const serialized = s.json('CategoryPolicy.legacyMaster(StandardPrices.mergeWithDefaults(DEFAULT_STANDARD_PRICES))');
    assert.deepEqual(new Set(serialized.categories.map(c => c.name)), new Set(['อาหารสด', 'อาหารแห้ง/เครื่องปรุง', 'ผักสดและผลไม้', 'แก๊สหุงต้ม']));
    const old = sandbox();
    const vm = require('node:vm'), cp = require('node:child_process');
    const source = cp.execFileSync('git', ['show', '57fba445e04d337dd2c6106bd1ba94663eef1e12:js/standardPrices.js'], { encoding: 'utf8' });
    vm.runInContext(source, old.context);
    old.context.catalog = serialized;
    assert.equal(old.run('StandardPrices.mergeWithDefaults(catalog).categories.reduce((sum,c)=>sum+c.items.length,0)'), 72);
    s.context.catalog = serialized;
    assert.equal(s.run('StandardPrices.mergeWithDefaults(catalog).categories.reduce((sum,c)=>sum+c.items.length,0)'), 72);
});

test('MENU-03/MIG-01: recovery preview is read-only, preserves actual ingredients, and flags variants', () => {
    const s = sandbox(['js/reportData.js', 'js/favoriteMenus.js', 'js/menuRecovery.js']);
    s.context.records = [
        { date: '2026-11-23', meal_type: 'มื้อเช้า', menu_name: 'ชื่อเดียว', total_cost: 40, items: [{ item: 'ผัก', qty: 1, price: 40, total: 40 }] },
        { date: '2026-11-24', meal_type: 'มื้อเช้า', menu_name: 'ชื่อเดียว', total_cost: 80, items: [{ item: 'ผัก', qty: 2, price: 40, total: 80 }] },
        { date: '2026-11-25', meal_type: 'มื้อเช้า', menu_name: 'ไม่มีข้อมูล', items: 'broken' }
    ];
    const before = JSON.stringify(s.context.records);
    const result = s.json('MenuRecovery.scan(records,[])');
    assert.equal(result.candidates.length, 1);
    assert.equal(result.candidates[0].ambiguous, true);
    assert.equal(result.invalid, 1);
    assert.equal(JSON.stringify(s.context.records), before);
});

test('CAT-01: real fresh meat and fish items map to meat without absorbing vegetables', () => {
    const s = setup();
    for (const item of ['เนื้อไก่', 'เลือดไก่', 'ปลานิล', 'ปลาดุก', 'ปลาสวาย']) {
        assert.equal(s.run(`CategoryPolicy.classify('${item}','อาหารสด').id`), 'meat');
    }
    assert.equal(s.run("CategoryPolicy.classify('คะน้า','อาหารสด').id"), 'review');
});

test('PRICE-03: unused zero-qty zero-total rows do not blank out valid unit prices or trigger weighted price', () => {
    const result = report(setup(), [
        meal([{ item: 'หมูบด', qty: 10, price: 180, total: 1800, unit: 'กิโลกรัม' }]),
        { date: '2026-11-24', meal_type: 'มื้อเที่ยง', total_cost: 0, status: 'COMPLETE', items: [{ item: 'หมูบด', qty: 0, price: 165, total: 0, unit: 'กิโลกรัม' }] }
    ]);
    assert.equal(result.rows.length, 1);
    assert.equal(result.rows[0].qty, 10);
    assert.equal(result.rows[0].total, 1800);
    assert.equal(result.rows[0].unitPrice, 180);
    assert.equal(result.rows[0].priceBasis, 'single');
    assert.deepEqual(result.rows[0].reviewReasons, []);
});

test('REQ-007 TC-001/TC-003: reference unit price and quotation totals match StandardPrices fixture table', () => {
    const s = setup();
    s.context.records = [meal([
        { item: 'หมูแดง', qty: 120.5, price: 165, total: 19882.5, unit: 'กิโลกรัม' },
        { item: 'หมูบด', qty: 100, price: 165, total: 16500, unit: 'กิโลกรัม' },
        { item: 'ไก่สับ', qty: 107, price: 90, total: 9630, unit: 'กิโลกรัม' },
        { item: 'ข้าวสาร', qty: 771, price: 38, total: 29298, unit: 'กิโลกรัม' }
    ])];
    s.context.masters = {
        '2026-11': {
            categories: [
                { name: 'อาหารสด', items: [
                    { name: 'หมูแดง', unit: 'กิโลกรัม', price: 180 },
                    { name: 'หมูบด', unit: 'กิโลกรัม', price: 180 },
                    { name: 'ไก่สับ', unit: 'กิโลกรัม', price: 95 }
                ] },
                { name: 'อาหารแห้ง/เครื่องปรุง', items: [
                    { name: 'ข้าวสาร', unit: 'กิโลกรัม', price: 40 }
                ] }
            ]
        }
    };
    const original = JSON.stringify(s.context.records);
    const result = s.json("ReportData.buildReportSnapshot(records,{start:'2026-11-01',end:'2026-11-30'},masters)");
    const byName = name => result.ingredientRows.find(r => r.name === name);
    assert.deepEqual([byName('หมูแดง').referenceUnitPrice, byName('หมูแดง').referenceTotal], [180, 21690]);
    assert.deepEqual([byName('หมูบด').referenceUnitPrice, byName('หมูบด').referenceTotal], [180, 18000]);
    assert.deepEqual([byName('ไก่สับ').referenceUnitPrice, byName('ไก่สับ').referenceTotal], [95, 10165]);
    assert.deepEqual([byName('ข้าวสาร').referenceUnitPrice, byName('ข้าวสาร').referenceTotal], [40, 30840]);
    assert.equal(result.totals.referenceIngredient, 80695);
    assert.equal(result.totals.referenceIngredientIncomplete, false);
    // TC-004: historical recorded totals remain strictly unchanged
    assert.equal(byName('หมูแดง').recordedTotal, 19882.5);
    assert.equal(byName('หมูแดง').historicalUnitPrice, 165);
    assert.equal(result.totals.ingredient, 75310.5);
    assert.equal(result.totals.meal, 75310.5);
    assert.equal(result.totals.referenceIngredientDelta, 5384.5);
    assert.equal(JSON.stringify(s.context.records), original);
});

test('REQ-007 TC-002/TC-005: multi-price history does not average over reference price and updated reference price reflects immediately', () => {
    const s = setup();
    s.context.records = [
        meal([{ item: 'หมูแดง', qty: 4, price: 160, total: 640, unit: 'กิโลกรัม' }]),
        { date: '2026-11-24', meal_type: 'มื้อเที่ยง', status: 'COMPLETE', total_cost: 1080, items: [{ item: 'หมูแดง', qty: 6, price: 180, total: 1080, unit: 'กิโลกรัม' }] }
    ];
    s.context.masters = { '2026-11': { categories: [{ name: 'อาหารสด', items: [{ name: 'หมูแดง', unit: 'กิโลกรัม', price: 180 }] }] } };
    const before = s.json("ReportData.buildReportSnapshot(records,{start:'2026-11-01',end:'2026-11-30'},masters)");
    assert.equal(before.rows[0].historicalUnitPrice, 172);
    assert.equal(before.rows[0].historicalPriceBasis, 'weighted');
    assert.equal(before.rows[0].referenceUnitPrice, 180);
    assert.equal(before.rows[0].referenceTotal, 1800);
    assert.equal(before.rows[0].recordedTotal, 1720);

    // Admin changes standard price to 190
    s.context.masters['2026-11'].categories[0].items[0].price = 190;
    const after = s.json("ReportData.buildReportSnapshot(records,{start:'2026-11-01',end:'2026-11-30'},masters)");
    assert.equal(after.rows[0].referenceUnitPrice, 190);
    assert.equal(after.rows[0].referenceTotal, 1900);
    assert.equal(after.rows[0].recordedTotal, 1720);
    assert.equal(after.totals.meal, 1720);
});

test('REQ-007 TC-008: missing reference price stays null with status label, never 0 or averaged, and marks quotation incomplete', () => {
    const s = setup();
    s.context.records = [meal([
        { item: 'หมูแดง', qty: 10, price: 165, total: 1650, unit: 'กิโลกรัม' },
        { item: 'วัตถุดิบพิเศษ', qty: 2, price: 50, total: 100, unit: 'ขวด' },
        { item: 'วัตถุดิบราคาว่าง', qty: 3, price: 20, total: 60, unit: 'ถุง' }
    ])];
    s.context.masters = {
        '2026-11': {
            categories: [
                { name: 'อาหารสด', items: [{ name: 'หมูแดง', unit: 'กิโลกรัม', price: 180 }] },
                { name: 'อาหารแห้ง/เครื่องปรุง', items: [{ name: 'วัตถุดิบราคาว่าง', unit: 'ถุง', price: '' }] }
            ]
        }
    };
    const result = s.json("ReportData.buildReportSnapshot(records,{start:'2026-11-01',end:'2026-11-30'},masters)");
    const missing = result.ingredientRows.find(r => r.name === 'วัตถุดิบพิเศษ');
    const blank = result.ingredientRows.find(r => r.name === 'วัตถุดิบราคาว่าง');
    assert.equal(missing.referenceUnitPrice, null);
    assert.equal(missing.referenceTotal, null);
    assert.equal(missing.referencePriceStatus, 'missing');
    assert.equal(missing.recordedTotal, 100);
    assert.equal(blank.referenceUnitPrice, null);
    assert.equal(blank.referenceTotal, null);
    assert.equal(s.run(`ReportData.referencePriceText(${JSON.stringify(missing)})`), 'ยังไม่กำหนดราคากลาง');
    assert.equal(result.totals.missingReferenceIngredientCount, 2);
    assert.equal(result.totals.referenceIngredientIncomplete, true);
    assert.equal(result.totals.referenceIngredient, 1800);
    assert.equal(result.totals.referenceIngredientDelta, null);
    assert.equal(result.totals.incomplete, false);
    assert.ok(result.diagnostics.some(d => d.includes('2 รายการ')));
});

test('REQ-007 TC-009: unit mismatch does not multiply wrong units while compatible units and multi-unit masters match accurately', () => {
    const s = setup();
    s.context.records = [meal([
        { item: 'หมูแดง', qty: 10, price: 165, total: 1650, unit: 'กก.' },
        { item: 'หมูแดง', qty: 2, price: 90, total: 180, unit: 'แพ็ค' },
        { item: 'ข้าวสาร', qty: 2, price: 1750, total: 3500, unit: 'กระสอบ' },
        { item: 'ข้าวสาร', qty: 5, price: 40, total: 200, unit: 'kg' }
    ])];
    s.context.masters = {
        '2026-11': {
            categories: [
                { name: 'อาหารสด', items: [{ name: 'หมูแดง', unit: 'กิโลกรัม', price: 180 }] },
                { name: 'อาหารแห้ง/เครื่องปรุง', items: [
                    { name: 'ข้าวสาร', unit: 'กิโลกรัม', price: 40 },
                    { name: 'ข้าวสาร', unit: 'กระสอบ', price: 1800 }
                ] }
            ]
        }
    };
    const result = s.json("ReportData.buildReportSnapshot(records,{start:'2026-11-01',end:'2026-11-30'},masters)");
    const porkKg = result.ingredientRows.find(r => r.name === 'หมูแดง' && r.unit === 'กิโลกรัม');
    const porkPack = result.ingredientRows.find(r => r.name === 'หมูแดง' && r.unit === 'แพ็ค');
    const riceKg = result.ingredientRows.find(r => r.name === 'ข้าวสาร' && r.unit === 'กิโลกรัม');
    const riceBag = result.ingredientRows.find(r => r.name === 'ข้าวสาร' && r.unit === 'กระสอบ');
    assert.deepEqual([porkKg.referenceUnitPrice, porkKg.referenceTotal], [180, 1800]);
    assert.equal(porkPack.referenceUnitPrice, null);
    assert.equal(porkPack.referenceTotal, null);
    assert.equal(porkPack.referencePriceStatus, 'unit_mismatch');
    assert.equal(porkPack.referenceMasterUnit, 'กิโลกรัม');
    assert.equal(porkPack.recordedTotal, 180);
    assert.equal(s.run(`ReportData.referencePriceText(${JSON.stringify(porkPack)})`), 'หน่วยไม่ตรงราคากลาง');
    assert.deepEqual([riceKg.referenceUnitPrice, riceKg.referenceTotal], [40, 200]);
    assert.deepEqual([riceBag.referenceUnitPrice, riceBag.referenceTotal], [1800, 3600]);
});

test('REQ-007: ingredient_id matching takes priority and multi-month scope uses latest saved monthly catalog with change note', () => {
    const s = setup();
    s.context.records = [
        { date: '2026-10-15', meal_type: 'มื้อเช้า', status: 'COMPLETE', total_cost: 825, items: [{ ingredient_id: 'ing-pork-red', item: 'หมูแดงเก่า', qty: 5, price: 165, total: 825, unit: 'กิโลกรัม' }] },
        { date: '2026-11-15', meal_type: 'มื้อเช้า', status: 'COMPLETE', total_cost: 900, items: [{ ingredient_id: 'ing-pork-red', item: 'หมูแดงเก่า', qty: 5, price: 180, total: 900, unit: 'กิโลกรัม' }] }
    ];
    s.context.masters = {
        '2026-10': { categories: [{ name: 'อาหารสด', items: [{ ingredient_id: 'ing-pork-red', name: 'หมูแดง', unit: 'กิโลกรัม', price: 165 }] }] },
        '2026-11': { categories: [{ name: 'อาหารสด', items: [{ ingredient_id: 'ing-pork-red', name: 'หมูแดงคัดพิเศษ', unit: 'กิโลกรัม', price: 190 }] }] },
        '2026-12': null
    };
    const result = s.json("ReportData.buildReportSnapshot(records,{start:'2026-10-01',end:'2026-12-31'},masters)");
    assert.equal(result.ingredientRows.length, 1);
    assert.equal(result.ingredientRows[0].referenceUnitPrice, 190);
    assert.equal(result.ingredientRows[0].referenceTotal, 1900);
    assert.equal(result.ingredientRows[0].referencePriceMonth, '2026-11');
    assert.equal(result.ingredientRows[0].referencePriceChangedAcrossMonths, true);
    assert.equal(result.ingredientRows[0].recordedTotal, 1725);
});

test('REQ-007 TC-007: loadRange fetches fresh server standard prices ignoring stale localStorage and fails closed on API error', async () => {
    const s = setup();
    s.store.set('std_prices_2026_11', JSON.stringify({ categories: [{ name: 'อาหารสด', items: [{ name: 'หมูแดง', unit: 'กิโลกรัม', price: 150 }] }] }));
    s.context.API.getMonthData = async () => ({
        success: true,
        data: [{ date: '2026-11-23', meal_type: 'มื้อเช้า', status: 'COMPLETE', total_cost: 1650, items: [{ item: 'หมูแดง', qty: 10, price: 165, total: 1650, unit: 'กิโลกรัม' }] }]
    });
    s.context.API.getStandardPrices = async () => ({
        success: true,
        data: { categories: [{ name: 'อาหารสด', items: [{ name: 'หมูแดง', unit: 'กิโลกรัม', price: 190 }] }] }
    });
    const fresh = await s.run("ReportData.loadRange('2026-11-01','2026-11-30')");
    assert.equal(fresh.complete, true);
    assert.equal(fresh.ingredientRows[0].referenceUnitPrice, 190);
    assert.equal(fresh.ingredientRows[0].referenceTotal, 1900);
    assert.equal(fresh.ingredientRows[0].recordedTotal, 1650);

    // Failed standard price fetch must mark snapshot incomplete (fail closed)
    s.context.API.getStandardPrices = async () => ({ success: false, data: null });
    const failed = await s.run("ReportData.loadRange('2026-11-01','2026-11-30')");
    assert.equal(failed.complete, false);
    assert.deepEqual([...failed.missingPriceMonths], ['2026-11']);
});

test('REQ-007 Audit Fix #2: loadRange rolls over prior month server standard prices across month and year boundaries when current month is null', async () => {
    const s = setup();
    const priceCalls = [];
    s.context.API.getMonthData = async () => ({
        success: true,
        data: [{ date: '2027-01-05', meal_type: 'มื้อเช้า', status: 'COMPLETE', total_cost: 1650, items: [{ item: 'หมูแดง', qty: 10, price: 165, total: 1650, unit: 'กิโลกรัม' }] }]
    });
    s.context.API.getStandardPrices = async (y, m) => {
        priceCalls.push(`${y}-${String(m).padStart(2, '0')}`);
        if (y === 2026 && m === 12) {
            return { success: true, data: { categories: [{ name: 'อาหารสด', items: [{ name: 'หมูแดง', unit: 'กิโลกรัม', price: 185 }] }] } };
        }
        return { success: true, data: null };
    };
    const rolled = await s.run("ReportData.loadRange('2027-01-01','2027-01-31')");
    assert.equal(rolled.complete, true);
    assert.deepEqual(priceCalls, ['2027-01', '2026-12']);
    assert.equal(rolled.referencePriceSource, 'prior_monthly_master');
    assert.equal(rolled.referencePriceMonth, '2026-12');
    assert.equal(rolled.ingredientRows[0].referenceUnitPrice, 185);
    assert.equal(rolled.ingredientRows[0].referenceTotal, 1850);
    assert.equal(rolled.ingredientRows[0].recordedTotal, 1650);
    assert.ok(rolled.diagnostics.some(d => d.includes('2026-12')));
});
