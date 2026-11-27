# MealTrack: Progress

อัปเดตวันที่ 27 พฤศจิกายน 2026 (Asia/Bangkok), Mode: `IMPLEMENT` (Incremental Update REQ-007)
ดำเนินการปรับปรุง REQ-007 (ราคากลางต่อหน่วยในรายงานสรุปวัตถุดิบและ Excel/PDF สำหรับใบเสนอราคา)
พัฒนาเสร็จสิ้นและทดสอบในเครื่องครอบคลุมทั้ง REQ-001–REQ-007
ยังไม่ commit, push, deploy หรือ migrate production
Baseline ก่อน REQ-007: `main` @ `658b00c`

## 1. สถานะปัจจุบัน

| Task | ขอบเขต | Task status | Test status |
| --- | --- | --- | --- |
| T00 | baseline และ maintained regression harness | TESTED | PASS |
| T01 | บันทึกมื้อ/คลังสูตร/failure/recovery preview | TESTED | PASS |
| T02 | งบตามวันที่เริ่มใช้และ backend guard | TESTED | PASS |
| T03 | สามหมวด/แก๊ส/legacy adapter | TESTED | PASS |
| T04 | canonical report/range/cache/reconciliation | TESTED | PASS |
| T05 | ราคาต่อหน่วย/UI/PDF/print | TESTED | PASS |
| T06 | native styled XLSX/failure/security checks | TESTED | PASS |
| T09 | REQ-007: ราคากลางต่อหน่วย/ยอดใบเสนอราคา/UI/Excel/PDF | TESTED | PASS |
| T07 | integration และ device/UAT ทั้งหมด | BLOCKED | BLOCKED |
| T08 | release/staging restore/rollback จริง | BLOCKED | BLOCKED |

TESTED/PASS ของ T00–T06 และ T09 หมายถึงขอบเขต local automation ตาม
[ผลพัฒนาและ acceptance matrix](docs/IMPLEMENTATION_RESULTS.md)
ไม่ใช่ VERIFIED บนระบบจริง และไม่ปิด acceptance ที่ต้องตรวจ staging/อุปกรณ์จริง
T07/T08 ทำ local integration และ runbook แล้ว
ส่วนที่ BLOCKED คือไม่มี staging snapshot/access, Microsoft Excel desktop และ iPad จริงใน session นี้
รายละเอียด objective/files/steps/tests/rollback ของ task อยู่ใน
[Implementation plan](implement_plan.md)

## 2. สิ่งที่ตรวจจริง (อัปเดตรอบ REQ-007 วันที่ 27 พ.ย. 2026)

- Syntax check 17 ไฟล์ (`js/*.js` + `gas/*.gs`): PASS
- Node `npm test` (`tests/gas.test.cjs`, `tests/regressions.test.cjs`, `tests/report.test.cjs`, `tests/excel.test.cjs`): **47 PASS, 0 FAIL**
  - รวม unit tests สำหรับ TC-001–TC-009, fail-closed standard price load, `ingredient_id` priority, multi-month catalog resolution และ prior-month server rollover ข้ามเดือน/ข้ามปี
  - รวม Excel OOXML integration tests ด้วย ExcelJS + independent ZIP/XML parser (รวมตรวจ per-sheet warning, review category subtotal และสร้างไฟล์ **10,000 แถว** พร้อม 10,000 รายการใน master ใน ~2.5 วินาที)
- Real Headless Google Chrome E2E QA (CDP + mock GAS, `productionRequestsSent = 0`, `pageErrors = 0`): **12/12 PASS**
  - ทดสอบ TC-001–TC-013 + Audit fixes บนหน้าเว็บจริง: กดปุ่ม `จัดการราคากลาง` จากแถบแจ้งเตือนใน `#statsModal` แล้ว `#standardPricesModal` ซ้อนด้านบน (`z-50 > z-40`) เปิดตรงเดือนรายงาน ปรับราคากลางหมูแดง 180 → 190 และ live-refresh รายงานทันที, ตรวจ prior-month rollover เดือน ธ.ค. ยกยอดจาก พ.ย. (`190`), ตรวจคอลัมน์ 9 ช่อง, กรอง/ค้นหา/ช่วงวันที่, reload ไม่ใช้ stale cache และไม่แก้ยอดบันทึกจริงย้อนหลัง
  - ทดสอบดาวน์โหลด `.xlsx` จริงใน Chrome (`MealTrack_Ingredients_2026-11.xlsx`, 15,211 bytes) และตรวจ ZIP/XML ตรงกับ Web UI
  - ทดสอบพิมพ์ A4 แนวนอนจริงด้วย Chrome `Page.printToPDF` (`841.92 × 594.96 pt`, 2 หน้า หัวตารางซ้ำ 9 คอลัมน์ไม่ล้นขอบ) และตรวจภาพเรนเดอร์จริงทุกหน้า
  - ทดสอบ Responsive viewports `1440×1000`, `820×1180`, `390×844` พร้อมตรวจภาพหน้าจอจริง (ไม่ล้นแนวนอน)
  - ทดสอบ Regression (TC-013): BudgetSettings, FavoriteMenus auto-save, MealModal, DailyExport PDF draft preview
- ข้อจำกัดสภาพแวดล้อมรอบนี้: ไม่มี Python/Playwright ใน PATH จึงไม่ได้รัน `tests/browser_qa.py` (อัปเดตสคริปต์ให้ตรงกับ REQ-007 แล้ว) และไม่มี `markdownlint-cli2` ใน `node_modules` รวมถึงยังไม่ได้ทดสอบบน GAS staging, Microsoft Excel desktop และ iPad Safari จริง

## 3. Root Cause และสิ่งเปลี่ยนแปลงใน REQ-007

- **Root Cause**: `ReportData.buildReportSnapshot` (`js/reportData.js`) คำนวณ `row.unitPrice = row.total / row.qty` (ราคาเฉลี่ยย้อนหลังจากยอดที่บันทึกจริง) และใช้ `StandardPrices` (`masters`) เฉพาะหา fallback unit/category เท่านั้น ทำให้ราคาต่อหน่วยในตารางรายงานและ Excel ไม่ตรงกับราคากลางที่กำหนดไว้
- **Business Logic ที่เปลี่ยน**:
  - แยก 4 ค่าทางการเงินชัดเจนบนทุกแถวใน `ReportData`: `referenceUnitPrice` (ราคากลางต่อหน่วยจาก `StandardPrices`), `referenceTotal` (`qty × referenceUnitPrice`), `recordedTotal` (`total`, ยอดบันทึกจริงที่ไม่ถูกแก้ย้อนหลัง), และ `historicalUnitPrice` (`unitPrice`, ราคาอดีตเพื่ออธิบายความต่าง)
  - จับคู่ด้วย `ingredient_id` ก่อนแล้วจึงชื่อที่ normalize + หน่วยนับที่ตรงกัน (`O(1)` index); หากไม่มีราคากลางแสดง `ยังไม่กำหนดราคากลาง`, หากหน่วยไม่ตรงแสดง `หน่วยไม่ตรงราคากลาง` โดยไม่ใช้ `0` และไม่เฉลี่ยแทน พร้อมแจ้งเตือนว่ายอดเสนอราคายังไม่สมบูรณ์
  - `ReportData.loadRange` ดึง `API.getStandardPrices` สดทุกครั้ง (ไม่อ่านราคาเก่าจาก `localStorage`) และ fail-closed เมื่อโหลดราคากลางไม่สำเร็จ
  - Web UI, PDF (A4 landscape) และ Excel (`.xlsx`) ใช้ shared helpers จาก `ReportData` (`buildReportSnapshot`, `referencePriceText`, `rowNotes`, `summarizeRows`) ชุดเดียวกัน
- **ไฟล์หลักที่แก้ไข**: `js/reportData.js`, `js/stats.js`, `js/excelExport.js`, `js/standardPrices.js`, `js/mealModal.js`, `index.html`, `css/styles.css`, `tests/report.test.cjs`, `tests/excel.test.cjs`, `tests/browser_qa.py` (ไม่เปลี่ยน GAS API contract)

## 4. สิ่งที่เปลี่ยนจากแผนเดิม (REQ-001–006)

ใช้คำแนะนำ D01–D06: งบต่อวันแบบ effective date, count เป็นการบันทึกสูตร,
ไข่ตามหมวดเดิมและรายการกำกวมให้ตรวจ, ราคาใหม่ไม่ทับประวัติ,
Excel ทุกหมวด/คำค้นตามช่วงแบบ CSV เดิมและ % รวมแก๊ส,
ยืนยันงบด้วย shared passcode ฝั่ง server โดยไม่ redesign auth ทั้งระบบ

เพิ่มชีตรายละเอียดแก๊สเป็นชีตที่ 4 เฉพาะเมื่อมีแก๊ส
เพื่อเก็บรายละเอียดเดิมและพิมพ์หัวตารางได้เมื่อมีหลายหน้า
StandardPrices เก็บ stored bucket labels เดิมพร้อม optional category metadata
เพื่อป้องกัน frontend เก่าเติม defaults ซ้ำเมื่อชื่อหมวดเปลี่ยน
ไม่ physical migrate ประวัติ และไม่เรียก backfill อัตโนมัติ

## 5. เอกสารส่งมอบ

- [คู่มือ Admin ภาษาง่าย](USER_GUIDE.md)
- [Implementation results/acceptance matrix](docs/IMPLEMENTATION_RESULTS.md)
- [Staging/release/rollback runbook](docs/RELEASE_GUIDE.md)
- [Dependency provenance/advisory scope](docs/DEPENDENCIES.md)
- [Codebase audit เดิม](docs/CODEBASE_AUDIT.md)
- [Requirements](docs/REQUIREMENTS_ANALYSIS.md)
- [Impact analysis](docs/IMPACT_ANALYSIS.md)
- [Data migration plan](docs/DATA_MIGRATION_PLAN.md)
- [Excel spec](docs/EXCEL_EXPORT_SPEC.md)
- [Test plan](docs/TEST_PLAN.md)
- [Implementation plan](implement_plan.md)

## 6. ประวัติงานและขั้นถัดไป

รอบ PLAN_ONLY อ่าน prompt และ source จริง จัดทำเอกสาร 8 ไฟล์โดยไม่แก้แอป
รอบแก้ Problems จัดรูปแบบ Markdown ทั้ง 11 ไฟล์ จาก 377 diagnostics เหลือ 0
จากนั้นผู้ใช้อนุมัติให้ลงมือ จึงเริ่มพัฒนาและทดสอบตามสถานะด้านบน
สถานะ PLAN_ONLY/NOT_RUN ใน baseline evidence เป็นประวัติ ไม่ใช่สถานะปัจจุบัน

งานใน repository ที่อนุมัติครั้งนี้พร้อมให้ตรวจแล้ว
ขั้นถัดไปคือใช้ staging ที่เจ้าของยืนยัน ตรวจรายการใน Release guide
รวมทั้ง backup/restore, Excel/iPad และ Admin UAT
ยังไม่อนุญาตให้ deploy/migrate production อัตโนมัติ
