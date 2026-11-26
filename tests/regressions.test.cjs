const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { sandbox, root } = require('./helpers.cjs');

test('MENU-03: rejected favorite write does not report success or create phantom', async () => {
    const s = sandbox(['js/favoriteMenus.js']);
    s.context.API.saveFavoriteMenu = async () => ({ success: false, message: 'Rejected' });
    const result = await s.run("FavoriteMenus.save({name:'ผัดกะหล่ำ',items:[],total_cost:0})");
    assert.equal(result.success, false);
    assert.equal(s.run('FavoriteMenus.getAll().length'), 0);
});

test('MENU-02: failed delete keeps the confirmed recipe', async () => {
    const s = sandbox(['js/favoriteMenus.js']);
    s.run("FavoriteMenus._saveToCache([{id:'f1',name:'ผัดกะหล่ำ',items:[]}])");
    s.context.API.deleteFavoriteMenu = async () => ({ success: false });
    s.context.API.getFavoriteMenus = async () => ({ success: false });
    const result = await s.run("FavoriteMenus.delete('f1')");
    assert.equal(result?.success, false);
    assert.equal(s.run('FavoriteMenus.getAll().length'), 1);
});

test('MENU-01: confirmed meal creates new recipe without confirmation toast', async () => {
    const s = sandbox(['js/favoriteMenus.js', 'js/mealModal.js']);
    let savedRecipe;
    s.context.API.saveMealRecord = async () => ({ success: true });
    s.context.API.saveFavoriteMenu = async menu => {
        savedRecipe = menu;
        return { success: true, id: 'remote-f1', use_count: 1 };
    };
    s.context.API.getFavoriteMenus = async () => ({ success: true, data: savedRecipe ? [{ ...savedRecipe, id: 'remote-f1', use_count: 1 }] : [] });
    s.elements.set('menuNameInput', { value: 'ผัดกะหล่ำ' });
    s.run("MealModal.selectedDateStr='2026-11-23';MealModal.selectedMealType='มื้อเช้า';MealModal.activeRecord={date:'2026-11-23',meal_type:'มื้อเช้า',items:[{item:'กะหล่ำปลี',qty:1,price:40,total:40}],total_cost:40}");
    await s.run('MealModal.saveRecord()');
    assert.equal(savedRecipe?.name, 'ผัดกะหล่ำ');
    assert.equal(s.run("FavoriteMenus.search('ผัดกะหล่ำ').length"), 1);
});

test('MENU-03: meal rejection does not announce a successful cloud save', async () => {
    const s = sandbox(['js/mealModal.js']);
    s.context.API.saveMealRecord = async () => ({ success: false, message: 'Rejected' });
    s.elements.set('menuNameInput', { value: 'ผัดกะหล่ำ' });
    s.run("MealModal.selectedDateStr='2026-11-23';MealModal.activeRecord={date:'2026-11-23',meal_type:'มื้อเช้า',items:[{item:'ผัก',qty:1,price:40,total:40}],total_cost:40}");
    await s.run('MealModal.saveRecord()');
    assert.equal(s.messages.some(m => m.type === 'success'), false);
});

test('BUD-02: daily zero rate stays zero and official HTML uses resolved budget', () => {
    const s = sandbox(['js/config.js', 'js/dailyExport.js']);
    s.run('CONFIG.DAILY_BUDGET_RATE=0');
    assert.equal(s.run("DailyExport.getDayData('2026-11-23').allocatedBudget"), 0);
    s.run('CONFIG.DAILY_BUDGET_RATE=6000');
    const html = s.run("DailyExport.generateOfficialReportHTML('2026-11-23')");
    assert.ok(html.includes('6,000.00'));
    assert.ok(!html.includes('5,780.00'));
});

test('REP-01: print rules are outside closed keyframes', () => {
    const css = fs.readFileSync(path.join(root, 'css/styles.css'), 'utf8');
    assert.match(css, /@keyframes fadeIn\s*\{\s*from[^}]*\}\s*to[^}]*\}\s*\}/);
});

test('MENU-03: late meal response uses its captured record and cannot save a new open draft as a recipe', async () => {
    const s = sandbox(['js/favoriteMenus.js', 'js/mealModal.js']);
    let finish;
    s.context.API.saveMealRecord = () => new Promise(resolve => { finish = resolve; });
    const saved = [];
    s.context.API.saveFavoriteMenu = async menu => { saved.push(menu); return { success: true, id: 'confirmed-f1' }; };
    s.elements.set('menuNameInput', { value: 'สูตรที่บันทึก' });
    s.run("MealModal.selectedDateStr='2026-11-23';MealModal.activeRecord={date:'2026-11-23',meal_type:'มื้อเช้า',items:[{item:'ผัก',qty:1,price:40,total:40}],total_cost:40}");
    const pending = s.run('MealModal.saveRecord()');
    s.run("MealModal.selectedDateStr='2026-11-24';MealModal.activeRecord={date:'2026-11-24',meal_type:'มื้อเย็น',menu_name:'ร่างใหม่',items:[{item:'หมู',qty:1,price:180,total:180}],total_cost:180}");
    finish({ success: true });
    await pending;
    assert.equal(saved[0].name, 'สูตรที่บันทึก');
    assert.equal(saved[0].items[0].item, 'ผัก');
    assert.equal(s.run('MealModal.activeRecord.menu_name'), 'ร่างใหม่');
    assert.equal(s.run("monthData['2026-11-24']"), undefined);
});

test('MENU-03: stale favorite fetch cannot erase a newly confirmed recipe', async () => {
    const s = sandbox(['js/favoriteMenus.js']);
    let finish;
    s.context.API.getFavoriteMenus = () => new Promise(resolve => { finish = resolve; });
    const stale = s.run('FavoriteMenus.fetchAll()');
    s.context.API.saveFavoriteMenu = async () => ({ success: true, id: 'f1' });
    await s.run("FavoriteMenus.save({name:'ใหม่',items:[],total_cost:0})");
    finish({ success: true, data: [] });
    await stale;
    assert.equal(s.run("FavoriteMenus.search('ใหม่').length"), 1);
});

test('PRICE-03: zero quantity remains zero when selecting a priced ingredient', () => {
    const s = sandbox(['js/mealModal.js']);
    s.run("MealModal.activeRecord={items:[{item:'',qty:0,price:0,total:0}]};MealModal.selectAutocompleteItem(0,'ข้าวสาร',40)");
    assert.equal(s.run('MealModal.activeRecord.items[0].total'), 0);
});

test('REP-02: API preserves unreadable ItemsJSON for report diagnostics', async () => {
    const s = sandbox(['js/api.js']);
    s.run("API.call=async()=>({success:true,data:[{date:'2026-11-23',items:'broken JSON',total_cost:40}]})");
    const res = await s.run('API.getMonthData(2026,11)');
    assert.equal(res.data[0].items, 'broken JSON');
});

test('REG-02: DailyExport.setDateToToday sets today date and input value without ReferenceError', () => {
    const s = sandbox(['js/config.js', 'js/reportData.js', 'js/dailyExport.js']);
    const dateInput = { value: '' };
    s.elements.set('dailyExportDateInput', dateInput);
    s.run("ReportData.today=()=>'2026-11-26';DailyExport.setDateToToday()");
    assert.equal(s.run('DailyExport.selectedDate'), '2026-11-26');
    assert.equal(dateInput.value, '2026-11-26');
});
