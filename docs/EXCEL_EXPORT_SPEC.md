# MealTrack: Native Excel Export Specification

baseline feasibility ด้านล่างแยกจาก integrated export ที่พัฒนาแล้ว
สถานะปัจจุบันหลังพัฒนาดู
[Implementation results](IMPLEMENTATION_RESULTS.md)
และ [progress](../progress.md)

วันที่ 26 พฤศจิกายน 2026, `PLAN_ONLY`, REQ-004/005/006
Baseline: `57fba445e04d337dd2c6106bd1ba94663eef1e12`

## Implementation addendum: 27 พฤศจิกายน 2026 (REQ-007)

- ปรับชีต **สรุปวัตถุดิบ** และ **รายละเอียดค่าแก๊ส** เป็น 9 คอลัมน์ (`A..I`) เพื่อให้สอดคล้องกับ Web UI และ PDF โดยใช้ shared logic จาก `ReportData`:
  - Col F: **ราคากลางต่อหน่วย (บาท)** (Numeric Cell จริงเมื่อมีราคากลาง; ข้อความ `ยังไม่กำหนดราคากลาง` หรือ `หน่วยไม่ตรงราคากลาง` เมื่อไม่มี — ไม่ใช้ 0)
  - Col G: **รวมตามราคากลาง (บาท)** (`ปริมาณ × ราคากลางต่อหน่วย` แบบ Numeric Cell; `null` เมื่อขาดราคา)
  - Col H: **รวมบันทึกจริง (บาท)** (ยอดบันทึกจริงย้อนหลัง แบบ Numeric Cell)
  - Col I: **% ของค่าใช้จ่ายจริงทั้งหมด** (Numeric Cell `0.0%`)
- ชีต **สรุปค่าใช้จ่าย** เพิ่มแถวสรุปยอดตามราคากลาง (`B13`–`B15`), ส่วนต่างกับยอดบันทึกจริง (`B16`) และจำนวนรายการขาดราคากลาง (`B17`) โดยคงยอดบันทึกจริงและ `B9` (ค่าแก๊ส) ไว้ครบถ้วน
- AutoFilter ครอบ `A5:I[N]`, Freeze Panes `A6`, A4 Landscape, Repeat Header `$5:$5`, Zero Formulas, Zero External Links

## Implementation addendum: 26 พฤศจิกายน 2026

พัฒนาใน js/excelExport.js แล้ว ใช้ canonical snapshot จาก ReportData
มี 3 ชีตหลักตาม spec และเพิ่มชีต **รายละเอียดค่าแก๊ส** เมื่อมีแก๊ส
เพื่อรักษารายละเอียด CSV เดิมและให้หัวตารางซ้ำเมื่อรายละเอียดแก๊สหลายหน้า
ชีตสรุปค่าใช้จ่ายยังรวมแก๊ส ไม่รวมยอดซ้ำ
row5 เป็นหัวตารางซ้ำ/freeze; autofilter ไม่รวม footer
ส่งออกทุกหมวด/คำค้นในช่วงตาม behavior CSV เดิม พร้อม caption บอก scope

ทดสอบ actual browser download และ independent openpyxl/ZIP/XML ผ่าน
10,000 แถวใช้ 783ms และ 335613 bytes ในเครื่องทดสอบรอบล่าสุด
นี่เป็น integrated writer ไม่ใช่ผล feasibility เดิมในหัวข้อ 3
WebKit 26.5 ดาวน์โหลดได้ แต่ไม่แทนการตรวจ Excel desktop/iPad จริง
ข้อมูลไม่ครบ, โหลด library ไม่ได้ หรือ serialization ล้มเหลว คืนปุ่มให้ลองใหม่
ชื่อที่เริ่ม =,+,-,@ เก็บเป็น string ไม่สร้างสูตรจากผู้ใช้
รายละเอียด dependency/hash และ moderate advisory ที่ยังมีอยู่ดู
[Dependencies](DEPENDENCIES.md)

## 1. Existing CSV inventory

พบ entry point เดียว: `index.html:954` → `Stats.exportToCSV`
ใน `js/stats.js:200–240` ไม่มี CSV helper ที่มี consumer อื่นใน checkout

- Section1: date,meal_type,menu_name,total_cost จาก monthData
  ในช่วงวันที่เลือกแบบ inclusive
- Section2: index,name,category,qty,unit,total จาก cached aggregated rows
  ทุกหมวด ไม่ใช้ activeIngredientCat/search; ไม่ export % หรือ unit price
- Encoding UTF-8+BOM, MIME text/csv, Blob+anchor download
- Filename `Meal_And_Ingredients_Summary_${year}_${month}.csv`
  ใช้ calendar month ไม่ใช่ selected custom range
- ไม่มี revokeObjectURL, loading/empty/failure guard; quote escaping ไม่ครบ
- PDF แยกเป็น Stats.printReport และ DailyExport iframe print;
  ไม่เปลี่ยนสองเส้นทางนี้เป็น Excel

## 2. Technical decision และหลักฐาน

เสนอ ExcelJS **4.4.0** browser document workbook ผ่าน prebundled
`dist/exceljs.min.js`; MIT license เก็บ notice พร้อมไฟล์ที่ vendor
ไม่ใช้ Node streaming APIs หรือเพิ่ม server เพื่อ export
รองรับรูปแบบที่ต้องการจาก sandbox จริงในหัวข้อ3

เอกสารและ license ของ version ที่ตรวจ:

- [ExcelJS v4.4.0 README][exceljs-readme]
- [ExcelJS v4.4.0 license][exceljs-license]
- [ExcelJS v4.4.0 package manifest][exceljs-package]

เอกสารระบุ browser ใช้ document workbook และมี bundle ให้
การตั้ง print/style/type ที่ระบุด้านล่างตรวจซ้ำจากไฟล์ที่สร้างจริงแล้ว
ไม่อ้างเพียงว่า library export .xlsx ได้จึงต้องทำทุก feature ได้

Alternative assessment:

- Existing dependencies: ไม่มี XLSX writer ให้ reuse
- Handwritten OOXML: เพิ่มภาระ ZIP/XML/styles/relationships และ QA มาก
  โดยไม่ช่วย workflow เดิม จึงไม่เลือก
- เพิ่ม GAS export ผ่าน spreadsheet ชั่วคราว: เพิ่ม permissions/writes/cleanup
  และ cloud round-trips จึงไม่จำเป็นสำหรับ static frontend นี้
- CSV/HTML rename ไม่ผ่าน OOXML contract จึงไม่ใช่ทางเลือก
- ยังไม่ได้ benchmark spreadsheet libraries อื่น ไม่กล่าวอ้างความสามารถ
  หรือข้อจำกัดของ library อื่นโดยไม่มีหลักฐาน

Dependency rollout ที่เสนอสำหรับ T06:

- vendor pinned4.4.0 bundle+license ใน local static assets และ lazy-load
  เมื่อ export ครั้งแรก ไม่เพิ่ม runtime CDN แบบ unpinned
- SHA256 ของ bundle ที่ทดสอบ:

```text
7e49da68588e250dbb8bba190d2caa8ab3787cc0284bda1d8b2f805c4df742c9
```

- bundle947702bytes; gzip257180bytes ที่วัดด้วย Python gzip
- ติดตั้งเฉพาะ temp sandbox ในงานนี้ ไม่มี package/dependency ใหม่ใน repo
- npm install แสดง deprecation ของ transitive packages หลายตัว;
  ยังไม่ได้ทำ dependency vulnerability audit ที่รับรองได้
  ก่อน vendor ต้องตรวจ bundle/provenance/advisories/license อีกครั้ง
  ไม่อ้างว่า pin version ทำให้ไม่มีช่องโหว่

## 3. Feasibility proof ที่ทำจริง

ExcelJS4.4.0 bundle ทำงานใน Chromium151.0.7922.34 `about:blank`
สร้าง synthetic workbook แล้ว download ผ่าน Blob/anchor
openpyxl เปิดตรวจอิสระ และ zipfile ตรวจ OOXML structure
ไม่ใช้ application data หรือ production endpoint

| Check | ผลจริง |
| --- | --- |
| Format | ZIP, Content Types, workbook/sheet XML พบจริง |
| Sheets | ingredient, meal, expense summary ภาษาไทย |
| Numeric cells | qty/price/amount/share เป็น type n |
| Sample1 | qty771, price40, amount30840 |
| Sample2 | qty5, weighted price46, amount230 |
| Styles | header FF0F4C3A, white bold, thin border |
| Formats | quantity8decimals, money2decimals, percent1decimal |
| Merge | A1:H1, A2:H2, A3:H3 เท่านั้น |
| Freeze/filter | A6, A5:H1007 ไม่รวม summary row1008 |
| Paper | 9=A4, landscape, fitWidth1/fitHeight0 |
| Print | area A1:H1008, repeat row5 พบ defined names |
| Security | formula cells0, externalLinks0, formula-like text s |
| Protection | false |
| Size/time | 1002data rows,37303bytes,writeBuffer98.1ms |

นี่คือ library feasibility เท่านั้น ไม่ใช่ XLSX-01–06 ของ feature ที่ยังไม่มี
ค่า performance เป็นหนึ่ง run บนเครื่องนี้ ไม่ใช่ SLA/ผล iPad
ไม่ได้เปิด Microsoft Excel/LibreOffice จริงหรือ print preview จริง
ยังไม่รับรอง Thai font availability, physical pagination หรือ Safari download

## 4. Export scope และ data source contract

หลัง T04 ต้องสร้าง immutable ReportSnapshot จาก confirmed raw records
ครบทุกเดือนใน selected inclusive date range ก่อนกด export
ไม่อ่าน monthData ที่กำลังถูก propagate หรือ DOM formatted strings
snapshot เก็บ scope/completeness/generatedAt/policies/source provenance
ระหว่าง export เปลี่ยน filter ไม่เปลี่ยนข้อมูล workbook ที่กำลังสร้าง

Default D05: รักษา CSV semantics ส่งออกทุกหมวดและทุกคำค้นตามช่วงวันที่
แสดง caption ใกล้ปุ่มว่า “ส่งออกทุกหมวดในช่วงวันที่ที่เลือก”
และ row3 ทุก sheet ระบุ scope ชัด รวม active UI filter ที่ไม่ได้ apply
ถ้าต้อง filtered export ให้เพิ่ม filtered-view sheet หลังยืนยัน
ไม่ทิ้งข้อมูล full sheets เดิมและไม่เปลี่ยน meal scope ด้วย ingredient filter

ชื่อไฟล์จาก actual scope:

- ทั้งเดือน: `MealTrack_Ingredients_2026-11.xlsx`
- custom: `MealTrack_Ingredients_2026-11-01_to_2026-11-26.xlsx`
- ใช้ ค.ศ. ISO เพื่อ filename คงที่; หัวรายงานภาษาไทยแสดง พ.ศ.ได้
- MIME: `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`

## 5. Row calculation contract

ใช้ ReportData canonical rows ร่วมกับ UI/Stats PDF:

```text
identityKey, name, categoryId, categoryLabel, expenseKind
quantity: finite number or null
unit: known canonical unit or unknown label
unitPrice: finite number or null
totalAmount: saved historical amount or explicit unresolved
priceBasis: single | weighted | unknown
share: ratio 0..1 when denominator valid
sourceRefs[], metadataProvenance, reviewReason
```

- priority saved historical total ที่ valid รวม0; fallback qty*price
  เฉพาะ totalหายและ qty/price valid; null/empty ไม่แปลง0โดยพลการ
- group stable ID ถ้ามีและพิสูจน์ได้ มิฉะนั้น normalized exact name+unit
  แยก unknown/provenance conflict; ไม่รวม kg/ถุง/แผง
- unitPrice=sum actual amount/sum compatible positive quantity;
  หลายราคาติดข้อความ “ราคาเฉลี่ยถ่วงน้ำหนัก” ใน note ของ cell/row3
- fixture771/30840→40;120.5/21690→180;2×40+3×50→46
  ไม่ hardcodeค่าเหล่านี้ลง master และไม่ใช้ current price แทนอดีต
- zero/unknown quantity หรือ missing amount → price null, cellว่างพร้อม note;
  invalid/negative legacy row อยู่ review section ไม่สร้าง NaN/Infinity
- เก็บ precision ภายในเต็มแบบ Number เดิม; money/price format2decimals,
  quantity format `#,##0.########` และเพิ่ม decimals ถ้าข้อมูลจำเป็น
  ไม่ truncate stored quantity เพื่อ layout
- share denominator default all item cost รวม gas ก่อน category/search
  ตามเดิม D05; label/footnote บอกตัวหารจริง ไม่อ้างว่าเป็น allocation budget
- category subtotal + gas + review/other amounts = item grand total;
  saved meal grand total แสดงแยกและ delta เมื่อไม่เท่ากัน ไม่แก้เงินกลบส่วนต่าง
- ไม่เพิ่ม tax/discount/conversion เพราะไม่พบ contract จริง
- ถ้ามี amount ที่ยังพิสูจน์ไม่ได้ ให้แสดง known subtotal และสถานะ
  totalsIncomplete; ไม่ถือว่า grand total เป็น0หรือครบถ้วน
  export ฉบับยืนยันยอดต้องรอ resolve หรือมีโหมด review ที่ระบุชัด

## 6. Workbook sheets และ layout

ใช้ static numeric values เพื่อคง historical amounts และไม่ขึ้นกับ
Excel formula recalculation/cached result; ผู้ใช้แก้ไขและคำนวณต่อได้
ไม่มี protection หรือ macro; ไม่สวมว่าเป็นใบเสนอราคาจากผู้ขายจริง

### Sheet1: สรุปวัตถุดิบ

- row1 merged A1:H1: ชื่อรายงานและ MealTrack
- row2 merged A2:H2: ชื่อโรงเรียนตาม UI+ช่วงวันที่จริง
- row3 merged A3:H3: scope, price semantics, percent denominator
- row4: spacing/diagnostics สั้น; ถ้าข้อความยาวจัด row height ให้พอดี
- row5 headers; rows6..N เป็น main ingredient data ไม่ merge data rows

| Col | Field | Type |
| --- | --- | --- |
| A | # | number |
| B | ชื่อวัตถุดิบ / เครื่องปรุง | string |
| C | หมวดหมู่ | string |
| D | ปริมาณรวมที่ใช้ | number/null |
| E | หน่วยนับ | string |
| F | ราคาต่อหน่วย (บาท) | number/null |
| G | รวมเป็นเงิน (บาท) | number/null |
| H | % ของค่าใช้จ่ายทั้งหมด | number/null |

หน่วยอยู่ E ราคาต่อหน่วย F และยอดเงิน G ตามตำแหน่งที่ขอ
H ใช้ label ตาม D05 ที่ยืนยันและ footnote อธิบายตัวหาร
หลัง data rows เว้น1row แล้ว category subtotals/ingredient subtotal
ไม่รวม gas เข้า ingredient subtotal; ไม่รวม qty ข้ามหน่วยใน summary
review row ที่ยังจัดหมวดไม่ได้แสดงใน expense/review section และจำนวนแจ้ง
autofilter ครอบ A5:H[N] เท่านั้น ไม่รวม summary

### Sheet2: รายการมื้ออาหาร

คง4fields จาก CSV เดิม: วันที่, มื้ออาหาร, ชื่อเมนู, ยอดรวมเงิน(บาท)
sort date ascending และ meal order เช้า/เที่ยง/เย็น;
เก็บ source meal_type ที่แสดงได้และ normalize alias ใน grouping อย่างชัดเจน
ISO date string ทำให้ไม่เลื่อนวันตาม Excel timezone;
money เป็น number, menuเป็น string; footer saved meal total
header/footer rows และ print settings ปรับตาม4คอลัมน์

### Sheet3: สรุปค่าใช้จ่าย

ส่วนบน: budgetตามscope, recorded days, ingredient subtotal, gas expense,
review/other subtotal, item grand total, saved meal grand total และ delta
ต้องบอกว่า budget เป็นประมาณการตามวันที่มี record ตาม D01

gas detail table ต้องคง index,name,category/expense label,qty,unit,price,
total และshare เพื่อรักษาทุก field ที่ CSV เดิมเคยมี
ส่วน review แสดง raw identity/unit/amount/reason โดยไม่หล่นจาก totals
ถ้า gas/review table ยาวข้ามหน้า ใช้ separate detail sheet และ repeat header
เฉพาะตารางนั้น ไม่ตั้ง printTitlesRow ไปซ้ำ sectionที่ไม่ใช่ header
ไม่มี gas ไม่สร้าง fake gas row หรือ cost0ที่อ้างว่ามี transaction

## 7. Styling และ A4 contract

- palette white/dark emerald `#0f4c3a`; header white bold;
  subtotal light emerald; thin grey borders; no heavy decorative graphics
- Sarabun11pt หรือ fontไทยที่เครื่องปลายทางมี; ไม่อ้างว่าฝัง font ลง XLSX
- widths เริ่มต้น A6,B34,C28,D18,E14,F22,G24,H18 แล้วปรับด้วย manual QA
- name/category wrap, textleft, numericright; qty/unit อ่านสัมพันธ์กัน
- row height ตั้งตามข้อความที่ wrap; ExcelJS ไม่ใช่ layout engine ที่
  รับประกัน auto-fit Thai ทุก environment ต้องตรวจ long names จริง
- freeze rows1–5 (`ySplit:5`); autofilter data region ไม่รวม subtotal
- A4 paperSize9, landscape สำหรับ8คอลัมน์,
  fitToPage true, fitToWidth1, fitToHeight0 และไม่ใช้ scale บังคับหน้าเดียว
- margins นิ้ว left/right0.3 top/bottom0.4 header/footer0.2
- printArea A1:H[last meaningful row], repeat row5 สำหรับ detail sheet
- header/footer แสดงช่วงรายงานและ Page &P of &N ได้โดยไม่ใช้ user formula
- สี่คอลัมน์ meal sheetใช้ A4 portrait ได้เมื่อ QA อ่านง่าย;
  ไม่เปลี่ยน global daily PDF orientation ตาม workbook settings

## 8. Download, failure และ security

ปุ่มเดิมเปลี่ยน label/handler ไม่เพิ่มปุ่มซ้ำ; loading state ระหว่าง lazy
load/writeBuffer, disable repeated click แล้วคืน state ใน finally
ถ้า snapshot incomplete ให้แจ้งเดือนที่ขาดและไม่ exportเป็นฉบับครบช่วง
complete empty range ให้แจ้งไม่มีข้อมูล ไม่มี damaged download

สร้าง Blob หลัง writeBuffer สำเร็จ; trigger anchor ใน user interaction flow,
cleanup anchor/object URL หลัง browserเริ่ม download โดยไม่ revokeเร็วเกินไป
Safari popup/user-gesture restriction เป็น manual test ไม่เดาว่า awaitผ่านเสมอ
library load/network/serialization failure ต้อง error toast ไม่มี successเท็จ

ข้อความ user ทุกช่องใช้ JS string value ไม่ใช้ `{formula:...}` หรือ
`{hyperlink:...}`; เก็บ =,+,-,@เป็นข้อความ; numeric negativesยังเป็น number
XML control chars ต้อง strip เฉพาะที่ OOXMLห้ามพร้อมระบุ diagnostics
ไม่ตัด newlineที่ผู้ใช้ตั้งใจโดยไม่ทดสอบ; ไม่เอา text เข้า formula/range
ตรวจ zipไม่มี externalLinks/macros/unintended formulas
ไม่เพิ่ม seller/logo/document number ที่ไม่มีในระบบ

## 9. Acceptance QA และ remaining gates

XLSX-01–06/PRICE-04/REP-01 ต้องทดสอบหลัง integration ใหม่ทั้งหมด
independent parser ตรวจ sheet names, values/types, styles, formats,
merges, freeze/filter, defined print names, totals และ data retention
ใช้ zip/XML ตรวจโครงสร้าง ไม่ตรวจนามสกุลหรือ screenshot อย่างเดียว

Microsoft Excel desktop เปิดไม่มี repair/format warning และ preview A4
ทั้งหนึ่งหน้า/หลายหน้า/ชื่อยาว/จำนวนแถวมาก; real iPad Safariทดสอบกดปุ่ม
download/open/share workflow รวม failure และ repeated clicks
ถ้าไม่มีอุปกรณ์ให้ status BLOCKED ไม่อ้างว่าผ่านจาก Chromium emulation
PDF เดิมต้องผ่าน REG-01 และ Stats print CSS ต้องแก้ parse defect F11

[exceljs-readme]: https://raw.githubusercontent.com/exceljs/exceljs/v4.4.0/README.md
[exceljs-license]: https://raw.githubusercontent.com/exceljs/exceljs/v4.4.0/LICENSE
[exceljs-package]: https://raw.githubusercontent.com/exceljs/exceljs/v4.4.0/package.json
