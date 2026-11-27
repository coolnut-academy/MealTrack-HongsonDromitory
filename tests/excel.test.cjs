const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const zlib = require('node:zlib');
const { sandbox, root } = require('./helpers.cjs');

/** Minimal independent ZIP central-directory reader (zero external deps) for OOXML verification. */
function readZipEntries(buffer) {
    const buf = Buffer.from(buffer);
    let eocdOffset = -1;
    for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
        if (buf.readUInt32LE(i) === 0x06054b50) { eocdOffset = i; break; }
    }
    assert.ok(eocdOffset >= 0, 'Valid ZIP End-of-Central-Directory signature required');
    const totalEntries = buf.readUInt16LE(eocdOffset + 10);
    let cdOffset = buf.readUInt32LE(eocdOffset + 16);
    const entries = new Map();
    for (let i = 0; i < totalEntries; i++) {
        assert.equal(buf.readUInt32LE(cdOffset), 0x02014b50, 'Central directory file header signature');
        const method = buf.readUInt16LE(cdOffset + 10);
        const compressedSize = buf.readUInt32LE(cdOffset + 20);
        const nameLen = buf.readUInt16LE(cdOffset + 28);
        const extraLen = buf.readUInt16LE(cdOffset + 30);
        const commentLen = buf.readUInt16LE(cdOffset + 32);
        const localOffset = buf.readUInt32LE(cdOffset + 42);
        const name = buf.slice(cdOffset + 46, cdOffset + 46 + nameLen).toString('utf8');
        cdOffset += 46 + nameLen + extraLen + commentLen;

        assert.equal(buf.readUInt32LE(localOffset), 0x04034b50, 'Local file header signature');
        const localNameLen = buf.readUInt16LE(localOffset + 26);
        const localExtraLen = buf.readUInt16LE(localOffset + 28);
        const dataStart = localOffset + 30 + localNameLen + localExtraLen;
        const compressed = buf.slice(dataStart, dataStart + compressedSize);
        const content = method === 0 ? compressed : method === 8 ? zlib.inflateRawSync(compressed) : null;
        assert.ok(content !== null, `Unsupported ZIP compression method ${method}`);
        entries.set(name, content);
    }
    return entries;
}

function setupExcel() {
    const s = sandbox(['js/config.js', 'js/reportData.js', 'js/standardPrices.js', 'js/budgetSettings.js', 'js/excelExport.js']);
    // Load vendored ExcelJS browser bundle in the same sandbox
    s.context.self = s.context;
    s.context.Buffer = Buffer;
    s.context.Uint8Array = Uint8Array;
    s.context.ArrayBuffer = ArrayBuffer;
    s.context.TextEncoder = TextEncoder;
    s.context.TextDecoder = TextDecoder;
    s.context.setImmediate = setImmediate;
    s.context.clearImmediate = clearImmediate;
    s.context.document.createElement = () => ({ style: {} });
    const bundle = fs.readFileSync(path.join(root, 'vendor/exceljs-4.4.0.min.js'), 'utf8');
    vm.runInContext(bundle, s.context, { filename: 'vendor/exceljs-4.4.0.min.js' });
    assert.ok(s.context.ExcelJS, 'ExcelJS must load from vendored bundle');
    return s;
}

test('REQ-007 TC-003/TC-006/TC-008/TC-009/TC-011: ExcelExport writes valid OOXML with numeric reference prices, quotation totals, historical totals, and missing/mismatch statuses', async () => {
    const s = setupExcel();
    s.context.records = [
        {
            date: '2026-11-23', meal_type: 'มื้อเช้า', menu_name: '=HYPERLINK("https://invalid.example")', status: 'COMPLETE',
            items: [
                { item: 'หมูแดง', qty: 120.5, price: 165, total: 19882.5, unit: 'กิโลกรัม' },
                { item: 'หมูบด', qty: 100, price: 165, total: 16500, unit: 'กิโลกรัม' },
                { item: 'ไก่สับ', qty: 107, price: 90, total: 9630, unit: 'กิโลกรัม' },
                { item: 'ข้าวสาร', qty: 500, price: 38, total: 19000, unit: 'กิโลกรัม' },
                { item: 'แก๊สหุงต้ม', qty: 1, price: 650, total: 650, unit: 'ถัง' }
            ],
            total_cost: 65662.5
        },
        {
            date: '2026-11-24', meal_type: 'มื้อเที่ยง', menu_name: 'ผัดกะหล่ำ', status: 'COMPLETE',
            items: [
                { item: 'ข้าวสาร', qty: 271, price: 42, total: 11382, unit: 'kg' },
                { item: 'หมูแดง', qty: 2, price: 90, total: 180, unit: 'แพ็ค' },
                { item: 'ซอสพิเศษ', qty: 3, price: 50, total: 150, unit: 'ขวด' }
            ],
            total_cost: 11712
        }
    ];
    s.context.masters = {
        '2026-11': {
            categories: [
                { name: 'อาหารสด', items: [
                    { name: 'หมูแดง', unit: 'กิโลกรัม', price: 180 },
                    { name: 'หมูบด', unit: 'กิโลกรัม', price: 180 },
                    { name: 'ไก่สับ', unit: 'กิโลกรัม', price: 95 }
                ] },
                { name: 'อาหารแห้ง/เครื่องปรุง', items: [{ name: 'ข้าวสาร', unit: 'กิโลกรัม', price: 40 }] },
                { name: 'แก๊สหุงต้ม', items: [{ name: 'แก๊สหุงต้ม', unit: 'ถัง', price: 650 }] }
            ]
        }
    };

    const snapshot = s.json("ReportData.buildReportSnapshot(records,{start:'2026-11-01',end:'2026-11-30'},masters)");
    s.context.snap = snapshot;
    const rawBuffer = await s.run('ExcelExport.buildWorkbook(snap).xlsx.writeBuffer()');
    const entries = readZipEntries(rawBuffer);

    // Independent OOXML ZIP/XML verification
    assert.ok(entries.has('[Content_Types].xml'));
    assert.ok(entries.has('xl/workbook.xml'));
    const workbookXml = entries.get('xl/workbook.xml').toString('utf8');
    assert.ok(workbookXml.includes('_xlnm.Print_Titles'));
    assert.ok(![...entries.keys()].some(k => k.includes('externalLinks')));

    const sheet1Xml = entries.get('xl/worksheets/sheet1.xml').toString('utf8');
    assert.ok(!/<f[\s>]/.test(sheet1Xml), 'No formula injection in Sheet 1');
    assert.ok(sheet1Xml.includes('paperSize="9"'));
    assert.ok(sheet1Xml.includes('orientation="landscape"'));
    assert.ok(sheet1Xml.includes('ySplit="5"'));
    assert.ok(sheet1Xml.includes(`ref="A5:I${5 + snapshot.ingredientRows.length}"`));

    // Read workbook back and check every cell value & type
    const loaded = new s.context.ExcelJS.Workbook();
    await loaded.xlsx.load(rawBuffer);
    assert.deepEqual([...loaded.worksheets.map(w => w.name)], ['สรุปวัตถุดิบ', 'รายการมื้ออาหาร', 'สรุปค่าใช้จ่าย', 'รายละเอียดค่าแก๊ส']);

    const ws = loaded.getWorksheet('สรุปวัตถุดิบ');
    assert.equal(ws.getCell('E5').value, 'หน่วยนับ');
    assert.equal(ws.getCell('F5').value, 'ราคากลางต่อหน่วย (บาท)');
    assert.equal(ws.getCell('G5').value, 'รวมตามราคากลาง (บาท)');
    assert.equal(ws.getCell('H5').value, 'รวมบันทึกจริง (บาท)');
    assert.equal(ws.getCell('I5').value, '% ของค่าใช้จ่ายจริงทั้งหมด');

    const findRow = (name, unit) => {
        for (let r = 6; r < 6 + snapshot.ingredientRows.length; r++) {
            if (ws.getCell(r, 2).value === name && ws.getCell(r, 5).value === unit) return r;
        }
        return -1;
    };

    const porkKgRow = findRow('หมูแดง', 'กิโลกรัม');
    assert.ok(porkKgRow >= 6);
    assert.equal(typeof ws.getCell(porkKgRow, 4).value, 'number');
    assert.equal(ws.getCell(porkKgRow, 4).value, 120.5);
    assert.equal(typeof ws.getCell(porkKgRow, 6).value, 'number');
    assert.equal(ws.getCell(porkKgRow, 6).value, 180);
    assert.equal(typeof ws.getCell(porkKgRow, 7).value, 'number');
    assert.equal(ws.getCell(porkKgRow, 7).value, 21690);
    assert.equal(typeof ws.getCell(porkKgRow, 8).value, 'number');
    assert.equal(ws.getCell(porkKgRow, 8).value, 19882.5);

    const riceRow = findRow('ข้าวสาร', 'กิโลกรัม');
    assert.equal(ws.getCell(riceRow, 4).value, 771);
    assert.equal(ws.getCell(riceRow, 6).value, 40);
    assert.equal(ws.getCell(riceRow, 7).value, 30840);
    assert.equal(ws.getCell(riceRow, 8).value, 30382);

    const mincedRow = findRow('หมูบด', 'กิโลกรัม');
    assert.equal(ws.getCell(mincedRow, 6).value, 180);
    assert.equal(ws.getCell(mincedRow, 7).value, 18000);

    const chickenRow = findRow('ไก่สับ', 'กิโลกรัม');
    assert.equal(ws.getCell(chickenRow, 6).value, 95);
    assert.equal(ws.getCell(chickenRow, 7).value, 10165);

    // TC-009: unit mismatch row must NOT multiply wrong units
    const porkPackRow = findRow('หมูแดง', 'แพ็ค');
    assert.equal(ws.getCell(porkPackRow, 6).value, 'หน่วยไม่ตรงราคากลาง');
    assert.equal(ws.getCell(porkPackRow, 7).value, null);
    assert.equal(ws.getCell(porkPackRow, 8).value, 180);

    // TC-008: missing reference price row must NOT become 0
    const sauceRow = findRow('ซอสพิเศษ', 'ขวด');
    assert.equal(ws.getCell(sauceRow, 6).value, 'ยังไม่กำหนดราคากลาง');
    assert.equal(ws.getCell(sauceRow, 7).value, null);
    assert.equal(ws.getCell(sauceRow, 8).value, 150);

    // Audit Fix #4: review category subtotal row exists and category subtotals sum to table recorded total
    const subtotalRows = [];
    for (let r = 6 + snapshot.ingredientRows.length + 1; r <= ws.rowCount; r++) {
        const label = ws.getCell(r, 2).value;
        if (typeof label === 'string' && label.startsWith('รวม ')) subtotalRows.push({ label, ref: ws.getCell(r, 7).value, rec: ws.getCell(r, 8).value });
    }
    const reviewSub = subtotalRows.find(r => r.label === 'รวม รายการรอตรวจสอบหมวด');
    assert.ok(reviewSub, 'Expected review category subtotal row');
    assert.equal(reviewSub.ref, null);
    assert.equal(reviewSub.rec, 150);
    const catRecSum = subtotalRows.reduce((acc, r) => acc + (r.rec || 0), 0);
    assert.equal(catRecSum, 76724.5);

    // Audit Fix #3: Sheet 1 Row 3 warns about 2 missing ingredients, while Sheet 4 (Gas) Row 3 has NO missing warning
    assert.ok(String(ws.getCell('A3').value).includes('ขาด 2 รายการ'));

    // Sheet 2 keeps historical meal totals and formula-like text as string
    const mealsSheet = loaded.getWorksheet('รายการมื้ออาหาร');
    assert.equal(typeof mealsSheet.getCell('C6').value, 'string');
    assert.ok(mealsSheet.getCell('C6').value.startsWith('=HYPERLINK'));
    assert.equal(mealsSheet.getCell('D8').value, 77374.5);

    // Sheet 3 separates historical totals and reference quotation totals
    const summarySheet = loaded.getWorksheet('สรุปค่าใช้จ่าย');
    assert.equal(summarySheet.getCell('B8').value, 76724.5);
    assert.equal(summarySheet.getCell('B9').value, 650);
    assert.equal(summarySheet.getCell('B13').value, 80695);
    assert.equal(summarySheet.getCell('B14').value, 650);
    assert.equal(summarySheet.getCell('B15').value, 81345);
    assert.equal(summarySheet.getCell('B16').value, null); // incomplete due to 2 unpriced/mismatched items
    assert.equal(summarySheet.getCell('B17').value, 2);

    // Sheet 4 gas details
    const gasSheet = loaded.getWorksheet('รายละเอียดค่าแก๊ส');
    assert.ok(!String(gasSheet.getCell('A3').value).includes('ยังไม่สมบูรณ์'), 'Gas sheet must not show ingredient missing-price warning');
    assert.equal(gasSheet.getCell('F6').value, 650);
    assert.equal(gasSheet.getCell('G6').value, 650);
    assert.equal(gasSheet.getCell('H6').value, 650);
});

test('REQ-007 TC-002/TC-006: updating StandardPrices from 180 to 190 updates Excel quotation values while preserving historical costs', async () => {
    const s = setupExcel();
    s.context.records = [{
        date: '2026-11-23', meal_type: 'มื้อเช้า', menu_name: 'หมูแดงผัดผัก', status: 'COMPLETE',
        items: [{ item: 'หมูแดง', qty: 120.5, price: 165, total: 19882.5, unit: 'กิโลกรัม' }],
        total_cost: 19882.5
    }];
    s.context.masters = { '2026-11': { categories: [{ name: 'อาหารสด', items: [{ name: 'หมูแดง', unit: 'กิโลกรัม', price: 190 }] }] } };
    const snap = s.json("ReportData.buildReportSnapshot(records,{start:'2026-11-01',end:'2026-11-30'},masters)");
    s.context.snap = snap;
    const rawBuffer = await s.run('ExcelExport.buildWorkbook(snap).xlsx.writeBuffer()');
    const loaded = new s.context.ExcelJS.Workbook();
    await loaded.xlsx.load(rawBuffer);
    const ws = loaded.getWorksheet('สรุปวัตถุดิบ');
    assert.equal(ws.getCell('F6').value, 190);
    assert.equal(ws.getCell('G6').value, 22895);
    assert.equal(ws.getCell('H6').value, 19882.5);
    const summarySheet = loaded.getWorksheet('สรุปค่าใช้จ่าย');
    assert.equal(summarySheet.getCell('B13').value, 22895);
    assert.equal(summarySheet.getCell('B16').value, 3012.5);
    assert.equal(summarySheet.getCell('B17').value, 0);
});

test('REQ-007 TC-011/XLSX-03: 10,000-row workbook with reference prices generates cleanly and accurately', async () => {
    const s = setupExcel();
    const items = Array.from({ length: 10000 }, (_, i) => ({ item: `วัตถุดิบทดสอบ ${i}`, qty: 1, price: 10, total: 10, unit: 'กิโลกรัม', category_id: 'produce' }));
    const masterItems = Array.from({ length: 10000 }, (_, i) => ({ name: `วัตถุดิบทดสอบ ${i}`, unit: 'กิโลกรัม', price: 12 }));
    s.context.records = [{ date: '2026-11-23', meal_type: 'มื้อเช้า', menu_name: 'รายการจำนวนมาก', items, total_cost: 100000, status: 'COMPLETE' }];
    s.context.masters = { '2026-11': { categories: [{ name: 'ผักสดและผลไม้', items: masterItems }] } };
    const t0 = performance.now();
    const snap = s.json("ReportData.buildReportSnapshot(records,{start:'2026-11-01',end:'2026-11-30'},masters)");
    assert.equal(snap.totals.referenceIngredient, 120000);
    assert.equal(snap.totals.ingredient, 100000);
    s.context.snap = snap;
    const rawBuffer = await s.run('ExcelExport.buildWorkbook(snap).xlsx.writeBuffer()');
    const elapsedMs = Math.round(performance.now() - t0);
    assert.ok(rawBuffer.byteLength > 100000, `Expected non-trivial xlsx buffer, got ${rawBuffer.byteLength} bytes in ${elapsedMs}ms`);
    const entries = readZipEntries(rawBuffer);
    assert.ok(entries.has('[Content_Types].xml'));
    assert.ok(entries.has('xl/worksheets/sheet1.xml'));
});

