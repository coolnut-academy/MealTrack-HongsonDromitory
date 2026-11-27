# MealTrack: Requirements Analysis

ตาราง AS-IS และ NOT_STARTED ด้านล่างคือ baseline ก่อนลงมือ
สถานะปัจจุบันหลังพัฒนาดู
[Implementation results](IMPLEMENTATION_RESULTS.md)
และ [progress](../progress.md)

วิเคราะห์วันที่ 26 พฤศจิกายน 2026, `PLAN_ONLY`
อ้างอิง commit `57fba445e04d337dd2c6106bd1ba94663eef1e12`
และ [source inventory E01–E14](CODEBASE_AUDIT.md)

## 1. Requirement authority และ traceability

ใช้ `MealTrack_Implementation_Prompt.md` ฉบับที่อยู่ใน checkout เป็นหลัก
ไม่ได้รับวิดีโอ 4 คลิปหรือภาพต้นฉบับ จึงถือคำบรรยายใน prompt เป็น
requirement source ไม่อ้างว่าได้ดู/ฟังคลิปด้วยตนเอง

- S1: คลิป1 ตาม prompt → REQ-001
- S2: คลิป2 ตาม prompt → REQ-002
- S3: คลิป3–4 และข้อสรุปสำหรับ Admin → REQ-003
- S4: ภาพและข้อความตาม prompt → REQ-004
- S5: คำขอ native Excel ล่าสุด → REQ-005
- S6: ข้อสรุปรวมและการรักษาข้อมูลเดิม → REQ-006
- S7: คำขอเพิ่มเติมจาก Admin (ราคาต่อหน่วยในรายงานสรุปวัตถุดิบต้องตรงกับราคากลางสำหรับใบเสนอราคา) → REQ-007

| REQ | Source | Finding | Code | Tasks | Tests | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| 001 | S1 | F01,F02 | E02,E09 | T02 | BUD-* | VERIFIED |
| 002 | S2 | F03–F05 | E04,E05 | T01 | MENU-* | VERIFIED |
| 003 | S3 | F06 | E06,E07 | T03,T04 | CAT-* | VERIFIED |
| 004 | S4 | F07 | E08 | T04,T05 | PRICE-* | VERIFIED |
| 005 | S5 | F08,F11 | E01,E08 | T06,T07 | XLSX-* | VERIFIED |
| 006 | S6 | F09,F10 | E03,E08 | T03–T08 | REP-*,REG-* | VERIFIED |
| 007 | S7 | F12 | E06,E08 | T09 | TC-001–TC-013 | VERIFIED |

Evidence คือข้อจำกัดเดิมที่ยืนยันได้ ทุก implementation task ยัง
`NOT_STARTED`; `MIG-01` เชื่อม T03/T08 และทุก REQ มี T00 baseline
กับ T07 integration เพิ่มจากรายการหลักข้างต้น

## 2. REQ-001: Admin แก้ไขงบจัดสรร

AS-IS: ไม่มี settings UI/API/store; CONFIG เก็บ daily rate5780;
Stats ใช้จำนวนวันที่มี record × rate; daily report ใช้ rate รายวัน
แต่ official HTML header hardcode5780 และ falsy fallback ทำให้0ใช้ไม่ได้
เป็นข้อจำกัด `VERIFIED` F01/F02 ไม่ใช่การซ่อน settings ที่มีอยู่แล้ว

TO-BE ที่เสนอ: เพิ่มทางเข้า “ตั้งค่างบประมาณ” ใกล้ budget card และ
navigation ทั้ง desktop/mobile ใช้ form/modal/UI feedback เดิม
ถ้า D01 ยืนยัน daily scope ให้เก็บ daily rate พร้อมวันที่มีผล
และใช้ resolver เดียวใน Stats/daily preview/official PDF
ช่วงหลายอัตรารวม rate ตามวันที่มี record รักษา recorded-days semantics
วันที่ไม่มี record ไม่เพิ่มงบใน Stats; daily PDF แสดง rate ของวันที่เลือก

Source of truth ใหม่เสนอ `BudgetSettings` บน GAS/Sheets และ browser cache
ต้องรองรับ absent sheet ด้วย read-only default5780 โดยไม่สร้างข้อมูล
ย้อนหลังเอง; write ต้องตรวจ shared passcode ที่ server ตาม D06
เพิ่ม effective-date records หลัง validate ไม่แก้ history เดิมเงียบ ๆ
รายละเอียด schema อยู่ใน data plan

Acceptance:

- BUD-01: ผู้ถือสิทธิ์ตามระบบหา form ได้ บันทึกแล้วอ่านใหม่จาก staging
  และอุปกรณ์ใหม่ได้ค่าเดิม ไม่พิสูจน์ด้วย cache อย่างเดียว
- BUD-02: 0 เป็น valid explicit value หาก D01 ไม่กำหนดเป็นอื่น;
  empty/negative/non-number/Infinity ต้องปฏิเสธทั้ง UI/server;
  จำกัดสองทศนิยมด้วย validation ที่ชัด ไม่แปลง blank เป็น0โดยปริยาย
- BUD-02: wrong/missing passcode ไม่เปลี่ยนข้อมูล; API false/network error
  แสดงสถานะล้มเหลว/pending ไม่แสดง cloud success
- BUD-03: effective date ใหม่ไม่แก้งบช่วงก่อนหน้า;
  Stats/daily/PDF ใช้ rate เดียวกัน รวม rate0และช่วงข้ามวันมีผล
- ถ้า Admin หมายถึง lump-sum allocated amount ให้หยุด T02 ส่วน schema
  และยืนยัน D01 ก่อน ไม่สร้าง monthly/yearly scope ขึ้นเอง

## 3. REQ-002: เมนูที่บันทึกต้องค้นหาและ reuse ได้

AS-IS: บันทึกมื้อสำเร็จใน local ก่อน API; เมนูใหม่ต้อง confirm toast
ภายใน10วินาทีจึงเรียก FavoriteMenus.save; ไม่มี backend meal→recipe index
recipe cache และ meal cache แยกกัน; failure false อาจคืน success true
ไม่มี top-N restriction ใน search หรือ modal จึงไม่วางแผนแก้ปัญหา
ด้วยการเพิ่ม N เพราะไม่ใช่สาเหตุที่พบ

TO-BE: หลัง cloud meal save ยืนยันสำเร็จ ให้ upsert เมนูใหม่จาก items
ที่บันทึกจริงโดยอัตโนมัติ; ยังคงให้ผู้ใช้เลือกก่อนแทนสูตรเดิมที่เปลี่ยน
ส่วนประกอบ และแยกคำตอบ “มื้อบันทึกแล้ว แต่สูตรยังไม่ซิงค์” ได้
ไม่มี valid item ให้แสดงว่าเก็บชื่อได้แต่ยังไม่มีสูตรให้เติม ไม่สร้างสูตรเดา
snapshot record/date/meal/name/items ก่อน await และไม่อ่าน mutable modal
เมื่อ API ตอบกลับ ป้องกัน save ที่เสร็จช้าใช้ข้อมูลมื้อใหม่

ใช้ normalized name แบบ trim/lowercase/NFC ร่วมกันทั้ง client/server;
ไม่รวมตัวสะกดต่างกันหรือชื่อที่ไม่ยืนยันว่าเป็นเมนูเดียวกัน
id เดิมมี priority เหนือ name ในการแก้ไข; name collision แสดง conflict
ไม่เอาข้อมูลอีกสูตรมาแทนเงียบ ๆ

เพิ่ม server lock สำหรับ find-and-upsert เพื่อลด duplicate จาก concurrent
requests และหยุด blind auto retry ของ recipe mutations ที่เพิ่ม counter
หาก response หายให้ readback/แสดงผลไม่แน่ชัดก่อน retry
ไม่อ้างว่า Sheets เป็น transactional DB

Acceptance:

- MENU-01: จันทร์2026-11-23 มื้อเช้า “ผัดกะหล่ำ” save success แล้วค้นพบ
  โดยไม่ต้องกด timed prompt และ reuse items/qty จริงได้; reload ยังพบ
- MENU-02: save ซ้ำ normalize whitespace/NFC ไม่สร้าง master ซ้ำ;
  edit recipe ตาม id ไม่หายหลัง refetch; delete meal ไม่ลบ reusable recipe
  ตาม default D02; recipe delete หายทั้ง server/cache เมื่อสำเร็จ
- MENU-03: meal failure ไม่สร้าง durable recipe; favorite failure
  ไม่สร้าง phantom success; refetch race ไม่กลืน pending state;
  old records backfill ทำเฉพาะ snapshot/dry-run ตาม data plan
- MENU-04: ค้นเมนูอันดับต่ำในคลังมากกว่า30รายการได้ครบ;
  use_count และ CRUD semantics ตรง D02 รวมผล retry/response loss
- รักษา price prefill ของสูตรเมื่อเลือกสร้างมื้อใหม่;
  ไม่เอาราคากลางปัจจุบันไปแก้ persisted history โดยแฝงกับ bug fix

## 4. REQ-003: สามหมวดวัตถุดิบและแก๊สแยก

AS-IS: master ใช้ชื่อ4หมวด ไม่ใช่ IDs; ข้าวสาร/ไข่ไก่อยู่ dry;
Stats filter “ข้าวสาร & เนื้อสัตว์” รวม fresh+ชื่อข้าวสาร โดยไม่เปลี่ยน
stored category จึงแถวข้าวสารยังเป็น dry ทั้งที่อยู่ใน filter meat
mergeWithDefaults match ชื่อ exact และเติม categories/items เดิมกลับ

TO-BE: adapter เดียวแปลง master/read model เป็น stable target IDs
`meat`, `rice_dry`, `produce`; `cooking_gas` เป็น expenseKind แยก
“ทั้งหมด” เป็น filter state ไม่สร้าง stored category ชื่อนี้
ไม่เปลี่ยน generic อาหารสดทั้งก้อนเป็นเนื้อสัตว์โดยไม่ตรวจแต่ละ item
ไม่ลบ gas หรือคิด gas ซ้ำ แยกช่องค่าแก๊สใน master/form/report
แต่ยังอ่าน gas legacy item ภายใน MealRecords ได้

Acceptance:

- CAT-01: UI pricing/search/filter และรายงานเห็นสามหมวดตรงกัน;
  ข้าวสารไป rice_dry, หมู/ไก่ที่ยืนยันแล้วไป meat, vegetables ไป produce
- CAT-02: ไข่ไก่/processed/custom unknown อยู่ review list ตาม D03;
  ไม่เดาด้วยคำว่าไก่/อาหารสดเพียงอย่างเดียว; records ไม่หายไม่ orphan
- CAT-03: ingredient subtotal + gas + other/review expenses ที่มีจริง
  และแสดงอย่างตรวจสอบได้ = item grand total โดย gas ถูกนับครั้งเดียว
  ต้องเทียบกับ meal grand total และแจ้ง difference ถ้าข้อมูลเก่าขัดกัน
- merge defaults/clone/save/reload ไม่เพิ่มหมวดเก่าหรือรายการซ้ำกลับมา

## 5. REQ-004: คอลัมน์ราคาต่อหน่วย

AS-IS: item.price/total มีใน meal JSON; Stats ไม่แสดง price และรวมด้วย
ชื่ออย่างเดียว; unit/category lookup จากเดือนปฏิทินปัจจุบัน;
ไม่มี supported unit conversion; daily official PDF มี price/unit อยู่แล้ว

TO-BE: ใช้ canonical row model ร่วม UI/XLSX/Stats print;
ลำดับ8คอลัมน์ตาม prompt คือ #, ชื่อ, หมวด, ปริมาณ, หน่วย,
ราคาต่อหน่วย, รวมเป็นเงิน, %; daily PDF คง per-record unit price
ไม่แทนด้วยราคาเฉลี่ยช่วงรายงานเพราะมีความหมายคนละระดับ

group ด้วย identity ที่พิสูจน์ได้ + unit ที่ canonicalize ได้เท่านั้น
legacy fallback normalized exact name + period metadata provenance;
ไม่ invent global ingredient ID หรือรวม kg/ถุง
unitPrice = historical row total / valid positive quantity;
หลายราคาติดหมายเหตุ weighted average; ไม่ใช้ average ของราคาล้วน
คง saved actual total แม้ display price ปัดเศษแล้วคูณได้ต่าง

Acceptance:

- PRICE-01: 771kg/30840 →40, 120.5kg/21690 →180;
  ตัวเลขจาก prompt เป็น fixture ไม่ใช่ production/default price ใหม่
- PRICE-02: 2kg×40+3kg×50 →5kg,total230,price46
- PRICE-03: zero/missing/mixed unit/negative/rounding ไม่มี NaN/Infinity;
  unknown เป็น null/สถานะอธิบาย ไม่แสดง0เสมือนรู้ราคา;
  total0ที่บันทึกจริงไม่ถูก `||` แทนด้วย qty*price
- PRICE-04: UI/Excel/PDF summary ใช้ rows/scope เดียวกัน;
  เงินย้อนหลังไม่ถูกแก้เพราะเพิ่มคอลัมน์; quantity เกินสองทศนิยมไม่ถูกตัด
- validation ของการกรอกใหม่ปฏิเสธ negative หากยังไม่รองรับ returns;
  legacy negative เก็บไว้และแสดง review/reconciliation ไม่ทิ้งข้อมูล

## 6. REQ-005: native Excel พร้อมพิมพ์

AS-IS: ปุ่มเดียว Stats.exportToCSV ส่ง BOM CSV มี meal4fields และ
ingredient6fields; ไม่ใช้ category/search; ไม่มี XLSX library
ไม่มี CSV export path อื่นที่พบใน source

TO-BE: เปลี่ยนปุ่มเดิมเป็น “ดาวน์โหลด Excel (.xlsx)” ใช้ browser writer
ExcelJS4.4.0 ที่ผ่าน feasibility และ canonical report snapshot
ไม่สร้าง backend/framework ใหม่; retain PDF/print สองเส้นทาง
workbook มี ingredient, meal, expense summary sheets ครบข้อมูลเดิม
gas ย้ายจาก ingredient summary ไป expense sheet พร้อม quantity/unit/
price/total ครบ ไม่เหลือเพียงยอดรวมจนข้อมูล CSV เดิมหาย

scope default ตาม D05 คือช่วงวันที่ที่เลือก ทุกหมวด/ทุกคำค้นเหมือน CSV
มีข้อความที่ปุ่ม/หัว workbook ชัดเจน; filtered UI เทียบกับ workbook
เมื่อใช้ scope เดียวกัน ไม่สรุปว่าแถวที่กรองตรงกับ export ทั้งชุด

Acceptance:

- XLSX-01: OOXML ZIP จริง, MIME ถูก, independent parser เปิดได้
- XLSX-02:8คอลัมน์/numeric types/Thai/styles/summary ถูก; ไม่มี protection
- XLSX-03: meals+ingredients+gas legacy fields ครบ; loading/empty/failure/
  long text/large range/repeated clicks จัดการได้; ไม่ส่งข้อมูลไป service อื่น
- XLSX-04: A4 landscape, width1/heightหลายหน้า, margins, print area,
  repeat header, freeze, autofilter ไม่ครอบ summary
- XLSX-05: Excel เปิดไม่มี repair warning, print preview หลายหน้า;
  real iPad/Safari download ผ่าน manual QA ก่อนรับรอง support
- XLSX-06: ช่องข้อความ =/+/-/@/control chars เป็น string,
  ไม่มี external link/formula injection; negative numeric คงชนิด number
- รายละเอียด contract/feasibility/alternative อยู่ใน
  [EXCEL_EXPORT_SPEC.md](EXCEL_EXPORT_SPEC.md)

## 7. REQ-006: รายงานและข้อมูลย้อนหลังตรงกัน

AS-IS: Stats อ่าน monthData ที่ผสมเดือนที่เคยโหลด;
ปี/custom range ไม่ได้ fetch ทุกเดือน; merge ไม่ remove remote-deleted row;
price propagation เปลี่ยน cached history; % รวม gas ก่อน filter;
footer จำนวนรายการวางใต้ quantity และแสดง100%คงที่แม้กรอง
chicken card จับ substring ไก่ จึงอาจรวมไข่ไก่/ซุปไก่ที่ไม่ใช่เนื้อไก่

TO-BE: snapshot reader ของรายงานรวบรวมเดือนที่อยู่ใน inclusive range
ด้วย existing getMonthData แบบ read-only และไม่เรียก loadCalendarView
หรือ price propagation; ระบุ completeness/offline ชัดเจน
ใช้ immutable report snapshot เดียวสร้าง budget/categories/cards/table/
XLSX/summary PDF; classify gas และ review rows ให้ยอดตรวจสอบได้
สรุปต่างระหว่าง saved meal totals กับ item totals ห้ามบังคับให้เท่าด้วยเดา

Acceptance:

- REP-01: UI/Excel/Stats PDF subtotal/grand total/% ตรง snapshot เดียวกัน;
  daily report reconcile ด้วยวันและมื้อเดียวกัน; no silent record loss
- REP-02: today/week/month/year/custom รวมขอบเขตต้น–ปลาย;
  Sunday week semantics เดิม; ข้ามเดือน/ปี/effective budget dates ถูก
  stale response จาก filter เดิมไม่ทับผล filter ใหม่
- REG-01: login/calendar/recipe/master/daily PDF/desktop/mobile ไม่ถดถอย
- MIG-01: adapter/dry-run/repeat run/rollback รักษาข้อมูลเดิม;
  pending local-only records ถูกแจ้งแยก ไม่กลายเป็น cloud-approved total

## 8. Business decision register

ขณะวางแผน ประเด็นด้านล่างมีสถานะ `BUSINESS_DECISION_REQUIRED`
ต่อมาผู้ใช้สั่ง “ลงมือเลย เอาตามแนะนำ” จึงใช้ค่าแนะนำ D01–D06 ใน implementation
รายการข้อมูลจริงที่ยังจัดหมวดไม่ได้ยังต้องแสดงว่าให้ตรวจสอบ ไม่เดาหรือแก้ข้อมูล

### D01: งบคือ daily rate หรือยอดจัดสรรก้อน

หลักฐาน E02/E08/E09 รองรับ daily rate เท่านั้น
เสนอ daily allocation+effective date, count เฉพาะ recorded days ใน Stats
และ0ได้; ไม่แก้ทุกปี/เดือนย้อนหลังเมื่อเปลี่ยนค่าใหม่
ต้องยืนยันก่อน T02 ทำ schema/UI semantics ส่วนอื่นเดินต่อได้

### D02: ความหมายความนิยมและสูตรเดิม

เสนอรักษา use_count เป็น “จำนวนครั้งบันทึกสูตร” ตาม backend เดิม
และแก้ label ที่ทำให้เข้าใจว่าเป็นจำนวนมื้อ; meal delete ไม่ลบสูตร
สูตรใหม่ auto-save หลัง meal commit; สูตรที่มีอยู่ยังถามก่อนแทนส่วนผสม
ถ้าต้อง ranking จากจำนวนมื้อจริง ต้องแยก derived meal usage metric
และยืนยันก่อนเพิ่ม backfill/count logic ไม่ decrement counter เดิมเอง

### D03: หมวด ambiguous items

rice/pork/known vegetable/gas mapping ชัด; ไข่ไก่เดิมอยู่ dry
เสนอคง rice_dry ชั่วคราวพร้อม review flag จนยืนยัน; processed foods,
custom fresh items และ unknown ต้องตรวจจาก master/snapshot จริง
ไม่บังคับ Admin เลือก technical IDs; ส่งรายการชื่อและหมวดที่เสนอให้ตรวจ
กั้นเฉพาะรายการกำกวม ไม่กั้นโค้ด adapter สำหรับข้อมูลชัดเจน

### D04: ประวัติราคาและการปรับราคากลาง

เสนอให้ report/read/open existing meal ใช้ saved price/total;
ราคา master ใหม่ใช้กับมื้อ/สูตรใหม่ และคง explicit selected-month
repricing workflow ได้หลัง preview+confirmation แยก
การเปลี่ยน monthly standard price เดิมตั้งใจ propagate แต่ไม่ cloud-save
จึงต้องยืนยันว่าจะเก็บ workflow ปรับย้อนหลังอย่างไร ก่อน T04 ส่วนนี้
ห้าม silent reprice หรือ restore ราคาย้อนหลังที่ไม่มี snapshot

### D05: export scope, gas และเปอร์เซ็นต์

เสนอ export ทั้งช่วง/ทุกหมวดเหมือน CSV ที่ตรวจพบ; ถ้าต้องตาม category/
search ให้เพิ่ม filtered worksheet โดยคง full-data sheets เพื่อไม่เสียข้อมูล
gas แสดง expense block/sheet แยกพร้อมครบ fields;
รักษาตัวหาร % เป็น all-item total รวม gas เพื่อคง semantics เดิม
และใส่คำอธิบาย “สัดส่วนของค่าใช้จ่ายทั้งหมดในช่วง”
ถ้าต้องตัด gas ออกจากตัวหารให้ยืนยันก่อน T05 ไม่เปลี่ยนแค่ label

### D06: ใครคือ Admin ในระบบ shared passcode

ไม่มี identity/role จริง เสนอใช้ผู้ถือ shared passcode เป็นผู้ดูแลตามของเดิม
และตรวจ passcode ที่ server เมื่อแก้งบ ไม่สร้าง client-only admin flag
หากต้องแยกผู้ดู/ผู้แก้จริงต้อง scope auth เพิ่ม แยกจากงาน6ข้อ
การไม่มี role ไม่ใช่เหตุให้อ้างว่า enforce admin-only ได้แล้ว

## 9. ความพร้อมและ dependencies

T01 การแก้ path failure และ auto-save ใหม่เริ่มได้เมื่อสั่ง IMPLEMENT
T03 adapter และ T06 exporter sandbox ทำต่อได้โดยใช้ fixtures
T02 ขึ้นกับ D01/D06; T04 ส่วน historical repricing ขึ้นกับ D04;
mapping ambiguity และ percent semantics ต้องปิด D03/D05 ก่อน UAT
release ต้องมี staging snapshot/device QA และอนุญาตแยก
ไม่ใช้ความไม่ชัดของบางข้อเป็นเหตุให้หยุดการทำแผนทั้งหมด

## 10. REQ-007: ราคากลางต่อหน่วยในรายงานสรุปวัตถุดิบสำหรับใบเสนอราคา

วันที่วิเคราะห์: 27 พฤศจิกายน 2026 (Incremental Update)

### Root Cause ที่ตรวจพบจาก Source Code จริง (F12)

1. `ReportData.buildReportSnapshot` ใน `js/reportData.js` (เดิมบรรทัด 183–186) คำนวณ `row.unitPrice = row.total / row.qty` ซึ่งเป็นราคาต่อหน่วยย้อนหลัง/ราคาเฉลี่ยถ่วงน้ำหนักจาก `MealRecords` โดยใช้ `masters` (`StandardPrices`) เฉพาะการหา fallback `unit` และ `category` ใน `ReportData.metadata` เท่านั้น ไม่ได้ดึง `item.price` (ราคากลาง) มาใช้
2. `ReportData.loadRange` ใน `js/reportData.js` (เดิมบรรทัด 231–232) โหลด `API.getStandardPrices(y, m)` แต่ไม่ได้ตรวจ fail-closed เมื่ออ่านราคากลางล้มเหลว และไม่ได้ส่งต่อกรณีที่เดือนนั้นยังไม่เคยบันทึกบนเซิร์ฟเวอร์ (`data: null`) อย่างเป็นระบบ
3. `StandardPricesModal.persist` ใน `js/standardPrices.js` ไม่ได้สั่งรีเฟรชรายงานที่เปิดอยู่หลังบันทึกราคากลางใหม่
4. `Stats.rowsHTML` (`js/stats.js`), `index.html` และ `ExcelExport.detailSheet` (`js/excelExport.js`) แสดงเฉพาะ `row.unitPrice` (ราคาเฉลี่ยอดีต) คู่กับ `row.total` (ยอดบันทึกจริง) ทำให้เมื่อ Admin ปรับราคากลาง เช่น หมูแดง 180 บาท รายงานและไฟล์ Excel ยังคงแสดงราคาซื้อเดิมหรือราคาเฉลี่ยถ่วงน้ำหนัก ไม่ตรงกับราคากลางที่ต้องการใช้จัดทำใบเสนอราคา

### TO-BE สำหรับ REQ-007

- **Single Source of Truth**: ใช้ระบบราคากลางเดิม (`StandardPrices` / `API.getStandardPrices(year, month)`) อ้างอิงด้วย `ingredient_id` (เมื่อมี) หรือชื่อที่ normalize แล้ว (`CategoryPolicy.normalize`) ร่วมกับหน่วยนับที่เข้ากันได้ (`ReportData.unit`) โดยไม่สร้างตารางฐานข้อมูลซ้ำและไม่ hardcode ราคา
- **แยกความหมายข้อมูลชัดเจน (Data Integrity)**:
  - `referenceUnitPrice` — ราคากลางต่อหน่วยจากระบบ (คอลัมน์ **ราคากลางต่อหน่วย (บาท)**)
  - `referenceTotal` — `ปริมาณรวม × ราคากลางต่อหน่วย` (คอลัมน์ **รวมตามราคากลาง (บาท)**)
  - `recordedTotal` (`total`) — ยอดค่าใช้จ่ายที่บันทึกจริงจาก `MealRecords` ไม่ถูกแก้ไขเมื่อเปลี่ยนราคากลาง (คอลัมน์ **รวมบันทึกจริง (บาท)**)
  - `historicalUnitPrice` (`unitPrice`) — ราคาต่อหน่วยที่บันทึกในอดีต เก็บไว้เพื่อการตรวจสอบและอธิบายเมื่อต่างจากราคากลาง
- **Missing Reference Price & Unit Mismatch**:
  - หากวัตถุดิบไม่มีราคากลาง แสดง `ยังไม่กำหนดราคากลาง` ห้ามแทนด้วย `0` หรือราคาเฉลี่ย หรือราคาของวัตถุดิบอื่น
  - หากหน่วยนับไม่ตรงกับราคากลาง แสดง `หน่วยไม่ตรงราคากลาง` พร้อมระบุหน่วยในราคากลาง และไม่คูณข้ามหน่วย
  - แจ้งเตือน Admin บนรายงานและใน Excel หากยอดรวมตามราคากลางยังไม่สมบูรณ์เนื่องจากมีรายการที่ขาดราคากลางหรือหน่วยไม่ตรง
- **Synchronization**: `ReportData.loadRange` อ่านราคากลางสดจาก `API.getStandardPrices` ทุกครั้ง (ไม่อ่านราคาเก่าจาก `localStorage`) และ fail-closed เมื่ออ่านราคากลางไม่สำเร็จ; รองรับราคากลางรายเดือนเดิมโดยใช้เดือนล่าสุดที่บันทึกในช่วงรายงานและระบุหมายเหตุหากมีการเปลี่ยนราคากลางข้ามเดือน
- **Shared Logic**: Web UI, PDF (A4 landscape) และ Excel (`.xlsx`) ใช้ `ReportData.buildReportSnapshot`, `ReportData.referencePriceText`, `ReportData.rowNotes` และ `ReportData.summarizeRows` ชุดเดียวกัน

### Acceptance (TC-001 – TC-013)

- **TC-001**: ราคากลางหมูแดง 180 บาท หน้ารายงานแสดง 180.00 บาท
- **TC-002**: เมื่อเปลี่ยนราคากลางเป็น 190 บาท รายงานที่ใช้ราคากลางชุดใหม่แสดง 190.00 บาท
- **TC-003**: ราคารวมตามราคากลางสำหรับใบเสนอราคาคำนวณ `ปริมาณรวม × ราคากลางต่อหน่วย` ถูกต้อง (เช่น หมูแดง 120.5×180=21,690, หมูบด 100×180=18,000, ไก่สับ 107×95=10,165, ข้าวสาร 771×40=30,840)
- **TC-004**: ราคากลางต่างจากราคาที่เคยซื้อจริง ระบบไม่แก้ไขยอดค่าใช้จ่ายในอดีต (บันทึกจริงคงเดิมทั้งใน MealRecords, Budget tab, คอลัมน์รวมบันทึกจริง และ Sheet รายการมื้ออาหาร/สรุปค่าใช้จ่าย)
- **TC-005**: วัตถุดิบที่มีหลายราคาในอดีตไม่ถูกนำมาหาค่าเฉลี่ยแทนราคากลาง
- **TC-006**: ราคากลางและยอดตามราคากลางใน Web UI, Excel และ PDF ตรงกันในบริบทเดียวกัน
- **TC-007**: หลัง Refresh ระบบดึงราคากลางล่าสุดจาก API ไม่แสดงราคาเก่าจาก Cache
- **TC-008**: วัตถุดิบที่ไม่มีราคากลางแสดง `ยังไม่กำหนดราคากลาง` ไม่แทนด้วย 0 และแจ้งเตือนว่ายอดเสนอราคายังไม่สมบูรณ์
- **TC-009**: หน่วยนับต่างกันไม่ถูกคำนวณผิดหน่วย และแสดงสถานะหน่วยไม่ตรงราคากลางชัดเจน
- **TC-010**: การค้นหา การกรองหมวดหมู่ และการเลือกช่วงวันที่ทำงานได้ตามปกติ
- **TC-011**: Excel Export (`.xlsx`) คงรูปแบบเดิม มี Numeric Cells จริงสำหรับคำนวณต่อ เปิดตรวจผ่าน independent parser และดาวน์โหลดได้จริงในเบราว์เซอร์
- **TC-012**: PDF (A4 แนวนอน) พิมพ์ครบ 9 คอลัมน์ ไม่ล้นขอบกระดาษ และหัวตารางซ้ำทุกหน้า
- **TC-013**: ระบบงบประมาณ เมนูยอดฮิต หมวดหมู่วัตถุดิบ ค่าแก๊ส และฟีเจอร์เดิมทั้ง REQ-001–006 ไม่เกิด Regression
