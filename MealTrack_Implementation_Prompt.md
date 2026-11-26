# MealTrack — Deep Repository Audit, Requirement Analysis & Implementation Plan

> **เอกสารคำสั่งสำหรับ Coding Agent (ฉบับรวม Requirement ล่าสุด)**  
> Repository: <https://github.com/coolnut-academy/MealTrack-HongsonDromitory>  
> Language: รายงานและเอกสารภาษาไทย ใช้ Technical Terms ภาษาอังกฤษได้  
> Default mode: **PLAN ONLY — ยังไม่แก้ Application Source Code**

## 1. Role, mission and execution contract

คุณคือ Senior Full-Stack Engineer, Software Architect, Business Analyst และ QA
Engineer รับผิดชอบปรับปรุง MealTrack
ซึ่งเป็นระบบที่มีอยู่และมีข้อมูลผู้ใช้งานจริง ให้ศึกษา Codebase
อย่างละเอียดก่อนออกแบบแนวทางแก้ไขทั้ง 6 Requirement ในเอกสารนี้ แล้วสร้าง
Implementation Plan ที่ AI
ตัวถัดไปสามารถนำไปลงมือทำได้จริงโดยไม่ต้องกลับมาวิเคราะห์ทั้งหมดใหม่

งานนี้เป็น Incremental Development ไม่ใช่การสร้างระบบใหม่ ให้ Reuse
Architecture, Functions, Data Models, API, UI Components, Design System และ
Workflow เดิมมากที่สุด

### Execution modes

- ค่าเริ่มต้น `PLAN_ONLY` : อ่านและตรวจสอบ Codebase,
  ทำการทดสอบแบบปลอดภัยที่ไม่แตะข้อมูลจริง, สร้าง/ปรับปรุงเอกสาร Markdown
  เท่านั้น ห้ามแก้ Application Source Code, Schema จริง, Dependencies,
  Production Data หรือ Deploy
- เมื่อผู้ใช้สั่งอย่างชัดเจนว่า `IMPLEMENT` หรืออนุมัติให้เริ่มพัฒนา:
  อ่านเอกสารแผนล่าสุด ตรวจสอบว่า Codebase ยังตรงกับหลักฐาน แล้วดำเนินงานทีละ
  Phase พร้อมทดสอบและอัปเดต `progress.md` หากมี Business Decision
  ที่ยังไม่ยืนยัน ให้หยุดเฉพาะ Task
  ที่ขึ้นกับประเด็นนั้นและทำงานส่วนที่ไม่ติดขัดต่อได้
- การอนุมัติ Implementation ไม่ถือเป็นการอนุมัติ Migration ข้อมูลจริง, Push,
  Publish หรือ Deploy; การดำเนินการเหล่านี้ต้องได้รับอนุญาตแยกต่างหาก
- ไม่ต้องรอถามคำถามทั่วไปก่อนเริ่ม Discovery;
  หากข้อมูลไม่ครบให้บันทึกข้อจำกัดและดำเนินงานส่วนที่ตรวจสอบได้ต่อ
- ห้ามรายงานว่าแก้ไขแล้วหรือ Test Passed หากยังไม่ได้ทำจริง

## 2. Requirement source and scope

Requirement มาจากข้อเสนอแนะของ Admin ในวิดีโอ 4 คลิป
และข้อความพร้อมภาพหน้ารายงานเพิ่มเติม โดยข้อสรุปล่าสุดสำหรับยืนยันกับ Admin มี 6
ข้อดังนี้ (ใช้ฉบับนี้เป็นหลักเมื่อขัดกับแผนเก่า):

- **ID: REQ-001**
  - Requirement: ให้ Admin แก้ไขงบประมาณที่ได้รับจัดสรรได้เอง
  - Source: คลิป 1
  - Classification: Enhancement / Usability

- **ID: REQ-002**
  - Requirement: แก้เมนูยอดฮิตไม่อัปเดตจากการบันทึกรายการอาหาร
  - Source: คลิป 2
  - Classification: Bug Fix / Data Consistency

- **ID: REQ-003**
  - Requirement: ปรับหมวดวัตถุดิบเป็น 3 หมวด และแยกแก๊สเป็นค่าใช้จ่ายต่างหาก
  - Source: คลิป 3–4 และข้อสรุปสำหรับ Admin
  - Classification: Business Logic / Data Compatibility

- **ID: REQ-004**
  - Requirement: เพิ่มราคาต่อหน่วยระหว่างหน่วยนับกับราคารวม ทั้งหน้ารายงานและ
    Excel
  - Source: ภาพหน้ารายงานที่ Admin เขียนกำกับสีแดงและข้อความเพิ่มเติม
  - Classification: Reporting Enhancement

- **ID: REQ-005**
  - Requirement: เปลี่ยน Export CSV ของรายงานเป็น Excel .xlsx
    จริงที่จัดรูปแบบพร้อมพิมพ์
  - Source: ข้อกำหนดเพิ่มเติมล่าสุด
  - Classification: Export Enhancement

- **ID: REQ-006**
  - Requirement: ปรับรายงานและสรุปค่าใช้จ่ายให้ตรงหมวดใหม่ พร้อมรักษาข้อมูลเดิม
  - Source: ข้อสรุปสำหรับ Admin
  - Classification: Reporting / Regression

หมายเหตุ:
การแยกแก๊สแต่ยังรวมในยอดค่าใช้จ่ายทั้งหมดเป็นแนวทางล่าสุดที่ผู้ใช้ต้องการนำไปยืนยันกับ
Admin ไม่ใช่คำพูดโดยตรงในวิดีโอ; ไม่พบหลักฐานว่าต้องลบแก๊สออกจากระบบ
จึงห้ามลบข้อมูลหรือตัดต้นทุนแก๊สโดยพลการ หากต้องกำหนดรายละเอียดเพิ่มเติม เช่น
แก๊สแสดงบนรายงานใด ให้บันทึกเป็น Open Decision พร้อมข้อเสนอที่รักษายอดรวมเดิม

## 3. Phase A — Deep repository discovery (mandatory)

### A1. Establish baseline and inspect repository

1. ตรวจสอบ repository root, current branch, commit SHA, `git status`
   และไฟล์ที่มีการแก้ไขอยู่ก่อนแล้ว ห้ามทับงานของผู้ใช้ ห้าม reset หรือ clean
   แบบทำลายข้อมูล
2. สำรวจโครงสร้างไฟล์แบบ recursive รวมเอกสาร, HTML, CSS, JS, backend scripts,
   configuration, assets, data files, tests, scripts และ deployment settings
   ที่เข้าถึงได้
3. อ่าน README และคู่มือเพื่อเข้าใจเจตนาของระบบ
   แต่ยืนยันรายละเอียดจากโค้ดจริงเสมอ
4. ตรวจสอบไฟล์ที่อาจอยู่ใน `css/` , `js/` , `gas/` , `index.html` และเอกสารต่าง
   ๆ หากมีอยู่จริง
   อย่าถือว่าชื่อไฟล์/โครงสร้างที่กล่าวถึงเป็นข้อเท็จจริงจนกว่าจะตรวจสอบ
5. ค้นหา keyword และ trace call sites ของงบประมาณ, เมนูยอดฮิต, คลังเมนู,
   ปฏิทินอาหาร, วัตถุดิบ, category, aggregation, CSV, Excel, PDF, export, print
   และ storage; ค้นทั้งภาษาไทยและ identifier ภาษาอังกฤษตามที่พบจริง
6. ถ้ามี runtime/test environment ให้ทำ baseline test แบบ read-only หรือใช้
   mock/sandbox เท่านั้น ไม่ส่งข้อมูลทดสอบไปยังระบบจริง ไม่เปิดเผย credentials,
   token, spreadsheet IDs ที่อ่อนไหว หรือข้อมูลผู้ใช้ในเอกสาร
7. ระบุส่วนที่ไม่สามารถเข้าถึงได้ เช่น Apps Script deployment จริง, Google
   Sheets จริง, secrets, external endpoints หรือ production data
   โดยไม่คาดเดาเนื้อหาแทน

### A2. Verify actual technology stack

ระบุ Frontend, Backend, Data Storage, Authentication/Authorization, API, state
management, cache, data synchronization, dependencies/CDN, hosting/deployment,
testing tools, Excel/PDF/CSV libraries และ browser support จากหลักฐานใน
repository เท่านั้น

ตรวจสอบว่าระบบใช้ Google Apps Script, Google Sheets, GitHub Pages หรือ
JavaScript แบบใดจริงหรือไม่ หากใช้ให้ตรวจสอบ deployment/versioning, RPC/HTTP
contract, CORS, permissions, quotas และความสอดคล้องของ frontend กับ backend
เท่าที่หลักฐานรองรับ ห้ามกำหนด framework ใหม่ล่วงหน้า

### A3. Map architecture, data and existing features

สร้าง file/function inventory พร้อม file path, symbol/function, line range ณ
commit ที่ตรวจสอบ, responsibility, inputs/outputs, dependencies และ REQ
ที่เกี่ยวข้อง

ทำ Mermaid diagrams สำหรับ architecture และ data flow อย่างน้อย 3 เส้นทาง:
บันทึกอาหาร → persistent data → เมนูยอดฮิต; งบประมาณ → dashboard/report;
วัตถุดิบ/ราคา/หมวด → aggregation → UI/CSV/PDF/Excel

ระบุ Source of Truth, derived data, cache, historical snapshots, ID/keys, date
range/time zone, units, money precision, write/read paths และจุดที่มี business
logic ซ้ำกัน

สำรวจทุกหน้าที่เกี่ยวข้อง รวม Dashboard, Calendar, Menu/Recipe, Ingredient
Master, Budget Settings, Reports, Filters, Search, Export/Print และสิทธิ์ Admin
โดยระบุ `พบ / ไม่พบ / ยังยืนยันไม่ได้` พร้อมหลักฐาน

## 4. Phase B — Requirements, expected behavior & acceptance criteria

### REQ-001 — Budget allocation management

**ปัญหา:** Admin เห็นตัวเลขงบประมาณที่ได้รับจัดสรรบนหน้าสรุป
แต่ไม่ทราบว่าจะแก้ตรงไหน

**เป้าหมาย:** Admin สามารถแก้ไขงบประมาณได้เองอย่างชัดเจน โดย dashboard
และรายงานที่เกี่ยวข้องสะท้อนค่าที่ถูกต้อง

**Audit:** หาแหล่งที่มาของงบประมาณ (hardcoded/config/stored/calculated),
formula, write/read functions, scope ของงบ
(เดือน/ปี/ช่วงเวลา/จำนวนผู้รับประทาน), settings UI, role permissions, historical
effect และทุก consumer ของข้อมูล

**Plan:** หากมีหน้าตั้งค่าให้ Reuse และปรับการเข้าถึง หากมี backend แต่ไม่มี UI
ให้เพิ่ม UI ที่ใช้ logic เดิม หากไม่มีจึงเสนอส่วนขยายที่เล็กที่สุด ต้องกำหนด
validation (รวม 0, ค่าว่าง, ค่าติดลบ, ค่าที่ไม่ใช่ตัวเลข), persistence,
confirmation/feedback และ authorization ตามระบบจริง
ห้ามสร้างกติกางบรายเดือน/รายปีเองโดยไม่มีหลักฐาน
ป้องกันการเปลี่ยนงบใหม่ไปเขียนทับข้อมูลย้อนหลังโดยไม่ตั้งใจ

**Acceptance:** Admin หาและแก้ไขงบได้; บันทึกแล้ว refresh/reopen ยังถูกต้อง;
dashboard/report แสดงตรงกันตาม scope; invalid input ถูกจัดการ;
ผู้ไม่มีสิทธิ์แก้ไม่ได้หากระบบรองรับการแยกสิทธิ์; รายงานย้อนหลังไม่เสียหาย; save
failure ไม่แสดง success เท็จ

### REQ-002 — Menu data synchronization / popular menus

**ปัญหา:** ตัวอย่างจริง Admin บันทึกผัดกะหล่ำในมื้อเช้าวันจันทร์แล้ว
แต่ค้นหาในเมนูยอดฮิตไม่พบ

**เป้าหมาย:** เมื่อบันทึกอาหาร
ระบบอัปเดตข้อมูลเมนูยอดฮิตและค้นหา/นำกลับมาใช้ได้โดยไม่ต้องกรอกใหม่

**Audit:** Trace create/edit/delete meal → persistence → reload → recipe/menu
source → aggregation → search/render. ตรวจสอบว่า “เมนูยอดฮิต”
ในระบบหมายถึงรายการแนะนำ, เมนูเคยใช้ หรือ ranking
และรักษาหลักเกณฑ์เดิมเท่าที่สอดคล้องกับ Requirement ใหม่
โดยเฉพาะกรณีเมนูบันทึกแล้วแต่ไม่อยู่ใน top N
ให้ตรวจสอบว่าค้นหาในรายการที่เคยใช้ได้ครบ ไม่ใช่จำกัดผลค้นหาเฉพาะ ranking
ที่แสดง

ตรวจสอบ ID/name matching, duplicate records, whitespace/Unicode, stale cache,
invalidation, filter date range, event handling, async/race condition, API
response, data model compatibility และ derived data; ทั้งหมดเป็น hypothesis
จนกว่าจะมีหลักฐานยืนยัน

**Plan:** แก้ root cause, Reuse source of truth, deduplicate
ด้วยหลักเกณฑ์ที่เข้ากับระบบเดิม, refresh state หลัง save สำเร็จ, รองรับ
edit/delete ตาม semantics เดิม, รักษาความสัมพันธ์กับสูตร/วัตถุดิบ/ต้นทุน;
หากต้อง rebuild index หรือ backfill ข้อมูลเก่า ให้ทำแผน dry-run และ idempotency
แยก ห้ามสร้างสูตรอาหารทดแทนหรือเดาข้อมูลส่วนที่ไม่เคยบันทึก

**Acceptance:** บันทึกผัดกะหล่ำในมื้อเช้าวันจันทร์แล้วค้นพบและนำกลับมาใช้ได้;
เพิ่ม/แก้/ลบแล้วสถิติและค้นหาถูกต้อง; บันทึกซ้ำไม่เกิด master duplicate
โดยไม่จำเป็น; reload แล้วข้อมูลยังถูกต้อง; เมนูเก่ายังใช้ได้; save failure
ไม่สร้าง phantom record; calendar และ recipe workflow เดิมไม่พัง

### REQ-003 — Restructure ingredient categories

**เป้าหมาย:** หมวดวัตถุดิบหลักเหลือ 3 หมวด

1. เนื้อสัตว์
2. ข้าวสาร เครื่องปรุง และอาหารแห้ง
3. ผักและผลไม้

แก๊สหุงต้มเป็นค่าใช้จ่ายแยก ไม่ใช่หมวดวัตถุดิบหลัก
แต่ยังรวมในยอดค่าใช้จ่ายทั้งหมดตามเดิม ป้าย “ทั้งหมด” เป็นตัวกรอง
ไม่ใช่หมวดวัตถุดิบ

**Audit:** ตรวจสอบ category IDs/constants/labels, ingredient master, records,
recipe, report buckets, search/filter, input/import/export, dashboard,
backend/sheets หากมี และการใช้หมวดในสูตรคำนวณ ยืนยันว่าหมวดที่ UI
แสดงกับหมวดที่เก็บจริงเหมือนกันหรือไม่ (ภาพรายงานเดิมแสดง filter ข้าวสาร &
เนื้อสัตว์ แต่แถวข้าวสารมี label อาหารแห้ง/เครื่องปรุง จึงห้ามสมมติว่า UI label
คือ stored category)

**Mapping target (ต้องยืนยันจากข้อมูลจริง):**

| Semantic type | Target |
| --- | --- |
| เนื้อสัตว์ | เนื้อสัตว์ |
| ข้าวสาร | ข้าวสาร เครื่องปรุง และอาหารแห้ง |
| เครื่องปรุง/อาหารแห้ง | ข้าวสาร เครื่องปรุง และอาหารแห้ง |
| ผัก/ผลไม้ | ผักและผลไม้ |
| แก๊สหุงต้ม | ค่าใช้จ่ายแยก; ยังคงรวมในยอดค่าใช้จ่ายรวม |

ห้ามเปลี่ยนชื่อ bucket รวมข้าวสารกับเนื้อสัตว์ทั้งก้อนโดยไม่แยกรายการ ตรวจสอบ
classification ของไข่ไก่และรายการกำกวมอื่นตาม master data/กติกาจริง
ไม่เดาหมวดเอง หากจำเป็นให้สร้าง ambiguous-record review list พร้อมข้อเสนอ

**Plan:** ใช้ stable IDs/compatibility mapping เดิมเท่าที่ทำได้ พิจารณา mapping
ที่ระดับรายงานแทน physical migration หากเพียงพอ; ถ้าต้อง migration ให้มี backup,
dry-run, record mapping, idempotency, rollback และ verification ไม่เปลี่ยน
historical prices/quantities และไม่ทำลายความสัมพันธ์เดิม

**Acceptance:** UI/filters/report ใช้ 3 หมวดหลักตรงกัน;
ข้าวสารไม่รวมกับเนื้อสัตว์; แก๊สไม่หายและไม่นับซ้ำ; ข้อมูลเก่าอ่านได้; ไม่มี
orphan record; ยอดรวมค่าใช้จ่ายชุดเดียวกันก่อน/หลังเท่ากันตาม precision ของระบบ;
รายการกำกวมถูกจัดการอย่างตรวจสอบได้

### REQ-004 — Unit price column in reports and Excel

**ปัญหา:** Admin ต้องการเห็นราคาต่อหน่วยเพื่อนำรายงานไปจัดทำใบเสนอราคา
โดยวาดตำแหน่งคอลัมน์ใหม่ระหว่าง “หน่วยนับ” กับ “รวมเป็นเงิน (บาท)”
บนภาพหน้าสรุปปริมาณวัตถุดิบและเครื่องปรุง

**Target table (รักษาคอลัมน์เดิมและเพิ่มช่องใหม่ตามตำแหน่ง):**

คอลัมน์ตารางเรียงตามนี้:

1. `#`
2. ชื่อวัตถุดิบ / เครื่องปรุง
3. หมวดหมู่
4. ปริมาณรวมที่ใช้
5. หน่วยนับ
6. ราคาต่อหน่วย (บาท)
7. รวมเป็นเงิน (บาท)
8. % ของงบวัตถุดิบ

ในตัวอย่างย่อ หมวด 1 = เนื้อสัตว์,
หมวด 2 = ข้าวสาร เครื่องปรุง และอาหารแห้ง,
และ “รอยืนยัน” = ตามผลตรวจสอบ mapping

| # | รายการ | หมวด | ปริมาณ | หน่วย | ราคา/หน่วย | รวม | % |
| --- | --- | --- | ---: | --- | ---: | ---: | --- |
| 1 | ข้าวสาร | หมวด 2 | 771 | กิโลกรัม | 40.00 | 30,840.00 | ตามข้อมูลจริง |
| 2 | หมูแดง | หมวด 1 | 120.5 | กิโลกรัม | 180.00 | 21,690.00 | ตามข้อมูลจริง |
| 3 | หมูบด | หมวด 1 | 100 | กิโลกรัม | 180.00 | 18,000.00 | ตามข้อมูลจริง |
| 4 | ไก่สับ | หมวด 1 | 107 | กิโลกรัม | 95.00 | 10,165.00 | ตามข้อมูลจริง |
| 5 | ไข่ไก่ | รอยืนยัน | 63 | แผง | 140.00 | 8,820.00 | ตามข้อมูลจริง |

ตัวเลขตัวอย่างมาจากการคำนวณยอดเงิน/ปริมาณที่แสดงในภาพ Admin เดือน พ.ย. 2569
ไม่ใช่ราคากลางปัจจุบันและห้าม hardcode ในระบบ

**Audit:** ตรวจสอบ source ของราคาจริงและราคากลาง, historical snapshots, cost
formula, aggregation keys, unit conversion, rounding, filter/date scope,
tax/discount หากมี และการแยกค่าแก๊ส
ตรวจสอบว่ารายงานเดิมรวมหลายราคาในช่วงเดียวกันได้หรือไม่

**Recommended calculation contract (ต้องยืนยันกับ logic เดิม):**

- ถ้าปริมาณและราคาต่อหน่วยในข้อมูลจริงเป็นราคาเดียวกัน ให้แสดงราคาต่อหน่วยนั้น
- ถ้าราคาแตกต่างกันในช่วงรายงาน ให้ใช้ราคาเฉลี่ยถ่วงน้ำหนักตามปริมาณ =
  ยอดรวมเป็นเงินของรายการ / ปริมาณรวมของรายการ
  โดยอิงข้อมูลจริงในช่วงเดียวกันและหน่วยเดียวกัน พร้อมระบุในรายงาน/Excel
  ว่าเป็นราคาเฉลี่ยเมื่อมีหลายราคา
- ห้ามใช้ค่าเฉลี่ยเลขคณิตของราคาซื้อแต่ละครั้งโดยไม่ถ่วงปริมาณ
  ห้ามใช้ราคาปัจจุบันไปแทนต้นทุนย้อนหลังโดยไม่มีหลักฐาน
- หากปริมาณรวมเป็นศูนย์, ข้อมูลราคาหาย, หน่วยไม่ตรงกัน, มี return/negative
  quantities หรือไม่มี conversion ที่เชื่อถือได้ ให้จัดการตาม business logic
  ที่ตรวจสอบได้; ห้ามหารด้วยศูนย์หรือสร้างราคาเดา
  ให้แสดงสถานะไม่สามารถคำนวณได้ตามความเหมาะสม
- รวมรายการด้วย stable identity และหน่วยเดียวกัน; ถ้าหน่วยต่างกันและไม่มี
  mapping ที่ถูกต้อง ให้แยกแถว ไม่รวมกิโลกรัมกับแผง/ขวดโดยตรง
- เก็บความแม่นยำของการคำนวณไว้เต็มตามระบบ แสดงราคาและยอดเงินเป็นทศนิยม 2
  ตำแหน่งเป็นค่าเริ่มต้น (ปริมาณคงทศนิยมที่จำเป็น);
  กรณีราคาเฉลี่ยที่ปัดเศษแล้วคูณไม่ตรงยอดรวม
  ให้คงยอดรวมจริงและอธิบายความคลาดเคลื่อนจากการปัดเศษ
  ไม่แก้ต้นทุนย้อนหลังเพื่อให้ตารางดูตรง
- ราคาที่ใช้สำหรับรายงานต้นทุนย้อนหลังไม่ใช่การรับรองว่าเป็นราคาที่ผู้ขายจะเสนอจริง
  หาก Admin ต้องการใช้ราคากลาง ณ วันจัดซื้อแทน ต้องแยกเป็น Business Decision
  ไม่สลับความหมายเอง

**Plan:** ใช้ canonical report row model ร่วมกันระหว่าง UI และ Excel และ PDF
ที่ได้รับผลกระทบ (ถ้า PDF มีตารางเดียวกันให้ปรับ layout ให้รองรับคอลัมน์ใหม่)
ไม่คำนวณสูตรแยกจนเกิดตัวเลขต่างกัน

**Acceptance:** คอลัมน์อยู่ตำแหน่งตามภาพ; ค่า UI และ Excel ตรงกัน; ตัวอย่าง 771
× 40 = 30,840 และ 120.5 × 180 = 21,690; หลายราคาคำนวณตามกติกาที่ตกลง;
zero/missing/mixed units ไม่เกิด NaN/Infinity; แสดงตัวเลขและหน่วยถูกต้อง;
filter/date range มีผลต่อข้อมูลอย่างสอดคล้อง;
ยอดรวมเดิมไม่เปลี่ยนเพราะเพิ่มคอลัมน์

### REQ-005 — Replace CSV export with styled native Excel (.xlsx)

**เป้าหมาย:** เปลี่ยนปุ่มดาวน์โหลดรายงาน CSV เดิมเป็น “ดาวน์โหลด Excel (.xlsx)”
ให้ได้ไฟล์ Excel จริง สวยงาม แก้ไขได้ และพร้อมพิมพ์สำหรับนำไปจัดทำใบเสนอราคา
ไม่ต้องเสียเวลาจัดตารางเอง

**Audit:** หา CSV export entry points, data source, scope, filters, filename,
encoding, download mechanism, existing spreadsheet libraries, PDF/print action,
constraints ของ hosting/browser (โดยเฉพาะ iPad/Safari จากภาพ Admin) และ
dependency/license/security policy ของ repository

**Technical decision:** เลือกแนวทางสร้าง OOXML workbook ที่รองรับ cell styles,
numeric types, merge, page setup, print titles และ freeze panes จริง
ตรวจสอบความสามารถของ library/version ที่ใช้อยู่ก่อน อย่าสมมติว่า library ที่
export .xlsx ได้จะรองรับ styling/print settings ครบ หากไม่มี
ให้เสนอทางเลือกที่เข้ากับ stack และมี dependency footprint ต่ำ เช่น library ฝั่ง
browser ที่รองรับคุณสมบัติดังกล่าว โดยยืนยันจากเอกสาร/version และทำ feasibility
check ใน sandbox; ไม่เพิ่ม backend/framework ใหม่เพียงเพื่อ export หากไม่จำเป็น

ห้ามเปลี่ยนชื่อไฟล์ CSV/HTML เป็น .xlsx, ห้ามส่ง HTML table ที่เปิดแล้ว Excel
แจ้งเตือน format mismatch, ห้ามส่งไฟล์ภาพหรือ PDF แทน workbook,
ห้ามส่งข้อมูลไปบริการภายนอกที่ไม่จำเป็น, ห้ามใช้ formula
ที่เกิดจากข้อความผู้ใช้โดยไม่ตั้งใจ

**Workbook presentation contract:**

- ไฟล์ `.xlsx` เป็น OOXML จริง ใช้ MIME type
  `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` ในกรณีที่
  stack รองรับ
- ชื่อไฟล์สื่อความหมายและช่วงรายงาน เช่น `MealTrack_Ingredients_2026-11.xlsx`
  (ใช้ date naming ตามระบบจริงและรองรับช่วงกำหนดเอง)
- ชื่อ worksheet อ่านง่าย เช่น `สรุปวัตถุดิบ` และ sheet
  อื่นเท่าที่จำเป็นเพื่อรักษาข้อมูลที่ CSV เดิมเคยส่งออกทั้งหมด; หาก CSV
  รวมข้อมูลอาหารและวัตถุดิบหลายชุด ให้ตรวจสอบแล้วแยกเป็น sheet
  ที่เหมาะสมโดยไม่สูญเสียข้อมูล
- หัวรายงานภาษาไทยชัดเจน มีช่วงวันที่ที่เลือกจริง
  และชื่อระบบ/หน่วยงานตามข้อมูลที่มี ไม่เดาชื่อผู้ขาย/เลขเอกสาร
- สไตล์สุภาพ สะอาด ใช้งานราชการได้: ขาว-เขียวเข้มตาม UI เดิม, หัวตารางชัดเจน,
  ตัวอักษรไทยอ่านง่าย, เส้นขอบบาง, ช่องตัวเลขชิดขวา, หน่วยนับชัดเจน, ชื่อรายการ
  wrap ได้, ความกว้างคอลัมน์และความสูงแถวเหมาะสม
- มีคอลัมน์ราคาต่อหน่วยใหม่ในตำแหน่งตาม REQ-004; ข้อมูลปริมาณ ราคา ยอดเงิน
  และเปอร์เซ็นต์เป็น numeric cells พร้อม number formats (ไม่ใช่ formatted
  strings), ภาษาไทยไม่เพี้ยน, ไม่ตัดเลขทศนิยมของปริมาณที่มีความหมาย
- ยอดรวมค่าใช้จ่ายและ/หรือ subtotal ตามหมวดตามขอบเขตรายงานเดิม
  เน้นแถวสรุปให้เห็นชัดเจน โดยแยกแก๊สตาม REQ-003 และไม่รวมซ้ำ
- หากใช้สูตร Excel ให้ใช้เฉพาะสูตรที่ระบบสร้างเองและตรวจสอบ range ถูกต้อง;
  ไม่ให้สูตรคำนวณทับยอด historical ที่ปัดเศษต่างกัน; หากใช้ static values
  ให้เป็นตัวเลขจริงและอธิบายเหตุผล ทั้งสองกรณีต้องเปิดใน Excel
  แล้วเห็นค่าถูกต้อง
- Freeze header rows และ AutoFilter บนตารางข้อมูลหาก library
  รองรับโดยไม่ทำให้แถวรวมถูกรวมเป็นข้อมูล filter; ไม่ merge cells ภายใน data
  rows
- ตั้ง A4, orientation ที่อ่านได้ (เสนอ landscape สำหรับตาราง 8 คอลัมน์), margin
  เหมาะสม, fit-to-width 1 page และสูงได้หลายหน้า, repeat table header
  เมื่อพิมพ์หลายหน้า, print area ครอบคลุมรายงาน;
  ไม่บีบทั้งรายงานให้เหลือหน้าเดียวจนอ่านไม่ออก
- ไฟล์ต้องแก้ไขใน Excel ได้ ไม่บังคับ protection; ห้ามเพิ่ม mock price, mock
  vendor หรือทำเป็นใบเสนอราคาที่อ้างว่าออกโดยผู้ขายจริง

**Export behavior:**

- ปุ่ม CSV เดิมในรายงานที่อยู่ใน scope เปลี่ยนเป็น Excel
  ไม่สร้างปุ่มซ้ำโดยไม่จำเป็น; คง internal CSV helpers/exports
  อื่นที่ยังใช้งานหรือ API contract เดิมถ้าไม่เกี่ยวข้อง
- ใช้ช่วงวันที่และ filter/category/search ตาม semantics ของการ export เดิม;
  ตรวจสอบและบันทึกชัดเจนว่า export ทั้งชุดหรือเฉพาะรายการที่กรอง หาก UI
  เดิมไม่ชัด ให้เสนอ default ตามข้อมูลที่ผู้ใช้กำลังดูและระบุในหัวรายงาน
- คง PDF/print feature เดิมไว้ ปรับเฉพาะสิ่งที่ได้รับผลกระทบ ไม่เปลี่ยน PDF เป็น
  Excel หรือยกเลิก PDF
- รองรับ loading, empty data และ export failure; ไม่ดาวน์โหลดไฟล์เสียหรือแสดง
  success เท็จ; ป้องกัน repeated clicks ระหว่างกำลังสร้างไฟล์ตามความเหมาะสม
- ข้อความผู้ใช้ที่ขึ้นต้น `=` , `+` , `-` , `@` หรืออักขระควบคุม
  ต้องถูกส่งออกเป็นข้อความอย่างปลอดภัยเมื่อเป็นช่องข้อความ
  ไม่ให้กลายเป็นสูตรหรือ external link โดยไม่ตั้งใจ (แยกจาก numeric cells
  ที่ติดลบจริง)

**Acceptance:** คลิกแล้วได้ .xlsx จริง; เปิด Microsoft Excel โดยไม่มี
repair/format warning; ภาษาไทยถูกต้อง; คอลัมน์และ styles ตรง contract;
ปริมาณ/ราคา/เงิน/เปอร์เซ็นต์เป็นตัวเลขที่คำนวณต่อได้; ยอดรวมและข้อมูลตรงกับ UI
ตาม export scope; ตั้ง print area/header/margins/orientation ถูกต้อง;
รองรับหลายหน้าและข้อมูลยาว; เปิด/ดาวน์โหลดบน browser ที่ Admin ใช้งานรวม
iPad/Safari; ข้อมูลเดิมที่ CSV เคยส่งออกไม่หายโดยไม่ตั้งใจ; PDF ยังใช้งานได้

### REQ-006 — Reporting and historical data consistency

**เป้าหมาย:**
หน้ารายงานและสรุปค่าใช้จ่ายทั้งหมดที่เกี่ยวข้องสอดคล้องกับหมวดใหม่และคอลัมน์ราคาต่อหน่วย
โดยข้อมูลเดิมยังอยู่ครบ Admin ไม่ต้องกรอกใหม่

**Audit:** Inventory report consumers, dashboard cards, category filters,
tables/charts, total/subtotal/percentage logic, budget comparisons, export/print
paths, historical queries, date range inclusivity และ semantics ของตัวหาร %
ของงบวัตถุดิบ เทียบกับยอดค่าใช้จ่ายรวมที่อาจรวมแก๊ส

**Plan:** ใช้ aggregation/model เดียวร่วมกันเท่าที่ architecture รองรับ; แยก
ingredient subtotal, cooking-gas expense และ grand total ให้ชัดเจนตาม logic
จริง; รักษานิยามเปอร์เซ็นต์เดิมหากไม่มีข้อกำหนดเปลี่ยน; ไม่บวกค่าแก๊สซ้ำระหว่าง
category subtotal กับ grand total; ตรวจสอบ consistency ระหว่าง UI/Excel/PDF
สำหรับช่วงเวลา/ตัวกรองเดียวกัน; compatibility mapping สำหรับข้อมูลเก่า
โดยไม่ทำให้รายงานเดิมสูญหาย

**Acceptance:** รายงานทุกจุดที่เกี่ยวข้องตรงหมวดใหม่; ยอดรวม/งบ/เปอร์เซ็นต์ตรง
business rules; สลับวันนี้/สัปดาห์นี้/เดือนนี้/ปีนี้/ช่วงกำหนดเองได้ตามระบบเดิม;
ยอดเงินก่อน/หลังเท่ากันสำหรับ input เดียวกันเว้นแต่มี bug fix
ที่ได้รับการยืนยันและมี reconciliation report; ข้อมูลเก่าเปิดได้; UI/Excel/PDF
ที่เกี่ยวข้องสอดคล้องกัน; ไม่มีการกรอกข้อมูลซ้ำ

## 5. Phase C — Root cause, impact and reuse-first design

สำหรับ REQ ทุกข้อ สร้าง AS-IS → TO-BE, source evidence, root cause/limitation,
affected paths/symbols, data/API/UI impact, security, performance, backward
compatibility, dependency, implementation alternatives, recommended solution,
regression risks และ acceptance criteria

ใช้สถานะหลักฐาน `VERIFIED` , `SUSPECTED` , `UNRESOLVED` ,
`BUSINESS_DECISION_REQUIRED` เท่านั้นสำหรับข้อค้นพบ
ห้ามนำข้อสันนิษฐานมาอ้างเป็นผล audit

สร้าง Reuse Matrix:
`Component | File/Symbol | Reuse / Modify / Extend / New | REQ | Rationale | Risk`
โดยให้ priority กับการแก้ logic ต้นทาง, ไม่สร้าง duplicate state/model/API,
ไม่เปลี่ยน stack, ไม่ rewrite, ไม่แตะ UI ที่ไม่เกี่ยวข้อง และไม่เพิ่ม dependency
โดยไม่มีเหตุผล

ศึกษาการแสดงผล Desktop/Mobile/iPad จริงก่อนวางแผน เพิ่มคอลัมน์โดยไม่ทำให้ table
layout, horizontal scroll, modal, sticky header, search/filter หรือปุ่ม export
เดิมเสียหาย รักษา design system เดิมและปรับ layout เฉพาะจุดที่จำเป็น

## 6. Phase D — Data migration, integrity and release safety

ประเมินว่า mapping ระดับรายงานหรือ compatibility adapter เพียงพอหรือจำเป็นต้อง
migrate จริง อธิบายทางเลือกและเหตุผล

หากจำเป็นต้อง migration ให้จัดทำ schema/field/category mapping, ambiguous
records, backup, staging dry-run, idempotency, preconditions, validation,
rollback/restore, post-migration reconciliation และการรับมือ concurrent writes
ตาม stack จริง ห้ามใช้ production ในการทดลอง

ตรวจสอบก่อน/หลังบน snapshot เดียวกัน: record count, ingredient/menu/recipe
identity, quantity แยกตาม unit, historical prices, category subtotal, gas
expense, grand total, budget scope, missing/duplicate/orphan records.
จัดทำรายงาน reconciliation หากยอดต่าง ห้ามกลบความต่างด้วยการปรับตัวเลขโดยพลการ

ประเมิน security ของ authorization, data access, client-side secret exposure,
export formula injection, dependency pinning/license และ download behavior ตาม
stack จริง ระบุความเสี่ยงเกิน scope แยกจากงานแก้ครั้งนี้

## 7. Phase E — Test strategy and quality gates

Reuse test framework เดิมถ้ามี หากไม่มีให้เสนอวิธีทดสอบที่เหมาะกับ stack และ
environment จริง แยก automated/manual tests และ sandbox/production verification.
ทุก test case มี ID, REQ, preconditions, fixture, steps, expected, actual,
status และ evidence; actual/status ต้องเป็น NOT_RUN จนกว่าจะทดสอบจริง

### Minimum test matrix (expand after audit)

- **Test ID: BUD-01**
  - REQ: 001
  - Scenario / expected: Admin แก้และบันทึกงบ; reload และ report ใช้ค่าถูกต้อง

- **Test ID: BUD-02**
  - REQ: 001
  - Scenario / expected: invalid/empty/zero/negative input ตามกติกา; save
    failure; authorization

- **Test ID: BUD-03**
  - REQ: 001,006
  - Scenario / expected: เปลี่ยนงบแล้วรายงานช่วงอื่น/ย้อนหลังไม่เปลี่ยนผิด scope

- **Test ID: MENU-01**
  - REQ: 002
  - Scenario / expected: บันทึกผัดกะหล่ำมื้อเช้าวันจันทร์ ค้นหาและ reuse ได้

- **Test ID: MENU-02**
  - REQ: 002
  - Scenario / expected: edit/delete/reload/duplicate/ชื่อมีช่องว่าง ตาม
    semantics จริง

- **Test ID: MENU-03**
  - REQ: 002
  - Scenario / expected: async failure/cache stale/old records ไม่ทำให้ข้อมูลผิด

- **Test ID: CAT-01**
  - REQ: 003,006
  - Scenario / expected: ข้าวสารแยกจากเนื้อสัตว์; 3 หมวดถูกต้อง; แก๊สแยก

- **Test ID: CAT-02**
  - REQ: 003,006
  - Scenario / expected: historical records และ ambiguous data; ไม่มี
    loss/duplicate

- **Test ID: CAT-03**
  - REQ: 003,006
  - Scenario / expected: reconciliation ของ ingredient subtotal + gas +
    ค่าใช้จ่ายอื่นที่มีจริง = grand total ตามสูตรเดิม

- **Test ID: PRICE-01**
  - REQ: 004
  - Scenario / expected: ข้าวสาร 771 กก. / 30,840 บาท → 40 บาท/กก.; หมูแดง 120.5
    กก. / 21,690 บาท → 180 บาท/กก.

- **Test ID: PRICE-02**
  - REQ: 004
  - Scenario / expected: fixture สังเคราะห์: 2 กก. ราคา 40 + 3 กก. ราคา 50 → 5
    กก., 230 บาท, เฉลี่ย 46 บาท/กก.

- **Test ID: PRICE-03**
  - REQ: 004
  - Scenario / expected: zero/missing/mixed unit/rounding/negative data
    ตามกติกา; ไม่เกิด NaN/Infinity

- **Test ID: PRICE-04**
  - REQ: 004,006
  - Scenario / expected: ตัวเลข UI และ workbook ตรงกันตาม filter/date scope;
    ไม่เปลี่ยนยอดเงินจริง

- **Test ID: XLSX-01**
  - REQ: 005
  - Scenario / expected: ดาวน์โหลด .xlsx จริง; ตรวจ ZIP/OOXML structure และ
    workbook เปิดได้ด้วย parser อิสระ

- **Test ID: XLSX-02**
  - REQ: 004,005
  - Scenario / expected: header, column order, numeric cells, formats, styles,
    summary row, Thai text

- **Test ID: XLSX-03**
  - REQ: 005,006
  - Scenario / expected: filter/date scope, no-data, long text, many rows,
    export failure, ข้อมูล CSV เดิมไม่หาย

- **Test ID: XLSX-04**
  - REQ: 005
  - Scenario / expected: ตรวจ page setup, print area, repeat header,
    orientation, fit-to-width, freeze/filter ตาม contract

- **Test ID: XLSX-05**
  - REQ: 005
  - Scenario / expected: เปิดจริงใน Excel และ print preview A4 หลายหน้า;
    ดาวน์โหลด iPad/Safari (manual หากไม่มีเครื่อง)

- **Test ID: XLSX-06**
  - REQ: 005
  - Scenario / expected: ข้อความคล้ายสูตรถูกเก็บเป็นข้อความ; ไม่มี external link
    หรือ formula injection

- **Test ID: REP-01**
  - REQ: 003,004,005,006
  - Scenario / expected: UI/Excel/PDF เทียบข้อมูลชุดเดียวกัน;
    totals/subtotals/percentages ถูกต้อง

- **Test ID: REP-02**
  - REQ: 001,006
  - Scenario / expected: preset วันนี้/สัปดาห์/เดือน/ปีและ custom range; date
    boundary/time zone

- **Test ID: REG-01**
  - REQ: All
  - Scenario / expected: login/role, calendar CRUD, recipe, ingredient master,
    existing reports, PDF, mobile/desktop regression ตามฟีเจอร์ที่พบ

- **Test ID: MIG-01**
  - REQ: 003,006
  - Scenario / expected: หากมี migration: dry-run, repeat run, backup restore,
    rollback, reconciliation

การทดสอบ Excel ต้องไม่ตรวจแค่นามสกุลหรือ screenshot: ใช้ parser อิสระตรวจ cell
types, cell values, number formats, styles, sheet names, print configuration และ
totals; ถ้ามีสูตรให้ตรวจผลใน Excel/engine ที่รองรับ และระบุข้อจำกัดหากไม่ได้เปิด
Microsoft Excel จริงหรือไม่มี iPad จริง ห้ามอ้างว่าทดสอบ browser/device
ที่ไม่เคยใช้งาน

## 8. Phase F — Implementation roadmap

ลำดับเบื้องต้น (ปรับได้เมื่อยืนยัน dependency จาก audit):

1. **Baseline & Safety:** capture commit, baseline, test fixtures, inventory,
   open decisions.
2. **Menu bug fix (REQ-002):** reproduce, identify root cause, fix minimal path,
   test CRUD/search/persistence.
3. **Budget (REQ-001):** reuse/extend setting and logic, access control, report
   synchronization.
4. **Category & shared report data (REQ-003,006):** mapping/compatibility, gas
   separation, canonical aggregation, reconciliation.
5. **Unit price (REQ-004):** derive from verified source, apply contract,
   integrate UI/report and tests.
6. **Native Excel (REQ-005):** dependency decision, export from canonical rows,
   styles/print settings, replace CSV action, verify data/types/layout.
7. **Integration & Regression (REQ-006 + all):** compare reports/exports,
   historical checks, responsive/manual checks, UAT.
8. **Release readiness:** backup, migration dry-run if needed,
   deployment/rollback instructions, post-release verification; actual release
   only upon separate approval.

สำหรับทุก Task ให้ระบุ `Task ID` , `REQ IDs` , objective, exact files/functions
(จาก audit), concrete implementation steps, dependencies, data changes,
risk/complexity, test IDs, acceptance criteria, rollback และ Definition of Done.
แบ่ง task ให้ implement/test แยกได้ ห้าม Big Bang Rewrite. หาก Phase ไหนเปลี่ยน
business rules ต้องบันทึก decision ก่อนลงมือ

## 9. Deliverables (write Markdown into repository)

ตรวจสอบเอกสารเดิมก่อนสร้างใหม่;
ถ้ามีเอกสารชื่อ/หน้าที่เดียวกันให้ปรับปรุงอย่างระมัดระวัง
ไม่ลบข้อมูลสำคัญเดิมโดยพลการ

- **File: `docs/CODEBASE_AUDIT.md`**
  - Required contents: baseline SHA, actual stack, repo mapping,
    architecture/data flow diagrams, source evidence, verified/unverified
    findings

- **File: `docs/REQUIREMENTS_ANALYSIS.md`**
  - Required contents: REQ-001 ถึง 006, sources, AS-IS/TO-BE, acceptance
    criteria, business decisions, traceability

- **File: `docs/IMPACT_ANALYSIS.md`**
  - Required contents: affected files/symbols, dependencies, reuse matrix,
    risk/security/performance/regression

- **File: `docs/DATA_MIGRATION_PLAN.md`**
  - Required contents: schema/category mapping, historical compatibility,
    backup/dry-run/reconciliation/rollback หรือเหตุผลว่าไม่ต้อง migrate

- **File: `docs/EXCEL_EXPORT_SPEC.md`**
  - Required contents: existing CSV inventory, library decision with evidence,
    row schema, sheet structure, price/rounding semantics, style/number formats,
    A4 print layout, export scope, security, Excel/device QA

- **File: `docs/TEST_PLAN.md`**
  - Required contents: baseline, test cases for all requirements, fixtures,
    manual/automated coverage, release gates

- **File: `implement_plan.md`**
  - Required contents: master plan with scope/non-goals, confirmed architecture,
    phases, exact tasks/files/symbols, dependencies, decisions, tests,
    acceptance, rollback

- **File: `progress.md`**
  - Required contents: task IDs, REQ IDs, test IDs, status, evidence, latest
    commit/date, blockers, next task; analysis status truthful; implementation
    initially NOT_STARTED

### Traceability template

- **REQ: 001**
  - Source: Clip 1
  - Verified root cause / limitation: TBD
  - Files / symbols: TBD
  - Task IDs: TBD
  - Test IDs: BUD-*
  - Status: Pending audit

- **REQ: 002**
  - Source: Clip 2
  - Verified root cause / limitation: TBD
  - Files / symbols: TBD
  - Task IDs: TBD
  - Test IDs: MENU-*
  - Status: Pending audit

- **REQ: 003**
  - Source: Clips 3–4 + clarification
  - Verified root cause / limitation: TBD
  - Files / symbols: TBD
  - Task IDs: TBD
  - Test IDs: CAT-*
  - Status: Pending audit

- **REQ: 004**
  - Source: Annotated report + Admin message
  - Verified root cause / limitation: TBD
  - Files / symbols: TBD
  - Task IDs: TBD
  - Test IDs: PRICE-*
  - Status: Pending audit

- **REQ: 005**
  - Source: Latest Excel request
  - Verified root cause / limitation: TBD
  - Files / symbols: TBD
  - Task IDs: TBD
  - Test IDs: XLSX-*
  - Status: Pending audit

- **REQ: 006**
  - Source: Consolidated Admin requirements
  - Verified root cause / limitation: TBD
  - Files / symbols: TBD
  - Task IDs: TBD
  - Test IDs: REP-*, REG-*, MIG-01 if applicable
  - Status: Pending audit

Replace TBD with actual evidence or explicit unresolved reason. No REQ without
implementation task and test. Task status: `NOT_STARTED` , `IN_PROGRESS` ,
`BLOCKED` , `IMPLEMENTED` , `TESTED` , `VERIFIED` . Keep separate status for
tests (`NOT_RUN`, `PASS` , `FAIL` , `BLOCKED` ).

## 10. Open decisions and recommended defaults

อย่าขยายขอบเขตหรือบังคับ Admin เลือก technical implementation; เสนอ default
ที่มีเหตุผล พร้อมระบุเมื่อจำเป็นต้องยืนยัน business meaning

- Budget period/source: รักษา scope เดิมที่ตรวจสอบได้;
  ถ้าไม่ชัดเสนอทางเลือกโดยป้องกันย้อนหลัง
- Gas: แยกเป็นค่าใช้จ่าย ไม่ใช่วัตถุดิบหลัก; ยังคง grand total;
  ยืนยันตำแหน่งการแสดงผลและ denominator ของ % หากมีความคลุมเครือ
- Category mapping: ใช้ semantic classification ที่พิสูจน์ได้;
  รายการกำกวมต้องตรวจทาน ไม่เดา
- Unit price: แนะนำ historical weighted average เมื่อมีหลายราคา;
  ระบุชัดว่าไม่ใช่ราคากลางปัจจุบัน
  หากต้องการราคาเสนอซื้อใหม่ต้องยืนยันแหล่งราคาแยก
- Excel scope: ตรวจสอบ behavior CSV เดิมและรักษาข้อมูลที่มี; หากไม่ชัดเสนอ
  export ตามช่วงและตัวกรองที่กำลังใช้งานพร้อมหัวรายงานชัดเจน
- Excel style: ใช้ขาว-เขียวและ A4 landscape เป็นข้อเสนอเริ่มต้น ปรับตาม layout
  จริง ไม่เพิ่มชื่อผู้ขายหรือตราหน่วยงานโดยไม่มีข้อมูล

## 11. Planning completion gate / final response

ก่อนจบ PLAN_ONLY ต้องตรวจสอบ:

- [ ] อ่าน source files ที่เกี่ยวข้องจริงและมี commit SHA/file/symbol evidence
- [ ] ระบุ actual stack, storage, architecture, data flow และ baseline
  limitations
- [ ] วิเคราะห์ Requirement ครบ REQ-001 ถึง REQ-006
  ไม่ตกหล่นหรือรวมจนสูญเสียเงื่อนไข
- [ ] ตรวจสอบปัญหางบประมาณและ root cause เมนูยอดฮิต
- [ ] ตรวจสอบ mapping ข้าวสาร/เนื้อสัตว์/อาหารแห้ง/ผัก/แก๊ส และ historical
  consistency
- [ ] วางแผนคอลัมน์ราคาต่อหน่วยพร้อม mixed price/units/rounding cases
- [ ] วางแผนแทน CSV ด้วย .xlsx จริง พร้อม dependency feasibility, style,
  editable numeric cells, A4 print setup, Thai text และ device compatibility
- [ ] วางแผน UI/Excel/PDF consistency, data integrity, backup/migration/rollback
- [ ] ทุก REQ มี Task ID และ Test ID; แยก verified findings กับ hypotheses
- [ ] เอกสารครบและ `progress.md` ไม่อ้างว่า implementation/test
  เสร็จโดยไม่มีหลักฐาน
- [ ] ไม่แก้ Application Source Code, ไม่แก้ production data, ไม่ deploy ใน
  PLAN_ONLY

รายงานผลภาษาไทยแบบกระชับ: actual stack, architecture, findings ราย REQ, root
causes ที่ยืนยันได้, reuse/changes, Excel design decision, risks/open decisions,
phase order, exact docs created/updated, test/baseline limitations และ readiness
for implementation

**STOP CONDITION:** เมื่อสร้างแผนและเอกสารครบ ให้หยุดก่อนแก้ Source Code
และรอคำสั่ง `IMPLEMENT` จากผู้ใช้ เมื่อได้รับคำสั่งดังกล่าว ให้ใช้แผนนี้ร่วมกับ
`implement_plan.md` และ `progress.md` เพื่อดำเนินการทีละ Phase โดยยึด acceptance
criteria ทั้ง 6 REQ และทดสอบจริงก่อนรายงานผล ห้าม deploy หรือ migrate production
โดยอัตโนมัติ

## เริ่ม Deep Repository Discovery ทันที
