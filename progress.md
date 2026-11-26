# MealTrack: Progress

อัปเดตวันที่ 26 พฤศจิกายน 2026 (Asia/Bangkok), Mode: `IMPLEMENT`
ผู้ใช้สั่ง “ลงมือเลย เอาตามแนะนำ” อนุมัติการพัฒนาและ D01–D06 แล้ว
พัฒนาทั้ง 6 REQ ใน working tree พร้อมทดสอบในเครื่อง
ยังไม่ commit, push, deploy หรือ migrate production
Baseline: `main` @ `57fba445e04d337dd2c6106bd1ba94663eef1e12`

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
| T07 | integration และ device/UAT ทั้งหมด | BLOCKED | BLOCKED |
| T08 | release/staging restore/rollback จริง | BLOCKED | BLOCKED |

TESTED/PASS ของ T00–T06 หมายถึงขอบเขต local automation ตาม
[ผลพัฒนาและ acceptance matrix](docs/IMPLEMENTATION_RESULTS.md)
ไม่ใช่ VERIFIED บนระบบจริง และไม่ปิด acceptance ที่ต้องตรวจ staging/อุปกรณ์จริง
T07/T08 ทำ local integration และ runbook แล้ว
ส่วนที่ BLOCKED คือไม่มี staging snapshot/access และอุปกรณ์จริงใน session นี้
รายละเอียด objective/files/steps/tests/rollback ของ task อยู่ใน
[Implementation plan](implement_plan.md)

## 2. สิ่งที่ตรวจจริง

- Node `npm test`: 34 PASS, 0 FAIL รวม GAS fake sheets/locks/restore
- Browser `npm run test:browser`: 26 PASS ทั้ง Chromium และ WebKit
- ทดสอบกดปุ่ม บันทึก/ล้มเหลว/อ่านกลับ browser context ใหม่ผ่าน API จำลอง
- ตรวจ Excel ที่ดาวน์โหลดจริงด้วย openpyxl และ ZIP/XML อิสระจาก writer
- สร้าง 10,000 แถว: 783ms, 335613 bytes ในรอบล่าสุด ไม่ใช่ SLA
- PDF สรุป A4 แนวนอน 4 หน้า หัวตารางซ้ำ ตรวจภาพหน้าแรก/ท้ายแล้ว
- ตรวจ viewport 390/820/1440px และ timezone ปีใหม่ไทยจากเครื่อง New York
- บล็อกการเรียก production ทั้งหมด: productionRequestsSent = 0
- Syntax 17 JS/GAS: PASS; Markdown 14 ไฟล์: 0 issues โดยไม่ปิดกฎ
- Relative Markdown links และ git diff --check: PASS
- Root dependency audit: 0; vendor มี moderate advisory ตาม Dependencies

คำสั่งและขอบเขตตรวจอยู่ใน [README](README.md)
Artifacts สร้างซ้ำได้ใน test-results/ ซึ่งไม่เก็บเข้า Git
ยังไม่ได้ใช้ GAS/Sheets staging, Excel desktop, iPad หรือเครื่องพิมพ์จริง

## 3. สิ่งที่เปลี่ยนจากแผน

ใช้คำแนะนำ D01–D06: งบต่อวันแบบ effective date, count เป็นการบันทึกสูตร,
ไข่ตามหมวดเดิมและรายการกำกวมให้ตรวจ, ราคาใหม่ไม่ทับประวัติ,
Excel ทุกหมวด/คำค้นตามช่วงแบบ CSV เดิมและ % รวมแก๊ส,
ยืนยันงบด้วย shared passcode ฝั่ง server โดยไม่ redesign auth ทั้งระบบ

เพิ่มชีตรายละเอียดแก๊สเป็นชีตที่ 4 เฉพาะเมื่อมีแก๊ส
เพื่อเก็บรายละเอียดเดิมและพิมพ์หัวตารางได้เมื่อมีหลายหน้า
StandardPrices เก็บ stored bucket labels เดิมพร้อม optional category metadata
เพื่อป้องกัน frontend เก่าเติม defaults ซ้ำเมื่อชื่อหมวดเปลี่ยน
ไม่ physical migrate ประวัติ และไม่เรียก backfill อัตโนมัติ

## 4. เอกสารส่งมอบ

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

## 5. ประวัติงานและขั้นถัดไป

รอบ PLAN_ONLY อ่าน prompt และ source จริง จัดทำเอกสาร 8 ไฟล์โดยไม่แก้แอป
รอบแก้ Problems จัดรูปแบบ Markdown ทั้ง 11 ไฟล์ จาก 377 diagnostics เหลือ 0
จากนั้นผู้ใช้อนุมัติให้ลงมือ จึงเริ่มพัฒนาและทดสอบตามสถานะด้านบน
สถานะ PLAN_ONLY/NOT_RUN ใน baseline evidence เป็นประวัติ ไม่ใช่สถานะปัจจุบัน

งานใน repository ที่อนุมัติครั้งนี้พร้อมให้ตรวจแล้ว
ขั้นถัดไปคือใช้ staging ที่เจ้าของยืนยัน ตรวจรายการใน Release guide
รวมทั้ง backup/restore, Excel/iPad และ Admin UAT
ยังไม่อนุญาตให้ deploy/migrate production อัตโนมัติ
