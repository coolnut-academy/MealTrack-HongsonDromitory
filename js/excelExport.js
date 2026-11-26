/** Local OOXML generation. No meal data leaves the browser. */
const ExcelExport = {
    library: null,
    async ensureLibrary() {
        if (typeof ExcelJS !== 'undefined') return;
        if (!this.library) this.library = new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = 'vendor/exceljs-4.4.0.min.js';
            const timeout = setTimeout(() => { script.remove(); reject(new Error('โหลดเครื่องมือ Excel ไม่สำเร็จ กรุณาลองใหม่')); }, 20000);
            script.onload = () => {
                clearTimeout(timeout);
                if (typeof ExcelJS !== 'undefined') resolve();
                else { script.remove(); reject(new Error('เครื่องมือ Excel ไม่พร้อมใช้งาน')); }
            };
            script.onerror = () => { clearTimeout(timeout); script.remove(); reject(new Error('โหลดเครื่องมือ Excel ไม่สำเร็จ')); };
            document.head.appendChild(script);
        }).catch(err => { this.library = null; throw err; });
        await this.library;
    },
    text(value) {
        // XML 1.0 disallows these controls and unpaired surrogates. Strings stay strings.
        const result = [...String(value ?? '')].filter(char => {
            const n = char.codePointAt(0);
            return n === 9 || n === 10 || n === 13 || n >= 32 && !(n >= 0xD800 && n <= 0xDFFF) && n !== 0xFFFE && n !== 0xFFFF;
        }).join('');
        if (result.length > 32767) throw new Error('ข้อความบางช่องยาวเกิน 32,767 ตัวอักษร กรุณาย่อข้อความก่อนดาวน์โหลด');
        return result;
    },
    title(sheet, title, report, count = 8) {
        const end = String.fromCharCode(64 + count);
        const lines = [title, `MealTrack โรงเรียนห้องสอนศึกษาในพระอุปถัมภ์ฯ • ${report.scope.start} ถึง ${report.scope.end}`,
            'ส่งออกทุกหมวดและทุกคำค้น • ราคาหลายราคาใช้เฉลี่ยถ่วงน้ำหนัก • % เทียบค่าใช้จ่ายรวมแก๊ส'];
        lines.forEach((line, idx) => {
            sheet.mergeCells(`A${idx + 1}:${end}${idx + 1}`);
            const cell = sheet.getCell(idx + 1, 1);
            cell.value = this.text(line);
            cell.font = { name: 'Sarabun', size: idx === 0 ? 16 : 11, bold: idx === 0, color: { argb: 'FF0F4C3A' } };
            cell.alignment = { wrapText: true, vertical: 'middle' };
            sheet.getRow(idx + 1).height = idx === 0 ? 30 : 34;
        });
        sheet.pageSetup = {
            paperSize: 9, orientation: count === 8 ? 'landscape' : 'portrait',
            fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: '5:5',
            margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 }
        };
        sheet.headerFooter.oddFooter = '&CMealTrack • หน้า &P จาก &N';
        sheet.views = [{ state: 'frozen', ySplit: 5 }];
    },
    style(sheet, lastColumn, lastDataRow, formats = {}) {
        sheet.getRow(5).height = 40;
        sheet.getRow(5).eachCell(cell => {
            cell.font = { name: 'Sarabun', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F4C3A' } };
            cell.alignment = { wrapText: true, vertical: 'middle' };
        });
        for (let r = 6; r <= sheet.rowCount; r++) {
            const row = sheet.getRow(r);
            let height = 24;
            for (let col = 1; col <= lastColumn; col++) {
                const cell = row.getCell(col);
                cell.font = { name: 'Sarabun', size: 11, bold: r > lastDataRow };
                cell.alignment = { wrapText: true, vertical: 'top', horizontal: typeof cell.value === 'number' ? 'right' : 'left' };
                cell.border = { bottom: { style: 'thin', color: { argb: 'FFD1D5DB' } } };
                if (formats[col]) cell.numFmt = formats[col];
                if (typeof cell.value === 'string') height = Math.max(height, Math.ceil(cell.value.length / Math.max(8, sheet.getColumn(col).width - 3)) * 17);
                if (r > lastDataRow) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE6F4F0' } };
            }
            row.height = Math.min(240, height);
        }
        const end = String.fromCharCode(64 + lastColumn);
        if (lastDataRow >= 6) sheet.autoFilter = `A5:${end}${lastDataRow}`;
        sheet.pageSetup.printArea = `A1:${end}${Math.max(sheet.rowCount, 5)}`;
    },
    rowValues(row, index) {
        return [index + 1, this.text(row.name), this.text(row.category), row.qty,
            this.text(row.unit), row.unitPrice, row.total, row.share];
    },
    detailSheet(workbook, name, title, rows, report, subtotals = false) {
        const sheet = workbook.addWorksheet(name);
        this.title(sheet, title, report);
        sheet.columns = [6, 34, 28, 18, 14, 22, 24, 18].map(width => ({ width }));
        sheet.getRow(5).values = ['#', 'ชื่อวัตถุดิบ / เครื่องปรุง', 'หมวดหมู่', 'ปริมาณรวมที่ใช้', 'หน่วยนับ', 'ราคาต่อหน่วย (บาท)', 'รวมเป็นเงิน (บาท)', '% ของค่าใช้จ่ายทั้งหมด'];
        rows.forEach((row, index) => {
            const added = sheet.addRow(this.rowValues(row, index));
            const notes = [...row.reviewReasons];
            if (row.priceBasis === 'weighted') notes.push('ราคาเฉลี่ยถ่วงน้ำหนัก = ยอดเงินรวมจริง / ปริมาณรวมหน่วยเดียวกัน');
            if (row.unitPrice === null) notes.push('ยังคำนวณราคาต่อหน่วยไม่ได้ ไม่ใช่ราคา 0 บาท');
            if (row.metadataProvenance.some(p => p !== 'snapshot')) notes.push('หน่วยของข้อมูลเก่าอ้างอิงจากรายการมาตรฐาน ไม่ได้บันทึกในมื้อเดิม');
            if (notes.length) added.getCell(6).note = this.text(notes.join('\n'));
        });
        const lastDataRow = sheet.rowCount;
        sheet.addRow([]);
        if (subtotals) for (const cat of CategoryPolicy.groups) {
            const list = rows.filter(row => row.categoryId === cat.id);
            sheet.addRow(['', `รวม ${cat.name}`, '', list.length, 'รายการ', null, list.reduce((sum, row) => sum + row.total, 0), null]);
        }
        const amount = rows.reduce((sum, row) => sum + row.total, 0);
        sheet.addRow(['', 'รวมรายการในตารางนี้', '', rows.length, 'รายการ', null, amount, report.totals.item > 0 ? amount / report.totals.item : null]);
        this.style(sheet, 8, lastDataRow, { 4: '#,##0.####################', 6: '#,##0.00', 7: '#,##0.00', 8: '0.0%' });
        return sheet;
    },
    buildWorkbook(report) {
        if (!report.complete || report.totals.incomplete) throw new Error('ข้อมูลยังไม่ครบ กรุณาตรวจสอบก่อนดาวน์โหลด');
        const textFields = [...report.rows.flatMap(row => [row.name, row.category, row.unit]), ...report.meals.flatMap(meal => [meal.date, meal.meal_type, meal.menu_name])];
        const cleanedFields = textFields.filter(value => this.text(value) !== String(value ?? '')).length;
        const workbook = new ExcelJS.Workbook();
        workbook.creator = 'MealTrack';
        this.detailSheet(workbook, 'สรุปวัตถุดิบ', 'รายงานสรุปวัตถุดิบและเครื่องปรุง', report.ingredientRows, report, true);
        const meals = workbook.addWorksheet('รายการมื้ออาหาร');
        this.title(meals, 'รายงานสรุปค่าใช้จ่ายมื้ออาหาร', report, 4);
        meals.columns = [18, 18, 55, 24].map(width => ({ width }));
        meals.getRow(5).values = ['วันที่', 'มื้ออาหาร', 'ชื่อเมนู', 'ยอดรวมเงิน (บาท)'];
        report.meals.forEach(meal => meals.addRow([this.text(meal.date), this.text(meal.source_meal_type || meal.meal_type), this.text(meal.menu_name), meal.total_cost]));
        const lastMeal = meals.rowCount;
        meals.addRow(['', '', 'รวมค่าใช้จ่ายมื้ออาหาร', report.totals.meal]);
        this.style(meals, 4, lastMeal, { 4: '#,##0.00' });
        const expenses = workbook.addWorksheet('สรุปค่าใช้จ่าย');
        this.title(expenses, 'สรุปงบประมาณและค่าใช้จ่าย', report, 2);
        expenses.columns = [{ width: 65 }, { width: 30 }];
        expenses.getRow(5).values = ['รายการ', 'จำนวนเงิน / จำนวนวัน'];
        expenses.addRows([
            ['งบจัดสรรตามวันที่มีบันทึกอาหาร', report.totals.budget],
            ['จำนวนวันที่มีบันทึกอาหาร (วัน)', report.dates.length],
            ['รวมค่าวัตถุดิบ (ไม่รวมแก๊ส)', report.totals.ingredient],
            ['รวมค่าแก๊ส (นับเพียงครั้งเดียว)', report.totals.gas],
            ['รวมค่าใช้จ่ายจากวัตถุดิบและแก๊ส', report.totals.item],
            ['รวมค่าใช้จ่ายที่บันทึกไว้ในมื้ออาหาร', report.totals.meal],
            ['ส่วนต่างยอดมื้ออาหารกับวัตถุดิบและแก๊ส', report.totals.delta]
        ]);
        for (const note of report.diagnostics) expenses.addRow([this.text(note), null]);
        if (cleanedFields) expenses.addRow([`ตัดอักขระควบคุมที่ Excel ไม่รองรับออกจากข้อความ ${cleanedFields} ช่อง โดยไม่เปลี่ยนยอดเงิน`, null]);
        expenses.addRow(['ราคาที่แสดงเป็นต้นทุนในประวัติ ไม่ใช่ใบเสนอราคาจากผู้ขาย', null]);
        this.style(expenses, 2, 5, { 2: '#,##0.00' });
        expenses.getCell('B7').numFmt = '0';
        expenses.views = [{ state: 'normal' }];
        if (report.gasRows.length) this.detailSheet(workbook, 'รายละเอียดค่าแก๊ส', 'รายละเอียดค่าแก๊ส (แยกจากวัตถุดิบ)', report.gasRows, report);
        return workbook;
    },
    async download(snapshot) {
        await this.ensureLibrary();
        const report = JSON.parse(JSON.stringify(snapshot));
        const workbook = this.buildWorkbook(report);
        const buffer = await workbook.xlsx.writeBuffer();
        const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
        const start = report.scope.start, end = report.scope.end;
        const isMonth = start.endsWith('-01') && new Date(`${end}T12:00:00Z`).getUTCDate() === new Date(Number(end.slice(0, 4)), Number(end.slice(5, 7)), 0).getDate() && start.slice(0, 7) === end.slice(0, 7);
        const filename = `MealTrack_Ingredients_${isMonth ? start.slice(0, 7) : `${start}_to_${end}`}.xlsx`;
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url; link.download = filename;
        document.body.appendChild(link);
        try { link.click(); }
        finally { link.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); }
        return filename;
    }
};
