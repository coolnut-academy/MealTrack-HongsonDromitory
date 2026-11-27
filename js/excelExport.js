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
    referencePeriodLabel(report) {
        if (report.referencePriceSource === 'monthly_master' && report.referencePriceMonth) {
            return ` • อ้างอิงราคากลางเดือน ${report.referencePriceMonth}`;
        }
        if (report.referencePriceSource === 'prior_monthly_master' && report.referencePriceMonth) {
            return ` • อ้างอิงราคากลางเดือน ${report.referencePriceMonth} (ยกยอดจากเดือนก่อน)`;
        }
        if (report.referencePriceSource === 'default_template') {
            return ' • อ้างอิงชุดราคากลางเริ่มต้นระบบ';
        }
        return '';
    },
    title(sheet, title, report, count = 9, sheetMissingRefCount = null) {
        const end = String.fromCharCode(64 + count);
        let subtitle = 'ส่งออกทุกหมวดและทุกคำค้น • คอลัมน์ F–G คำนวณตามราคากลางสำหรับใบเสนอราคา • คอลัมน์ H–I รักษายอดบันทึกจริงย้อนหลัง';
        const missingRef = sheetMissingRefCount === null ? (report.totals?.missingReferenceCount || 0) : sheetMissingRefCount;
        if (count === 9 && missingRef > 0) {
            subtitle += ` • หมายเหตุ: ยอดตามราคากลางในตารางนี้ยังไม่สมบูรณ์ (ขาด ${missingRef} รายการ)`;
        } else if (count === 4) {
            subtitle = 'ส่งออกรายการมื้ออาหารที่บันทึกจริงในช่วงวันที่ที่เลือก (ยอดบันทึกจริงไม่เปลี่ยนเมื่อปรับราคากลาง)';
        } else if (count === 2) {
            subtitle = 'สรุปงบประมาณ ยอดค่าใช้จ่ายที่บันทึกจริง และยอดตามราคากลางสำหรับจัดทำใบเสนอราคา';
        }
        const lines = [
            title,
            `MealTrack โรงเรียนห้องสอนศึกษาในพระอุปถัมภ์ฯ • ${report.scope.start} ถึง ${report.scope.end}${count === 9 || count === 2 ? this.referencePeriodLabel(report) : ''}`,
            subtitle
        ];
        lines.forEach((line, idx) => {
            sheet.mergeCells(`A${idx + 1}:${end}${idx + 1}`);
            const cell = sheet.getCell(idx + 1, 1);
            cell.value = this.text(line);
            cell.font = { name: 'Sarabun', size: idx === 0 ? 16 : 11, bold: idx === 0, color: { argb: 'FF0F4C3A' } };
            cell.alignment = { wrapText: true, vertical: 'middle' };
            sheet.getRow(idx + 1).height = idx === 0 ? 30 : 34;
        });
        sheet.pageSetup = {
            paperSize: 9, orientation: count >= 8 ? 'landscape' : 'portrait',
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
        const refUnitCell = row.referenceUnitPrice !== null && row.referenceUnitPrice !== undefined
            ? row.referenceUnitPrice
            : this.text(ReportData.referencePriceText(row));
        return [
            index + 1,
            this.text(row.name),
            this.text(row.category),
            row.qty,
            this.text(row.unit),
            refUnitCell,
            row.referenceTotal ?? null,
            row.recordedTotal ?? row.total,
            row.share
        ];
    },
    detailSheet(workbook, name, title, rows, report, subtotals = false) {
        const sheet = workbook.addWorksheet(name);
        const totalSummary = ReportData.summarizeRows(rows, report.totals.item, report.totals.unknownItemAmounts);
        this.title(sheet, title, report, 9, totalSummary.missingReferenceCount);
        sheet.columns = [6, 30, 24, 15, 13, 21, 21, 21, 15].map(width => ({ width }));
        sheet.getRow(5).values = ['#', 'ชื่อวัตถุดิบ / เครื่องปรุง', 'หมวดหมู่', 'ปริมาณรวมที่ใช้', 'หน่วยนับ', 'ราคากลางต่อหน่วย (บาท)', 'รวมตามราคากลาง (บาท)', 'รวมบันทึกจริง (บาท)', '% ของค่าใช้จ่ายจริงทั้งหมด'];
        const missingPriceRowNumbers = [];
        rows.forEach((row, index) => {
            const added = sheet.addRow(this.rowValues(row, index));
            const notes = ReportData.rowNotes(row);
            if (row.referenceUnitPrice === null || row.referenceUnitPrice === undefined) {
                missingPriceRowNumbers.push(added.number);
            }
            if (notes.length) added.getCell(6).note = this.text(notes.join('\n'));
            if (row.historicalPriceBasis === 'weighted' && row.historicalUnitPrice !== null) {
                const histStr = row.historicalUnitPrice.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
                added.getCell(8).note = this.text(`ราคาเฉลี่ยถ่วงน้ำหนักที่บันทึกจริงในอดีต = ${histStr} บาท/${row.unit}`);
            }
        });
        const lastDataRow = sheet.rowCount;
        sheet.addRow([]);
        if (subtotals) {
            for (const cat of CategoryPolicy.groups) {
                const list = rows.filter(row => row.categoryId === cat.id);
                const summary = ReportData.summarizeRows(list, report.totals.item, report.totals.unknownItemAmounts);
                const catRow = sheet.addRow(['', `รวม ${cat.name}`, '', list.length, 'รายการ', null, summary.referenceTotal, summary.recordedTotal, null]);
                if (!summary.referenceComplete) {
                    catRow.getCell(7).note = this.text(`ยอดตามราคากลางของหมวดนี้ยังไม่สมบูรณ์ เนื่องจากขาดราคากลางหรือหน่วยไม่ตรง ${summary.missingReferenceCount} รายการ`);
                }
            }
            const reviewRows = rows.filter(row => !CategoryPolicy.groups.some(cat => cat.id === row.categoryId));
            if (reviewRows.length) {
                const reviewSummary = ReportData.summarizeRows(reviewRows, report.totals.item, report.totals.unknownItemAmounts);
                const reviewRow = sheet.addRow(['', 'รวม รายการรอตรวจสอบหมวด', '', reviewRows.length, 'รายการ', null, reviewSummary.referenceTotal, reviewSummary.recordedTotal, null]);
                if (!reviewSummary.referenceComplete) {
                    reviewRow.getCell(7).note = this.text(`ยอดตามราคากลางของรายการรอตรวจสอบหมวดยังไม่สมบูรณ์ เนื่องจากขาดราคากลางหรือหน่วยไม่ตรง ${reviewSummary.missingReferenceCount} รายการ`);
                }
            }
        }
        const totalLabel = totalSummary.referenceComplete
            ? 'รวมรายการในตารางนี้'
            : `รวมรายการในตารางนี้ (ยอดราคากลางยังไม่ครบ — ขาด ${totalSummary.missingReferenceCount} รายการ)`;
        const totalRow = sheet.addRow(['', this.text(totalLabel), '', rows.length, 'รายการ', null, totalSummary.referenceTotal, totalSummary.recordedTotal, totalSummary.share]);
        if (!totalSummary.referenceComplete) {
            totalRow.getCell(7).note = this.text(`ยอดรวมตามราคากลางยังไม่สมบูรณ์ เนื่องจากมีรายการที่ขาดราคากลางหรือหน่วยไม่ตรง ${totalSummary.missingReferenceCount} รายการ`);
            const missingNames = rows
                .filter(row => row.referenceUnitPrice === null || row.referenceTotal === null)
                .slice(0, 10)
                .map(row => `${row.name} (${row.unit})`)
                .join(', ');
            const more = totalSummary.missingReferenceCount > 10 ? ` และอีก ${totalSummary.missingReferenceCount - 10} รายการ` : '';
            sheet.addRow(['', this.text(`หมายเหตุ: กรุณากำหนดราคากลางเพิ่มเติมก่อนจัดทำใบเสนอราคา: ${missingNames}${more}`), '', null, '', null, null, null, null]);
        }
        this.style(sheet, 9, lastDataRow, { 4: '#,##0.####################', 6: '#,##0.00', 7: '#,##0.00', 8: '#,##0.00', 9: '0.0%' });
        missingPriceRowNumbers.forEach(rowNum => {
            const cell = sheet.getRow(rowNum).getCell(6);
            cell.font = { name: 'Sarabun', size: 11, bold: true, color: { argb: 'FF92400E' } };
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } };
        });
        return sheet;
    },
    buildWorkbook(report) {
        if (!report.complete || report.totals.incomplete) throw new Error('ข้อมูลยังไม่ครบ กรุณาตรวจสอบก่อนดาวน์โหลด');
        const textFields = [...report.rows.flatMap(row => [row.name, row.category, row.unit]), ...report.meals.flatMap(meal => [meal.date, meal.meal_type, meal.menu_name])];
        const cleanedFields = textFields.filter(value => this.text(value) !== String(value ?? '')).length;
        const workbook = new ExcelJS.Workbook();
        workbook.creator = 'MealTrack';
        this.detailSheet(workbook, 'สรุปวัตถุดิบ', 'รายงานสรุปวัตถุดิบและเครื่องปรุง (อ้างอิงราคากลาง)', report.ingredientRows, report, true);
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
            ['รวมค่าวัตถุดิบที่บันทึกจริง (ไม่รวมแก๊ส)', report.totals.ingredient],
            ['รวมค่าแก๊สที่บันทึกจริง (นับเพียงครั้งเดียว)', report.totals.gas],
            ['รวมค่าใช้จ่ายที่บันทึกจริงจากวัตถุดิบและแก๊ส', report.totals.item],
            ['รวมค่าใช้จ่ายที่บันทึกไว้ในมื้ออาหาร', report.totals.meal],
            ['ส่วนต่างยอดมื้ออาหารกับวัตถุดิบและแก๊ส (บันทึกจริง)', report.totals.delta],
            ['รวมค่าวัตถุดิบตามราคากลาง (สำหรับใบเสนอราคา)', report.totals.referenceIngredient ?? null],
            ['รวมค่าแก๊สตามราคากลาง', report.totals.referenceGas ?? null],
            ['รวมทั้งหมดตามราคากลาง (วัตถุดิบและแก๊ส)', report.totals.referenceItem ?? null],
            ['ส่วนต่างยอดตามราคากลางกับยอดบันทึกจริง (วัตถุดิบ)', report.totals.referenceIngredientDelta ?? null],
            ['จำนวนรายการที่ยังไม่มีราคากลางหรือหน่วยไม่ตรง (รายการ)', report.totals.missingReferenceCount ?? 0]
        ]);
        for (const note of report.diagnostics) expenses.addRow([this.text(note), null]);
        if (cleanedFields) expenses.addRow([`ตัดอักขระควบคุมที่ Excel ไม่รองรับออกจากข้อความ ${cleanedFields} ช่อง โดยไม่เปลี่ยนยอดเงิน`, null]);
        expenses.addRow(['ชีตสรุปวัตถุดิบแสดงราคากลางต่อหน่วยและยอดรวมตามราคากลางสำหรับจัดทำใบเสนอราคา แยกจากยอดบันทึกจริงซึ่งไม่ถูกแก้ไขย้อนหลัง', null]);
        this.style(expenses, 2, 5, { 2: '#,##0.00' });
        expenses.getCell('B7').numFmt = '0';
        expenses.getCell('B17').numFmt = '0';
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
