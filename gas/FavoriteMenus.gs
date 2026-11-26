/** Recipe book. Use the same GAS project as Code.gs. */
function normalizeMenuName_(name) {
  return typeof name === 'string' ? name.trim().normalize('NFC').toLowerCase() : '';
}

function validFavoriteMenu_(menu) {
  return !!(menu && normalizeMenuName_(menu.name) && Array.isArray(menu.items) && typeof menu.total_cost === 'number' && isFinite(menu.total_cost) && menu.total_cost >= 0 && !menu.items.some(function (it) {
    return !it || typeof it.item !== 'string' || !it.item.trim() || ['qty', 'price', 'total'].some(function (key) { return typeof it[key] !== 'number' || !isFinite(it[key]) || it[key] < 0; });
  }));
}

function handleFavoriteMenus(action, payload) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('FavoriteMenus');
  if (action === 'get_favorite_menus') return sheet ? getFavoriteMenus(sheet) : { success: true, data: [] };
  if (action === 'save_favorite_menu' && !validFavoriteMenu_(payload.menu)) return { success: false, message: 'วัตถุดิบหรือยอดเงินในสูตรไม่ถูกต้อง' };
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    sheet = ss.getSheetByName('FavoriteMenus');
    if (!sheet && action === 'save_favorite_menu') {
      if (!normalizeMenuName_(payload.menu && payload.menu.name) || !Array.isArray(payload.menu.items)) return { success: false, message: 'ข้อมูลสูตรไม่ถูกต้อง' };
      sheet = ss.insertSheet('FavoriteMenus');
      sheet.appendRow(['id', 'name', 'items', 'total_cost', 'updated_at', 'use_count']);
    }
    if (!sheet) return { success: false, message: 'ไม่พบสูตรที่ต้องการ' };
    if (action === 'save_favorite_menu') return saveFavoriteMenu(sheet, payload);
    if (action === 'delete_favorite_menu') return deleteFavoriteMenu(sheet, payload);
    return { success: false, message: 'Unknown favorite menu action' };
  } finally { lock.releaseLock(); }
}

function getFavoriteMenus(sheet) {
  var data = sheet.getDataRange().getValues();
  if (data.length <= 1) return { success: true, data: [] };
  var headers = data[0], results = [];
  for (var i = 1; i < data.length; i++) {
    var row = {};
    for (var j = 0; j < headers.length; j++) row[headers[j]] = data[i][j];
    if (typeof row.items === 'string') {
      try { row.items = JSON.parse(row.items); } catch (_) { row.items = []; }
    }
    results.push(row);
  }
  return { success: true, data: results };
}

function saveFavoriteMenu(sheet, payload) {
  var menu = payload.menu;
  if (!validFavoriteMenu_(menu)) return { success: false, message: 'ข้อมูลสูตรไม่ถูกต้อง' };
  var data = sheet.getDataRange().getValues(), headers = data[0];
  var required = ['id', 'name', 'items', 'total_cost', 'updated_at', 'use_count'];
  if (required.some(function (key) { return headers.indexOf(key) < 0; })) return { success: false, message: 'หัวตารางสูตรไม่ครบ กรุณาให้ผู้ดูแลตรวจสอบ' };
  var idIdx = headers.indexOf('id'), nameIdx = headers.indexOf('name');
  var idRow = -1, nameRow = -1;
  for (var i = 1; i < data.length; i++) {
    if (menu.id && String(data[i][idIdx]) === String(menu.id)) idRow = i;
    if (normalizeMenuName_(data[i][nameIdx]) === normalizeMenuName_(menu.name)) nameRow = i;
  }
  if (menu.id && idRow < 0) return { success: false, message: 'สูตรนี้ถูกลบหรือเปลี่ยนไปแล้ว กรุณาเปิดคลังเมนูใหม่' };
  if (idRow >= 0 && nameRow >= 0 && idRow !== nameRow) return { success: false, message: 'มีสูตรอื่นใช้ชื่อนี้แล้ว กรุณาเลือกชื่อใหม่' };
  var target = idRow >= 0 ? idRow : nameRow;
  if (target >= 0 && menu.only_if_absent) {
    var existing = getFavoriteMenus(sheet).data[target - 1];
    return { success: true, id: existing.id, menu: existing, created: false };
  }
  var saved = {
    id: target >= 0 ? data[target][idIdx] : 'fav_' + Utilities.getUuid(),
    name: menu.name.trim().normalize('NFC'), items: menu.items,
    total_cost: menu.total_cost, updated_at: new Date().toISOString(),
    use_count: target >= 0 ? (Number(data[target][headers.indexOf('use_count')]) || 0) + 1 : 1
  };
  var values = target >= 0 ? data[target].slice() : headers.map(function () { return ''; });
  required.forEach(function (key) { values[headers.indexOf(key)] = key === 'items' ? JSON.stringify(saved.items) : saved[key]; });
  if (target >= 0) sheet.getRange(target + 1, 1, 1, values.length).setValues([values]);
  else sheet.appendRow(values);
  return { success: true, id: saved.id, use_count: saved.use_count, menu: saved };
}

function deleteFavoriteMenu(sheet, payload) {
  if (!payload.id) return { success: false, message: 'Missing menu id' };
  var data = sheet.getDataRange().getValues(), idx = data[0].indexOf('id');
  if (idx < 0) return { success: false, message: 'Missing id header' };
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][idx]) === String(payload.id)) {
      sheet.deleteRow(i + 1);
      return { success: true };
    }
  }
  return { success: false, message: 'ไม่พบสูตรนี้ กรุณาเปิดคลังเมนูใหม่' };
}
