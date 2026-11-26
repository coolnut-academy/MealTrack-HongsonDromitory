/** Add this file to the same GAS project. Reads do not create a sheet. */
function budgetSettingsData_() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('BudgetSettings');
  if (!sheet) return { records: [], revision: 0 };
  var rows = sheet.getDataRange().getValues();
  var expected = ['id', 'effective_from', 'daily_rate', 'revision', 'updated_at'];
  if (JSON.stringify(rows[0]) !== JSON.stringify(expected)) throw new Error('BudgetSettings headers do not match; please review before writing');
  var records = [], revision = 0;
  for (var i = 1; i < rows.length; i++) {
    var date = rows[i][1] instanceof Date ? Utilities.formatDate(rows[i][1], Session.getScriptTimeZone(), 'yyyy-MM-dd') : String(rows[i][1]);
    var rate = Number(rows[i][2]), rev = Number(rows[i][3]);
    if (!validBudgetDate_(date) || rows[i][2] === '' || !isFinite(rate) || rate < 0 || !Number.isInteger(rev) || rev < 1) throw new Error('Invalid historical budget record; no changes applied');
    records.push({ id: rows[i][0], effective_from: date, daily_rate: rate, revision: rev, updated_at: String(rows[i][4]) });
    revision = Math.max(revision, rev);
  }
  return { records: records, revision: revision };
}

function validBudgetDate_(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  var parsed = new Date(date + 'T12:00:00Z');
  return !isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

function getBudgetSettings() {
  return { success: true, data: budgetSettingsData_() };
}

function saveBudgetSettings(payload) {
  if (!verifyPasscode(payload.passcode).success) return { success: false, message: 'รหัสผ่านผู้ดูแลไม่ถูกต้อง' };
  var rate = payload.daily_rate;
  if (typeof rate !== 'number' || !isFinite(rate) || rate < 0 || rate > Number.MAX_SAFE_INTEGER / 100 || Math.abs(rate * 100 - Math.round(rate * 100)) > 0.00001 || !validBudgetDate_(payload.effective_from)) return { success: false, message: 'จำนวนเงินหรือวันที่ไม่ถูกต้อง' };
  if (!Number.isInteger(payload.expected_revision) || payload.expected_revision < 0) return { success: false, message: 'กรุณาอ่านงบประมาณล่าสุดก่อนบันทึก' };
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var current = budgetSettingsData_();
    if (current.revision !== payload.expected_revision) return { success: false, conflict: true, message: 'มีผู้แก้งบไปแล้ว กรุณาปิดแล้วเปิดหน้าตั้งค่าใหม่' };
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('BudgetSettings');
    if (!sheet) {
      sheet = SpreadsheetApp.getActiveSpreadsheet().insertSheet('BudgetSettings');
      sheet.appendRow(['id', 'effective_from', 'daily_rate', 'revision', 'updated_at']);
    }
    var revision = current.revision + 1;
    sheet.appendRow(['budget_' + Utilities.getUuid(), payload.effective_from, rate, revision, new Date().toISOString()]);
    return { success: true, data: budgetSettingsData_() };
  } finally { lock.releaseLock(); }
}
