# MealTrack: ผลพัฒนาและขอบเขตการทดสอบ

ตรวจวันที่ 26 พฤศจิกายน 2026 (Asia/Bangkok)
Baseline: `57fba445e04d337dd2c6106bd1ba94663eef1e12`
ผลนี้อ้างถึง working tree ที่ยังไม่ได้ commit ไม่ใช่รุ่นที่ deploy อยู่

ผู้ใช้สั่ง “ลงมือเลย เอาตามแนะนำ” หลังตรวจแผนแล้ว
จึงดำเนินการ D01–D06 และพัฒนาทั้ง 6 REQ ใน repository
ไม่ได้ push, deploy, migrate หรือส่งคำขอไปยัง GAS/Sheets จริง

## 1. สิ่งที่พัฒนา

| REQ | ผลในโค้ด | จุดหลัก |
| --- | --- | --- |
| 001 | ตั้งงบต่อวันตามวันที่เริ่มใช้ รวมถึง 0 บาท | budgetSettings.js/GAS |
| 002 | มื้อสำเร็จจึงเก็บสูตรใหม่; ถามก่อนแทนสูตรเดิม | mealModal/favorites |
| 003 | สามหมวดหลักและค่าแก๊สแยก รักษาข้อมูลเก่า | CategoryPolicy |
| 004 | ราคาต่อหน่วยจริง/เฉลี่ยถ่วงน้ำหนักตามช่วง | ReportData/Stats |
| 005 | ดาวน์โหลด .xlsx จริงพร้อมรูปแบบและ A4 | ExcelExport/ExcelJS |
| 006 | รวมรายงานจากข้อมูลยืนยันชุดเดียวกัน | ReportData/Stats/DailyExport |
| 007 | ราคากลางต่อหน่วยและยอดตามราคากลางสำหรับใบเสนอราคา แยกจากยอดบันทึกจริง | ReportData/Stats/ExcelExport/StandardPrices |

งบใช้ effective date และ revision; วันที่ก่อนเริ่มใช้ยังใช้อัตราเดิม
รวมงบตามวันที่มีบันทึกอาหารตาม scope เดิม ไม่ขยายเป็นทุกวันในปฏิทิน
Backend ตรวจรหัสผ่านและ revision ภายใน lock ก่อนเพิ่มประวัติ
ไม่มีการเก็บรหัสยืนยันงบใน LocalStorage

มื้อที่ส่งไม่สำเร็จเก็บร่างแยกจากยอดยืนยัน ไม่มีข้อความสำเร็จเท็จ
คลังสูตรใช้ ID ก่อนชื่อ มี validation, lock และ conditional create
ไม่เขียนทับสูตรเดิมระหว่างการเก็บเมนูใหม่หรือกู้เมนูเก่า
ตัวนับหมายถึงจำนวนครั้งบันทึกสูตร ไม่ใช่จำนวนมื้อที่บริโภค
มีหน้าตรวจเมนูจากมื้อเก่าของเดือนที่เลือกและปุ่มเก็บทีละสูตรอย่างชัดเจน

ราคากลางใหม่ใช้กับการสร้าง/เลือกข้อมูลใหม่ ไม่แก้ต้นทุนมื้อเก่าเมื่ออ่าน
รวมวัตถุดิบตาม identity และหน่วยที่เข้ากันได้; ต่างหน่วยแยกแถว
ราคาเฉลี่ยใช้ยอดเงินรวม / จำนวนรวม เช่น 2×40 + 3×50 = 230/5 = 46
ยอด 0 ยังคงเป็น 0 ส่วนข้อมูลที่ไม่ทราบแสดงหมายเหตุ
ไม่เดาหน่วยเมื่อ master เก่ามีหลายหน่วยสำหรับชื่อเดียวกัน

รายงานอ่านครบทุกเดือนในช่วงและแสดงสถานะความครบถ้วน
แยกวัตถุดิบ/แก๊ส/ยอดมื้อ พร้อมแสดงส่วนต่างแทนปรับเงินกลบ
ถ้ายอดสำคัญไม่ครบจะไม่ส่งออกเป็นรายงานยืนยันยอด
cache เดือนที่อ่านสำเร็จถูกแทนด้วยข้อมูลส่วนกลางและรักษาเดือนอื่น
ข้อมูลเก่าที่อาจยังไม่ส่งเก็บเป็นร่างก่อนนำออกจากยอดยืนยัน

Excel ส่งออกทุกหมวด/คำค้นในช่วงวันที่ตาม scope CSV เดิม
มี 3 ชีตหลัก และชีตรายละเอียดแก๊สเมื่อมีแก๊ส
PDF สรุปใช้แท็บ/ตัวกรองที่เปิดอยู่ตามคำอธิบายบนหน้า
แก้ CSS พิมพ์ที่เดิมไม่ถูก parse, ข้อความจาง และหน้าว่าง
PDF รายวันฉบับร่างมีข้อความระบุและไม่เปลี่ยนข้อมูลปฏิทิน

## 2. หลักฐานที่รันจริง

| Check | Actual | ขอบเขต |
| --- | --- | --- |
| `npm test` | 34 PASS, 0 FAIL | Node, DOM mocks, GAS fake sheets |
| `npm run test:browser` | 26 PASS | Chromium/WebKit, API จำลอง |
| Independent XLSX parser | PASS | openpyxl + ZIP/XML |
| Chromium PDF | PASS | A4 แนวนอน 4 หน้า หัวตารางซ้ำ |
| Viewport | PASS | 390, 820, 1440px; เลื่อนตารางภายใน |
| 10,000-row XLSX | 783ms, 335613 bytes | เครื่องทดสอบรอบล่าสุด |
| Production requests | 0 | intercept GAS ทุกครั้ง |
| Syntax | PASS | 17 JavaScript/GAS files |
| Markdown lint | PASS | 14 files, 0 issues, default rules |
| Local Markdown links | PASS | ไม่พบปลายทางที่ขาด |
| `git diff --check` | PASS | ไม่พบ whitespace error |

Node tests ที่เก็บใน repository:
[regressions](../tests/regressions.test.cjs),
[report](../tests/report.test.cjs), [GAS](../tests/gas.test.cjs)
และ [browser QA](../tests/browser_qa.py)
มี regression เดิม 6 ข้อที่ทำซ้ำให้ล้มเหลวก่อนแก้ แล้วผ่านหลังแก้
ไม่ได้ถือ baseline ที่ยืนยันข้อผิดพลาดว่า feature ผ่าน

Browser: Chromium 151.0.7922.34 และ WebKit 26.5
ตรวจการกดปุ่มจริง การดาวน์โหลดจริง และอ่านข้อมูลจาก browser context ใหม่
ผ่าน API จำลองร่วมกัน; **ไม่ใช่หลักฐาน cloud durability ของ Google**
ตรวจขอบเขตวันปีใหม่ไทยจากเครื่องจำลอง timezone New York ด้วย
Tailwind สำหรับ QA pin เป็น 3.4.17; fonts/icons ภายนอกถูก block
จึงยังต้องตรวจ typography บนระบบทดสอบจริง

Artifacts สร้างใหม่ได้ใน `test-results/` ซึ่งอยู่ใน .gitignore:
browser-results.json, ไฟล์ .xlsx, ภาพ desktop/mobile/tablet,
PDF 4 หน้า และภาพหน้าแรก/หน้าสุดท้าย
ตรวจภาพ PDF แล้ว ตารางและยอดท้ายไม่ถูกตัด ไม่มี UI แอปปนเข้าพิมพ์
ค่า performance นี้เป็นผลเครื่องเดียว ไม่ใช่ SLA บนอุปกรณ์ทุกเครื่อง

## 3. Acceptance matrix ปัจจุบัน

PASS หมายถึงขอบเขตอัตโนมัติที่ระบุเท่านั้น
BLOCKED หมายถึงมีส่วนที่ต้องใช้ระบบ/อุปกรณ์จริงตาม test case
แม้ขอบเขตจำลองของข้อนั้นผ่านแล้ว

| Test ID | Status | Evidence / ส่วนที่ยังขาด |
| --- | --- | --- |
| BUD-01 | BLOCKED | mock readback ผ่าน; รอ GAS staging durability |
| BUD-02 | BLOCKED | guard/validation/conflict ผ่าน; รอ direct staging API |
| BUD-03 | PASS | history, effective date, 0, report/daily |
| MENU-01 | PASS | UI save/search/reuse/fresh context |
| MENU-02 | PASS | identity, rename, collision, delete, quoted names |
| MENU-03 | PASS | failure/draft/cache race/preview before recovery |
| MENU-04 | BLOCKED | search/count/retry ผ่าน; รอ staging readback |
| CAT-01 | PASS | pricing UI, 3 groups/gas, save/adapter |
| CAT-02 | PASS | legacy roundtrip, review, stable input |
| CAT-03 | PASS | totals, gas once, visible reconciliation |
| PRICE-01 | PASS | 40 และ 180 จากตัวอย่าง Admin |
| PRICE-02 | PASS | weighted 46, UI/XLSX |
| PRICE-03 | PASS | 0/unknown/negative/mixed units/precision |
| PRICE-04 | PASS | canonical UI/XLSX values and scope |
| XLSX-01 | PASS | actual download + independent OOXML parser |
| XLSX-02 | BLOCKED | types/styles/Thai ผ่าน; รอแก้/save ใน Excel จริง |
| XLSX-03 | PASS | scope/10k/load/write/repeat/incomplete failures |
| XLSX-04 | PASS | A4/repeat/freeze/filter/print metadata |
| XLSX-05 | BLOCKED | WebKit ผ่าน; รอ Microsoft Excel และ iPad จริง |
| XLSX-06 | PASS | typed strings, XML cleanup, no external formulas |
| REP-01 | PASS | shared totals, 4-page PDF, draft does not mutate |
| REP-02 | PASS | range/cache/request guard/Thai timezone |
| REG-01 | BLOCKED | local UI/viewports ผ่าน; รอ staging/real Safari/UAT |
| MIG-01 | BLOCKED | fake restore/legacy compatibility ผ่าน; รอ staging |

รายการ staging ต้องตรวจ action compatibility, lock/concurrent writes,
timezone, permissions, readback หลัง refresh และ backup/restore จริง
ไม่ใช้ PASS ของ fake SpreadsheetApp แทนเงื่อนไขเหล่านี้

## 4. การรักษาข้อมูลและข้อจำกัด

ไม่รัน physical migration และไม่เปลี่ยนไฟล์ราคากลางอ้างอิง/ตราโรงเรียน
StandardPrices เก็บ bucket labels เดิมและเพิ่ม category metadata แบบ optional
เพื่อให้โค้ดเดิมอ่านได้และไม่เพิ่ม defaults ซ้ำเพราะเปลี่ยนชื่อหมวด
ข้อมูลย้อนหลังปรับมุมมองด้วย adapter โดยไม่เขียนยอดเงินเดิมใหม่
BudgetSettings เพิ่ม sheet เฉพาะเมื่อบันทึกงบสำเร็จครั้งแรก
อ่านอย่างเดียวไม่สร้าง sheet

ยังใช้ระบบ shared passcode เดิม ไม่ได้เพิ่มบัญชี/roles/ระบบ session ใหม่
การตรวจรหัสยืนยันงบอยู่ฝั่ง GAS แต่ action อื่นยังมีขอบเขต auth เดิม
จึงไม่อ้างว่าระบบได้รับการปรับความปลอดภัยทุกส่วน
กรณี response สูญหายให้ตรวจอ่านกลับ ไม่ blind retry สูตร/งบ

การขึ้นใช้งานยัง BLOCKED ด้วย staging, backup/restore และอุปกรณ์จริง
ไม่ใช่สถานะ VERIFIED ทั้งระบบ
ขั้นตอนที่ทำต่อได้โดยผู้ดูแลอยู่ใน [Release guide](RELEASE_GUIDE.md)
ข้อจำกัด dependency อยู่ใน [Dependencies](DEPENDENCIES.md)
## 5. ผลการปรับปรุง REQ-007 (วันที่ 27 พฤศจิกายน 2026)

### Root Cause และ Business Logic

- เดิม `ReportData.buildReportSnapshot` ใช้ `row.total / row.qty` (ราคาเฉลี่ยย้อนหลัง) เป็น `unitPrice` โดยไม่ได้ดึง `item.price` จาก `StandardPrices` มาคำนวณราคาสำหรับใบเสนอราคา
- ปรับปรุงให้ `ReportData` ใช้ `StandardPrices` เป็น Single Source of Truth สำหรับ `referenceUnitPrice` และ `referenceTotal = qty × referenceUnitPrice` (จับคู่ด้วย `ingredient_id`/ชื่อ+หน่วย พร้อมดัชนี O(1)) โดยคง `recordedTotal` (`total`) และ `historicalUnitPrice` (`unitPrice`) แยกไว้อย่างชัดเจนและไม่แก้ประวัติค่าใช้จ่าย
- ปรับตารางรายงานสรุปวัตถุดิบและค่าแก๊สใน `index.html`, `js/stats.js`, `css/styles.css` และ `js/excelExport.js` เป็น 9 คอลัมน์ (`#`, `ชื่อวัตถุดิบ`, `หมวดหมู่`, `ปริมาณรวมที่ใช้`, `หน่วยนับ`, **`ราคากลางต่อหน่วย (บาท)`**, **`รวมตามราคากลาง (บาท)`**, **`รวมบันทึกจริง (บาท)`**, `% ของค่าใช้จ่ายจริง`) พร้อมแถบแจ้งเตือนเมื่อมีรายการขาดราคากลางหรือหน่วยไม่ตรง

### หลักฐานการทดสอบ REQ-007

| Test ID | Scope | Status | Evidence |
| --- | --- | --- | --- |
| TC-001 | ราคากลางหมูแดง 180 บาท แสดง 180.00 บาท | PASS | `tests/report.test.cjs` + Chrome E2E |
| TC-002 | เปลี่ยนราคากลาง 180 → 190 บาท รายงานแสดง 190.00 บาท | PASS | `tests/report.test.cjs` + `tests/excel.test.cjs` + Chrome E2E |
| TC-003 | ยอดตามราคากลางคำนวณถูก (หมูแดง 21,690, หมูบด 18,000, ไก่สับ 10,165, ข้าวสาร 30,840) | PASS | `tests/report.test.cjs` + `tests/excel.test.cjs` + Chrome E2E |
| TC-004 | ราคากลางต่างจากราคาซื้อจริง ไม่แก้ไขยอดค่าใช้จ่ายในอดีต | PASS | `tests/report.test.cjs` + `tests/excel.test.cjs` + Chrome E2E |
| TC-005 | หลายราคาในอดีตไม่ถูกนำมาเฉลี่ยแทนราคากลาง | PASS | `tests/report.test.cjs` + Chrome E2E |
| TC-006 | Web UI, Excel (`.xlsx`) และ PDF (A4) แสดงราคาและยอดตรงกัน | PASS | `tests/excel.test.cjs` + Chrome E2E + ตรวจภาพ PDF จริง |
| TC-007 | หลัง Refresh ไม่แสดงราคากลางเก่าจาก `localStorage` | PASS | `tests/report.test.cjs` + Chrome reload test |
| TC-008 | ขาดราคากลางแสดง `ยังไม่กำหนดราคากลาง` ไม่ใช่ 0 + แจ้งเตือนยอดไม่สมบูรณ์ | PASS | `tests/report.test.cjs` + `tests/excel.test.cjs` + Chrome E2E |
| TC-009 | หน่วยนับต่างกันแสดง `หน่วยไม่ตรงราคากลาง` ไม่คูณผิดหน่วย | PASS | `tests/report.test.cjs` + `tests/excel.test.cjs` + Chrome E2E |
| TC-010 | กรองหมวดหมู่ ค้นหา และเลือกช่วงวันที่ทำงานปกติ | PASS | Chrome E2E |
| TC-011 | Excel `.xlsx` คงรูปแบบ มี Numeric Cells จริง + 10,000 แถว | BLOCKED (partial PASS) | Node ExcelJS + ZIP/XML + Chrome download ผ่าน; รอเปิดบน Excel desktop/iPad จริง |
| TC-012 | PDF A4 แนวนอน 9 คอลัมน์ไม่ล้นขอบ หัวตารางซ้ำ | PASS | Chrome `Page.printToPDF` (`841.92×594.96pt`) + ตรวจภาพหน้า 1–2 |
| TC-013 | Regression REQ-001–006 (Budget/Favorites/Categories/Daily PDF/GAS) | PASS (local) | `npm test` (47/47 PASS) + Chrome E2E (12/12 PASS); รอ staging/UAT จริง |

### การเก็บงานหลัง Audit (4 จุด)

1. ปรับ `z-index` ของ `#standardPricesModal` (`z-50`) และ `#addStandardItemModal` (`z-[55]`) และเพิ่ม `Stats.openStandardPrices()` ให้เปิดหน้าจัดการราคากลางซ้อนด้านบน `#statsModal` ตรงเดือนที่กำลังดูรายงาน พร้อม live-refresh หลังบันทึก
2. เพิ่ม server-side prior-month rollover ใน `ReportData.loadRange` และ `resolveReferenceCatalog` เมื่อทุกเดือนในช่วงรายงานคืน `data: null` (ยกยอดจากเดือนก่อนบนเซิร์ฟเวอร์ก่อนตกไปชุดเริ่มต้น และไม่อ่าน `localStorage` เก่า)
3. แยกการนับรายการขาดราคากลางในหัวชีต Excel Row 3 รายชีต (ชีตค่าแก๊สไม่แสดงคำเตือนขาดราคากลางของวัตถุดิบ)
4. เพิ่มแถว subtotal `รวม รายการรอตรวจสอบหมวด` ในชีต `สรุปวัตถุดิบ` เมื่อมีรายการที่จัดหมวดไม่ได้ เพื่อให้ยอดหมวดย่อยรวมตรงกับยอดรวมตาราง

### ข้อจำกัดและความเสี่ยงที่ยังเหลือ

- ยังไม่ได้ทดสอบบน GAS/Google Sheets staging จริง, Microsoft Excel desktop และ iPad Safari จริงใน session นี้
- หากช่วงรายงานข้ามหลายเดือนที่มีราคากลางต่างกัน ระบบใช้ราคากลางของเดือนล่าสุดที่บันทึกในช่วงนั้นพร้อมระบุหมายเหตุ (ไม่ได้แยกราคาคนละบรรทัดต่อเดือน)
- หาก `StandardPrices` ยังไม่มีแถวที่บันทึกบนเซิร์ฟเวอร์ในทุกเดือนของช่วงที่เลือก ระบบจะอ้างอิงชุด `DEFAULT_STANDARD_PRICES` พร้อมระบุข้อความแจ้งเตือนให้ทราบ

Admin อ่าน [คู่มือภาษาง่าย](../USER_GUIDE.md)
