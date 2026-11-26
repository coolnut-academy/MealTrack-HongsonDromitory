# MealTrack: Staging, release และ rollback

วันที่ 26 พฤศจิกายน 2026 (Asia/Bangkok)
เอกสารเตรียมขั้นตอน ยังไม่ได้ deploy หรือแก้ข้อมูลส่วนกลางจริง
ผลทดสอบในเครื่องอยู่ใน [Implementation results](IMPLEMENTATION_RESULTS.md)

## 1. ก่อนตั้งระบบทดสอบ

1. เจ้าของระบบระบุ staging ที่แยกจาก production และสิทธิ์ผู้รับผิดชอบ
2. สำเนา Spreadsheet พร้อมทุก sheet/headers/formulas/formatting
   ใช้ข้อมูลที่ลบรายละเอียดส่วนตัวแล้ว และบันทึก inventory/counts
3. เก็บ source frontend รุ่นที่ใช้อยู่และ GAS revision/deployment settings
   พร้อม timezone, permissions และผู้เป็นเจ้าของการรัน
4. สำรองข้อมูล browser cache/ร่างที่ยังไม่ส่ง ก่อน clear หรือเปลี่ยนเครื่อง
5. ระบุ frontend commit/hash และ GAS revision เป็นคู่ใน release record
   งานนี้ยังไม่มี commit/deployment ID ใหม่ จึงต้องกรอกค่าจริงตอนสร้างรุ่น

ห้ามเดา Spreadsheet ID, deployment ID หรือถือ endpoint ใน config ว่า staging
ยังไม่มีหลักฐานว่า schema/permissions/quotas ของระบบจริงตรงกับ repository

## 2. ติดตั้ง staging

1. ใช้ Apps Script project ของ staging และผูก Spreadsheet สำเนา
2. ใส่ GAS ทั้ง 3 ไฟล์จากรุ่นเดียวกัน:
   `Code.gs`, `FavoriteMenus.gs`, `BudgetSettings.gs`
3. โค้ดใช้ `SpreadsheetApp.getActiveSpreadsheet()`
   ต้องผูก script กับ Spreadsheet สำเนาที่ถูกต้อง ไม่ได้อ่าน SPREADSHEET_ID
   ตั้ง Script timezone เป็น Asia/Bangkok และตรวจ headers ให้ตรงตามโค้ด
   ห้ามแก้ header โดยเดาข้อมูล
4. Deploy web app ของ staging ด้วยสิทธิ์/ผู้รันที่เจ้าของอนุมัติ
5. ตั้ง `CONFIG.API_URL` ของ frontend สำหรับ staging เป็น URL staging จริง
6. ให้ static server เสิร์ฟ index, css, JS ทุกไฟล์, ตราโรงเรียน และ vendor
   ต้องมี `vendor/exceljs-4.4.0.min.js` พร้อม license
7. เปิด browser context ใหม่ ปิดแท็บเก่าของรุ่นก่อน
   ตรวจ network ว่าทุก write ไป staging เท่านั้น

ไม่ต้องสร้าง BudgetSettings ด้วยมือ
get/read ไม่สร้าง sheet; การบันทึกงบที่ผ่านรหัสและ validation ครั้งแรกจึงสร้าง
schema: id, effective_from, daily_rate, revision, updated_at
ห้ามรัน bulk migration หรือ backfill อัตโนมัติ

## 3. ตรวจรับก่อนขึ้นจริง

- [ ] Read actions ของทุกเดือน/สูตร/ราคากลาง/งบ ทำงานกับ schema สำเนาจริง
- [ ] งบ 6,000 เริ่มวันที่เลือก อ่านกลับอีกเครื่องได้; 0 ไม่ fallback
- [ ] รหัสผิด/ขาด/stale revision ไม่เขียนข้อมูล; concurrent save ไม่ทับเงียบ
- [ ] บันทึกมื้อสำเร็จแล้วค้นสูตรใหม่เจอ; failed meal ไม่เพิ่มสูตร
- [ ] สูตรเดิมต้องยืนยัน update; rename/delete อ่านกลับและไม่เปลี่ยนมื้อเก่า
- [ ] ตรวจเมนูเก่าเป็น preview; กดเก็บทีละสูตร ไม่เขียนทับสูตรเดิม
- [ ] ราคากลางใหม่ไม่แก้มื้อเก่า; เปลี่ยนเดือนแล้วไม่ปน cache
- [ ] ข้อมูลครบทุกเดือนก่อน export; หน่วยไม่ชัดและส่วนต่างมีหมายเหตุ
- [ ] ยอด UI/Excel/PDF เทียบรายการเดียวกันได้ รวมแก๊สครั้งเดียว
- [ ] เปิด .xlsx ใน Microsoft Excel จริง ไม่มี repair warning
- [ ] แก้ numeric cell แล้ว save; A4 preview หลายหน้าไม่ตัดหัว/ท้าย
- [ ] iPad Safari จริงดาวน์โหลด/เปิดไฟล์ได้ และ UI ใช้งานสะดวก
- [ ] ทดสอบเครื่องพิมพ์จริงและฟอนต์ไทยบนอุปกรณ์ที่จะใช้งาน
- [ ] Admin ทดลองขั้นตอนใน USER_GUIDE และยืนยันความหมายหมวด/งบ
- [ ] Restore backup ใน staging แล้วตรวจ count/IDs/units/prices/totals
- [ ] ทดลอง rollback คู่ frontend/GAS และตรวจข้อมูลใหม่ไม่ถูกทับ

บันทึกผู้ตรวจ วันที่ อุปกรณ์/OS/Excel/Safari versions และหลักฐานต่อรายการ
ถ้ารายการจำเป็นยังไม่ผ่าน ให้ release gate เป็น BLOCKED
WebKit automation และ fake sheet restore ไม่แทนการตรวจอุปกรณ์/Sheets จริง

## 4. แผนขึ้นจริงเมื่อผ่านตรวจและได้รับอนุญาต

1. บันทึกคำอนุญาต deploy และช่วงดำเนินการของเจ้าของระบบ
2. สำรองข้อมูลล่าสุดและรุ่นที่ย้อนกลับได้ก่อนเปลี่ยนจริง
   เก็บ read/write inventory; ไม่ clear cache/ร่างของผู้ใช้โดยพลการ
3. จัดช่วงหยุดเขียนสั้น ๆ ตามที่เจ้าของกำหนด ปิดแท็บเก่าของผู้ใช้งาน
4. Deploy GAS รุ่นที่ผ่าน staging ก่อน แล้วอัปเดต frontend ที่จับคู่กัน
   ยืนยัน config ชี้ production ที่ถูกต้องและ vendor เสิร์ฟได้
5. ตรวจ read actions ก่อน ตรวจ header/timezone และยอดเทียบก่อนเปลี่ยน
6. การทดลอง write บน production ต้องอยู่ในรายการที่เจ้าของอนุญาตชัดเจน
   ตรวจ readback ไม่สร้างมื้อหรือสูตรทดลองทิ้งไว้เอง
7. ตรวจตัวอย่าง UI/Excel/PDF และขอ Admin ยืนยันก่อนเปิดใช้งานเต็ม
8. บันทึก versions, เวลา, ผลตรวจ และปัญหาไว้ใน release record

คู่มือ Admin ระบุปุ่มของรุ่นใหม่ หากยังไม่เห็นปุ่มตั้งงบ/Excel
ให้ตรวจ deployment/cache ของ frontend ก่อนให้ผู้ใช้กรอกข้อมูลซ้ำ

## 5. Rollback โดยรักษาข้อมูลใหม่

หยุดการเขียนตามขอบเขตที่เจ้าของอนุญาตและเก็บ snapshot ปัจจุบันก่อน
ย้อน frontend และ GAS เป็นคู่ที่บันทึกไว้ ตรวจอ่านข้อมูลก่อนเปิดเขียนอีกครั้ง
ไม่ลบ BudgetSettings หรือ metadata ใหม่เพื่อให้โค้ดเก่ารันได้
โค้ดเก่าไม่อ่านงบใหม่และยังใช้อัตราคงที่ ต้องแจ้ง Admin ก่อนใช้รายงานรุ่นเก่า

StandardPrices รุ่นใหม่ใช้ stored bucket labels เดิมและ optional item metadata
แต่ต้องตรวจ payload จริงและ rollback test ใน staging ตาม MIG-01
ห้าม restore Spreadsheet เก่าทับข้อมูลใหม่โดยไม่เทียบรายการที่เพิ่มหลัง backup
หากต้องแก้ข้อมูลให้ทำ delta reconciliation และให้เจ้าของอนุมัติรายการจริง

Physical migration ยังไม่จำเป็นสำหรับ adapter นี้
หาก schema จริงต่างจากที่ตรวจพบ ให้หยุดเฉพาะขั้นที่เกี่ยวข้องและวิเคราะห์เพิ่ม
แนวทางละเอียดอยู่ใน [Data migration plan](DATA_MIGRATION_PLAN.md)
