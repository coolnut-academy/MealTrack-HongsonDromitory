# MealTrack: Data Compatibility and Migration Plan

แผนเดิมด้านล่างเก็บเหตุผลก่อนลงมือ; ไม่มี production migration
สถานะปัจจุบันหลังพัฒนาดู
[Implementation results](IMPLEMENTATION_RESULTS.md)
และ [progress](../progress.md)

วันที่ 26 พฤศจิกายน 2026, `PLAN_ONLY`
Baseline: `57fba445e04d337dd2c6106bd1ba94663eef1e12`
ยังไม่อ่าน/backup/เปลี่ยน production sheet หรือ browser data จริง

## Implementation addendum: 26 พฤศจิกายน 2026

CategoryPolicy.projectMaster/legacyMaster และ ReportData ใช้ adapter แล้ว
UI แสดงสามหมวดเป้าหมาย/ค่าแก๊ส แต่ stored StandardPrices ยังใช้ labels เดิม
และเพิ่ม category_id แบบ optional ที่รายการ เพื่อให้ frontend เก่าอ่านได้
ทดสอบ old frontend merge กับ payload ใหม่แล้ว ไม่เติม defaults ซ้ำ
ไม่เขียนเปลี่ยนหมวด/ราคา/จำนวน/ยอดเงินของ MealRecords เก่าเพราะเปิดรายงาน
หน่วยที่ master เดิมระบุได้หลายแบบต้อง review ไม่หยิบหน่วยแรกมาเดา

MenuRecovery อ่านมื้อจริงของเดือนที่ผู้ใช้เลือกเพื่อ preview
ไม่มีการเขียนตอน preview; กดเก็บทีละสูตรจึงเรียก conditional create
ชื่อเดิมในคลังไม่ถูกทับ ส่วนชื่อเดียวหลายสูตร/ข้อมูลเสียให้ตรวจเอง
ไม่สร้างสูตรจากตัวอย่างสมมติและไม่ backfill อัตโนมัติ
การลบรายการที่ server ยืนยันว่าไม่มีแล้วออกจาก cache จะเก็บร่างที่อาจยังไม่ส่งก่อน

BudgetSettings เป็น additive sheet เฉพาะเมื่อบันทึกครั้งแรกสำเร็จ
read ไม่สร้าง sheet และแต่ละ revision เก็บไว้ ไม่เขียนทับ before-image
fake-sheet backup/restore และ legacy compatibility ผ่าน local tests
ยังไม่มี sanitized snapshot หรือ backup/restore บน staging จริง
MIG-01 จึงยัง BLOCKED ตาม [ผลทดสอบ](IMPLEMENTATION_RESULTS.md)
ขั้นตอนทำ staging/rollback อยู่ใน [Release guide](RELEASE_GUIDE.md)

## 1. Decision: compatibility adapter ก่อน physical migration

REQ-003/004/006 ทำได้ด้วย canonical read adapter และ optional metadata
สำหรับ new writes จึงไม่จำเป็นต้อง rewrite MealRecords/FavoriteMenus ทั้งชุด
เพื่อเปลี่ยน category label หรือเพิ่ม derived unit-price column
งบเป็น additive store ใหม่หลัง D01 ยืนยัน ไม่ใช่แก้ยอดใน meal history
menu recovery เป็น optional index backfill แยกจาก category mapping

เหตุผล: item JSON เดิมไม่มี mandatory ID/unit/category snapshot,
production schema/content ยังไม่ทราบ, raw historical values ต้องคงอยู่
และ category-only migration ที่เรียก saveForMonth จะเผลอ reprice records
เพราะมี propagation side effect

ข้อจำกัด: legacy unit/category อาจพิสูจน์ไม่ได้จากข้อมูลที่เหลือ;
adapter ต้องบอกว่าเป็น inferred/review ไม่อ้างว่ากู้ historical fact ได้
ไม่ใช้ current master price แทน missing historical amount

## 2. Existing schema และ proposed additions

Existing ตาม E10/E11/E06:

```text
MealRecords
  Date, MealType, MenuName, ItemsJSON, TotalCost, Status
  key: date + meal_type
  items: item, qty, price, total; optional fields may already exist

StandardPrices
  year, month, data, updated_at
  data.categories[].name, icon, items[].name, unit, price

FavoriteMenus
  id, name, items, total_cost, updated_at, use_count
  key: id; legacy dedup additionally by trim/lowercase name
```

ไม่มีการเพิ่มหรือลบ columns ในงาน PLAN_ONLY
Implementation เสนอ additions ดังนี้ ต้องทดสอบกับ staging ก่อนใช้จริง:

- New item writes: optional `unit`, `category_id`, `expense_kind`,
  `metadata_version:1` เมื่อยืนยัน metadata ได้; คง item/qty/price/total
  และ unknown fields เดิมเพื่อ old reader ใช้ต่อได้
- StandardPrices projection: target category IDs และ expense group;
  old raw JSON คงอ่านได้; write format versioned เมื่อ round-trip ผ่าน
  adapter ได้ครบและ old frontend ไม่เติม duplicate defaults
- `BudgetSettings` ใหม่ถ้า D01 ยืนยัน daily rate:
  id,effective_from,daily_rate,revision,updated_at;
  effective_from เป็น ISO date และ daily_rate finite>=0 สองทศนิยม
  การแก้รายการมี revision check และคงสำเนาก่อนแก้ใน backup/audit
- Budget getter ไม่พบ sheet → effective fallback5780 ไม่สร้าง sheet
  เมื่ออ่าน; write เท่านั้นที่สร้าง schema หลังได้รับอนุญาตใน environment
- ชื่อ/columns เป็น proposal ไม่ใช่ production field ที่ตรวจพบแล้ว;
  budget API ต้องตรวจ shared passcode ฝั่ง server ตาม D06

## 3. Category mapping contract

| Target ID | UI label | Kind |
| --- | --- | --- |
| meat | เนื้อสัตว์ | ingredient |
| rice_dry | ข้าวสาร เครื่องปรุง และอาหารแห้ง | ingredient |
| produce | ผักและผลไม้ | ingredient |
| cooking_gas | แก๊สหุงต้ม | expense |

Read mapping precedence:

1. metadata snapshot ที่ valid และ versionรองรับใน record
2. exact approved item mapping ของเดือน record + legacy category
3. mapping ที่พิสูจน์ semantic ได้จาก master/reference และยืนยันชื่อเดียวกัน
4. review record พร้อม legacy category/unit/amount/sourceRef เดิม

category label เดิมไม่เท่ากับ report filter:
`ข้าวสาร & เนื้อสัตว์` เป็น view filter ห้าม migrate เป็น stored category
`ทั้งหมด` ไม่ใช่หมวด; ห้าม rewrite legacy mixed bucket ทั้งก้อน

### รายการที่ตรวจจาก source/reference ได้

- ข้าวสาร: old dry → rice_dry; unitกิโลกรัม; priceไม่เปลี่ยน
- หมูแดง/หมูบด/กระดูกหมู/ไก่บด/ไก่สับ: fresh → meat
  โดยใช้ชื่อ exact และตรวจ monthly overrides ไม่ใช้ substring ครอบทุกชื่อ
- ผัก/ผลไม้ที่อยู่ master produce เดิม → produce;
  คงหน่วยมัด/ก้อน/ปี๊ป/กิโลกรัมตามข้อมูล ไม่แปลงหน่วยเอง
- seasonings/dry ที่ชัด เช่น เกลือ น้ำปลา น้ำมัน ข้าวสาร → rice_dry
- แก๊สหุงต้ม: old gas category/item → expenseKind cooking_gas;
  คง qty/unitถัง/price/total/source relation เดิม

### Ambiguous-record review list เริ่มต้น

| รายการ | หลักฐานเดิม | ประเด็น review |
| --- | --- | --- |
| ไข่ไก่ | dry, แผง ใน defaults/reference | D03 ยืนยัน target |
| ลูกชิ้นหมู/หมูยอ | fresh | processed meat policy |
| ไส้กรอก | fresh | ไม่ทราบเนื้อชนิดใด |
| ปลาทู | fresh, เข่ง | meat policy และหน่วย |
| ปลากระป๋อง | dry, กระป๋อง | dry vs meat semantics |
| custom unknown | keyword fallback เดิม | ไม่ถือ fallback เป็น fact |
| ชื่อสะกดหลายแบบ | เช่น กระหล่ำ/กะหล่ำ | ห้าม merge โดยเดา |
| ชื่อเดียวหลายหน่วย | record vs monthly master | แยกแถว/ไม่ convert |

review list จริงใน staging ต้องมี source sheet/row/key+JSON item index,
raw name/category/unit, target proposal, reason, approved decision/version
ไม่ใส่ข้อมูลผู้ใช้จริงลง Git; ใช้ sanitized identifiers ในรายงานที่ส่งต่อ
การคงไข่ใน rice_dry ชั่วคราวเป็นข้อเสนอ D03 ไม่ใช่ business approval

## 4. Historical price และ budget safety

- report read ห้ามเรียก propagatePriceChanges/saveForMonth หรือเขียน cache
  ผ่าน flow ที่ทำให้ saved price/amount ถูกแทนด้วย master ปัจจุบัน
- new meal/template prefill ใช้ monthly price ได้; existing saved meal
  ใช้ raw historical values จนผู้ใช้สั่ง explicit repricing ตาม D04
- snapshot ที่ cloud กับ LocalStorage ต่างกันต้องเก็บทั้งสองก่อนตัดสิน
  ห้ามล้าง cache แล้วอ้างว่า cloud ยืนยันถูกเสมอ เพราะ local-only save มีได้
- legacy missing unit: ถ้ามี monthly exact metadata ให้ระบุ provenance;
  ถ้าไม่พอ แสดง unknown และ review total; ไม่รวมกับ unitที่ยืนยันแล้ว
- quantities/prices/amounts negative/invalid เก็บ raw และ diagnostics;
  proposed new-input validation ไม่ใช่สิทธิ์แก้ historical record
- budget fallback5780 สำหรับช่วงก่อน setting แรก;
  วันมีผลใหม่ไม่แก้เดิมย้อนหลังโดย default และ Stats ยังนับ recorded days
  ถ้าอนุญาต effective date ย้อนหลังต้อง preview ผลทุก consumer ก่อน save

## 5. Backup และ staging preconditions

T00/T08 ต้องจัดเตรียมก่อน physical mutation หรือ backfill ที่ได้รับอนุญาต:

1. ระบุ environment ที่เจ้าของยืนยัน เป็น staging copy แยก spreadsheet
   และ GAS deployment แยก; ห้ามคัด production endpoint ไปเป็น default test
2. บันทึก frontend SHA, GAS source/revision, script timezone/deploy settings
   และ schema/header inventory; เก็บ IDs/credentials ในที่จำกัดสิทธิ์
3. สำรอง full spreadsheet ด้วย Google Sheets native copy หรือ export ที่
   รักษา JSON cells/format/formula พร้อม raw values ที่ใช้ reconcile
4. สำรอง MealRecords, FavoriteMenus, StandardPrices และ budget store
   ถ้ามีอยู่แล้ว รวม row order/header aliases/unknown columns
5. export browser cache keys ทั้ง meal/std_prices/favorite/pending state
   ลงไฟล์ส่วนตัวก่อน reload/clear/adapter rollout; ไม่แนบ auth secrets
6. บันทึก timestamp, record counts, SHA256 ของ raw JSON snapshots
   และ restore trial ใน staging; ต้อง restore แล้วอ่านผ่าน old code ได้

การสำรอง production และการใช้ข้อมูลจริงต้องได้รับอนุญาตแยก
งานนี้ยังไม่ได้ดำเนินขั้นตอนใดกับข้อมูลจริง

## 6. Dry-run และ reconciliation procedure

T03 ใช้ fixtures ก่อน จากนั้น approved sanitized snapshot เดียวกัน:

1. Freeze input snapshot และสร้าง input hash; ปิด mutating API ใน runner
2. inventory ทุก row/item, duplicates, invalid JSON, header variants,
   lunch aliases และ local-only records; เก็บ row references
3. run pure adapter เป็น preview output + mapping/review/change reports
   ไม่เขียนกลับ spreadsheet หรือเรียก saveForMonth
4. เทียบ invariants ต่อไปนี้ก่อน/หลัง ด้วย raw values และ numeric delta
5. run ซ้ำบน input เดิมและ normalized output ต้องได้ mapping เดิม
   ไม่มี category/item/menu เพิ่มซ้ำ; hash raw input ยังเท่าเดิม
6. เมื่อมี ambiguity/mismatch ให้หยุดเฉพาะรายการ/การ publish ที่เกี่ยวข้อง
   ไม่กลบ delta ด้วยการเปลี่ยนยอดหรือกระจายเงินเข้า category อื่น

Reconciliation fields ที่ต้องรายงาน:

- meal rows/key counts, dates, statuses, recipe count/ids/use_count
- ingredient item count/identity รวม review rows และ gas
- quantity sums แยก identity+unit ห้ามรวมทุกหน่วยเป็นเลขเดียว
- saved price/total/meal total เดิม และ missing/zero/negative counts
- category subtotals, ingredient subtotal, gas, review/other subtotal
- item grand total เทียบ saved meal grand total พร้อม delta
- budget totals ตาม effective dates และ recorded-days scope
- missing/duplicate/orphan/ambiguous records และจำนวนที่ถูกกันออกจาก
  calculated price โดยต้องยังมีใน raw inventory/review expense totals

เงินเปรียบเทียบ raw numeric values และรายงาน floating residual;
display reconciliation ต้องตรง0.01บาทตาม output precision
category-only operation ต้องไม่แก้ raw money แม้ delta เล็กกว่า0.01
ถ้าสูตรเก่าคัด qty<=0 ออกทำให้ยอดต่าง ต้องแสดง before/after diagnostics
และขอ business decision ไม่อ้างว่า new total เท่าของเดิมเสมอ

## 7. Optional menu recovery/backfill

ทำเฉพาะเมื่อ staging inventory พบ meals ที่ไม่มี recipe และจำเป็นจริง
ไม่ rebuild จากการเปิดหน้าใช้งานเพราะกระทบ counter/recipe edits
แผน T01/T08:

1. เลือก approved date scope และ snapshot ที่ครบ ไม่เดาว่าทุกเดือนมีข้อมูล
2. อ่าน menu_name และ itemsจริง; normalize exact name, preserve manual IDs
3. ถ้ามี recipe name อยู่แล้วให้คงสูตร ไม่ทับด้วย latest meal อัตโนมัติ
4. หลายสูตรชื่อเดียวหรือหลาย variant จัด review list แทนเลือกโดยเดา
5. dry-run แสดง create/skip/conflict; missing items ไม่สร้าง fake recipe
6. apply ใน staging แบบ idempotent upsert ที่ไม่ increment counter ทุก run
   แยก recovery mode ออกจาก saveFavoriteMenu ปัจจุบันที่เพิ่ม count
7. test rerun/readback/restore; production apply ต้องอนุญาตแยก

## 8. Physical migration fallback และ concurrent writes

หาก adapter ไม่พอ ต้องมี proposal เพิ่มที่ระบุ exact records/schema changes
และเหตุผล ห้ามนำเอกสารนี้ไปอ้างว่าอนุญาต migrate production แล้ว
ต้องมี version marker/migration ID, per-row original/target hash,
before-image backup, dry-run/apply mode และ completion log
apply ซ้ำตรวจ target hash แล้ว skip ไม่เปลี่ยนราคา/qty/count ซ้ำ

Sheets ไม่มี multi-sheet transaction; ใช้ LockService เฉพาะ mutation path
ที่ร่วม lock เดียวกันได้จริง; old deployed clients อาจไม่เคารพ lock
จึงใช้ maintenance write freeze ในช่วง physical apply,
ตรวจ source hash/revision ก่อนเขียนแต่ละ row และ conflict abort
ไม่ทำ blind full-sheet overwrite ระหว่างผู้ใช้บันทึกข้อมูล

## 9. Rollback และ release gate

- Adapter-only rollback: กลับ frontend/GAS revision คู่เดิม;
  raw sheetsไม่เปลี่ยน ห้ามล้าง local-only draft เพื่อให้ดูสะอาด
- Additive budget/metadata: เก็บ new sheet/fields ไว้แม้ old client ไม่ใช้;
  ห้ามลบ settings ที่ผู้ใช้เพิ่งเขียนหลัง rollout โดยไม่สำรอง
- Physical apply: หยุด writes, restore before-images ตาม migration ID
  เฉพาะเมื่อไม่มี newer write; ถ้ามี conflict ให้ merge/review ห้ามทับ
- หลัง rollback ทำ counts/IDs/quantities/prices/totals/budget reconcile
  และทดสอบ old client read+CRUD ใน staging ก่อนจบ incident
- T08 complete ได้เมื่อ backup restore, MIG-01 และ staging regression ผ่าน
  พร้อม exact deploy/rollback runbook; actual release รออนุญาตแยก

เจ้าของ review คือผู้ดูแลข้อมูล/Admin; ผู้พัฒนาส่ง dry-run report
พร้อมความต่างและรายการกำกวม ไม่บังคับ Admin เลือกวิธี implementation
