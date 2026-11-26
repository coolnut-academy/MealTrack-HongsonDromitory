# MealTrack: Impact Analysis

เอกสารนี้เก็บ impact/design ก่อนลงมือ ไม่ใช่รายการที่ยังไม่ได้พัฒนา
สถานะปัจจุบันหลังพัฒนาดู
[Implementation results](IMPLEMENTATION_RESULTS.md)
และ [progress](../progress.md)

Baseline: `57fba445e04d337dd2c6106bd1ba94663eef1e12`
วันที่ 26 พฤศจิกายน 2026; เป็นการออกแบบ ยังไม่เปลี่ยน source/API/schema
E-codes และ F-codes ดู [audit](CODEBASE_AUDIT.md)
D-codes ดู [requirements](REQUIREMENTS_ANALYSIS.md)

## 1. Reuse matrix

รหัส Component อธิบายไฟล์และ symbol ถัดจากตาราง
Risk: L=ต่ำ, M=กลาง, H=สูง เมื่อ implementation จริง

| Component | File/Symbol | Action | REQ | Rationale | Risk |
| --- | --- | --- | --- | --- | --- |
| C01 | E01,E13 | Reuse | All | modal/toast เดิม | M |
| C02 | E04.saveRecord | Modify | 002 | commit ก่อน recipe | H |
| C03 | E05.save/search | Modify | 002 | cache/identity เดียว | H |
| C04 | E11.save | Modify | 002 | upsert/lock เดิม | H |
| C05 | E02.API | Extend | 001,006 | HTTP action เดิม | H |
| C06 | E06/E07 | Modify | 003,006 | master compatibility | H |
| C07 | E08.aggregation | Modify | 004,006 | shared rows | H |
| C08 | E08.print | Reuse | 004,006 | browser PDF เดิม | M |
| C09 | E09.daily | Modify | 001,006 | budget source เดียว | H |
| C10 | E14.print CSS | Modify | 005,006 | แก้ parse/layout | M |
| C11 | BudgetSettings | New | 001 | store ที่ยังไม่มี | H |
| C12 | ReportData | New | 003–006 | pure data functions | M |
| C13 | ExcelExport | New | 005 | browser workbook | M |
| C14 | E03.loader | Extend | 006 | isolated range read | H |

## 2. Exact impact และ proposed interfaces

### C01/C02: meal workflow

แก้ `MealModal.saveRecord/deleteRecord` ใน `js/mealModal.js:337–445`
เก็บ immutable operation snapshot แทนการใช้ `this.activeRecord` หลัง await
ใช้ local pending กับ confirmed state ให้แยกกัน; false/throw ไม่ประกาศ
cloud success และไม่สร้างสูตรจาก meal ที่ยังไม่ persist
หลัง confirmed meal upsert เมนูใหม่อัตโนมัติ โดยใช้ items จริง
รายการสูตรเดิมที่ส่วนผสมเปลี่ยน reuse confirmation เดิมแต่ callback await
และแสดง save result จริง; ปิด pending action เมื่อ draft เปลี่ยน context

`UI.showConfirmToast` ใน `js/ui.js:38–78` ถ้าจำเป็นให้รองรับ async
อย่างจำกัดและคืน promise/result โดยไม่เปลี่ยน toast ทั้งระบบ
ต้องตรวจ use sites ทั้งสอง call sites ใน MealModal ก่อนเปลี่ยน signature
ไม่เปลี่ยนรูปแบบ meal API record เดิมโดยไม่จำเป็น

### C03/C04: favorite identity, failure และ counters

แก้ `FavoriteMenus.save/delete/fetchAll` ใน `js/favoriteMenus.js:40–145`
คืน success ตาม remote จริง; optimistic rollback หรือ explicit pending
โดยไม่ให้ fetchAll กลืน local-only draft ที่ยังต้อง recovery
rename หา id ก่อน name และ update cache.name ด้วย;
`FavoriteMenusModal.saveFormMenu/deleteMenu` รอผลก่อน success/close
`FavoriteMenus.search` ค้นทั้งชุดต่อไป ไม่เพิ่ม top-N cap

แก้ `gas/FavoriteMenus.gs:50–116` ใช้ lock ครอบ read-match-write,
validate array/name/types; id match priority, name collision เป็น conflict
ตรวจ headers ก่อนเขียน ไม่สมมติ column order เมื่อเจอ legacy sheet
ห้าม reset use_count เดิม; preserve recipe-save semantics ตาม D02

`API.call` ใน `js/api.js:14–39` คง retry สำหรับ reads;
favorite mutation wrapper ส่ง retry0 จนมีกลไก idempotency ที่พิสูจน์ได้
lost-response ใช้ readback โดย id/name ไม่ blind increment ซ้ำ
ตัวเลือก backend meal+favorite atomic workflow มี footprint/rollback สูง
จึงยังไม่เลือก; แสดง partial result สองงานแทนแกล้งให้ atomic

### C05/C09/C11: budget extension ที่เล็กที่สุด

เสนอไฟล์ใหม่ `js/budgetSettings.js` global `BudgetSettings`:
`load()`, `resolveForDate(date)`, `sumForDates(dates)`, `save(change)`
และ modal controller; โหลดหลัง API/UI ก่อน dailyExport/stats
reuse `CONFIG.DAILY_BUDGET_RATE` เป็น legacy fallback เมื่อไม่มี setting

เพิ่ม wrappers `API.getBudgetSettings/saveBudgetSettings` และ actions
`get_budget_settings/save_budget_settings` ใน `gas/Code.gs:6–54`
เพิ่ม GAS functions ในไฟล์เดิมหรือ `gas/BudgetSettings.gs` ที่เสนอใหม่
backend write ตรวจ passcode จริง, effective date, finite nonnegative money,
revision/conflict และ lock; ไม่สร้าง ROLE ใหม่จาก LocalStorage
client credential สำหรับคำสั่งนี้ไม่บันทึกลง cache/report/log

เปลี่ยน `calculateAndRenderStats`, `DailyExport.getDayData`,
`updateSelectorPreview`, `generateOfficialReportHTML` ให้ใช้ resolver
ถอด literal5780ใน official header และข้อความ headcount ที่ไม่ตรง setting
แต่ไม่เปลี่ยนจำนวนผู้เรียนจริงจากการเดา
`index.html` เพิ่ม modal/entry ใกล้ card และ mobile navigation
scope และ effective-date model รอ D01; migration รายละเอียด data plan

### C06: category compatibility

เสนอ `js/reportData.js` มี `CategoryPolicy` หรือ object ภายใน ReportData
แยก pure mapping จาก DOM, ราคากลาง และ network
เชื่อม `StandardPrices.mergeWithDefaults/getItemMeta/searchItems`,
modal category nav/add/update และ Stats filter/cards
แก้ทั้ง input/write/read/display ไม่เปลี่ยนเพียงชื่อปุ่มใน HTML
price/qty/name เดิมรักษา byte-for-byte เมื่อทำ category-only mapping
ใช้ explicit item mapping และ review list สำหรับ ambiguous items

แก๊สยังอยู่ใน legacy data JSON ได้; UI projection แสดง expense section
และ save ใหม่ใช้ expenseKind metadata โดยไม่ต้องแยก sheet/duplicate cost
defaults และ previous-month clone ผ่าน adapter เดียวก่อน merge
เพื่อป้องกันเติม old category กลับเมื่อเจอชื่อใหม่

### C07/C12/C14: canonical report และ range isolation

เสนอใน `js/reportData.js`:

- `loadRange(start,end)`: list calendar months, read API.getMonthData
  ด้วย bounded concurrency2, snapshot request ID และ completeness
- `normalizeMeal(raw,provenance)`: validate shape, preserve original refs;
  normalize lunch alias เพื่อรายงาน แต่ไม่ rewrite storage key
- `resolveItemMeta(row,mealDate,monthlyMaster)`: snapshot fields ก่อน,
  exact monthly lookup เป็น fallback ที่ระบุ provenance ไม่ใช้เดือนปัจจุบัน
- `buildReportSnapshot(records,scope,policies)`: pure immutable snapshot
  รับ approved category/budget/price policies ไม่ mutate monthData
- `selectIngredientRows(snapshot,filters)`: ใช้ร่วม table และ filtered scope

replace inline loop `calculateAndRenderStats` ใน `js/stats.js:258–398`
ด้วย renderer ที่อ่าน snapshot; budget/expense/ingredient/card totals
ใช้ snapshot เดียว `renderIngredientTable` และ exporter อ่าน rows ชุดนี้
ไม่เรียก calendar load เพื่อเติมช่วง เพราะมี price propagation side effect
historical report ไม่แก้ราคาต้นฉบับเพื่อให้ตัวเลขตรง cache เดิม

cache/range loader เก็บ server raw แยกจาก calendar working draft;
ถ้าเดือนใดอ่านไม่ได้ให้แจ้ง incomplete และห้าม export เป็นรายงานครบช่วง
ใช้ draft preview mode ได้เฉพาะระบุชัด; ไม่ให้ preview PDF ปะปนเข้า
confirmed report จาก cloud โดยไม่ตั้งใจ

### C08/C10/C13: price column, print และ Excel

แก้ `Stats.renderIngredientTable` เพิ่ม price/average indicator,
null state, colspan8, footer positions และ meaningful subtotal percent
แก้ `index.html:865–946` filters/column header/footer/scroll container
quantity footer แสดงจำนวนรายการใน label ที่ถูกต้อง ไม่รวมต่างหน่วย

แก้ `css/styles.css` closing brace หลัง fadeIn ก่อนออกแบบ print layout
แล้วจำกัดการเปลี่ยนกฎที่ Stats table/print; ไม่ใช้ global landscape
ที่ทำ daily portrait ถดถอย; body class/print scope ต้องสะอาดหลัง print
`DailyExport` มี price/unit แล้วจึงคง per-row data ไม่เพิ่ม column ซ้ำ

เสนอ `js/excelExport.js` global `ExcelExport.download(snapshot)`
แทน onclick `Stats.exportToCSV` ด้วย `Stats.exportToExcel` facade
ใช้ lazy-loaded pinned browser bundle หลังผู้ใช้กด export,
reuse Blob/anchor download mechanism พร้อม URL cleanup
ไม่ลบ helper ที่มี consumer อื่น; audit ปัจจุบันพบ CSV consumer เดียว
รายละเอียด sheet/types/layout/scope อยู่ใน Excel spec

## 3. Canonical contract และ invariants

ReportSnapshot ที่เสนอประกอบด้วย scope, completeness, source revision,
meals, ingredientRows, gasRows, reviewRows, totals, budgets และ diagnostics
แต่ละ row เก็บ identityKey,name,categoryId,label,expenseKind,quantity,
unit,totalAmount,unitPrice,priceBasis,share,sourceRefs และ reviewReason
ทั้งหมดเป็น proposal ไม่ใช่ schema ที่มีอยู่แล้ว

money ยังใช้ JS Number ให้เข้าระบบเดิม แต่แยก missing จาก0,
ตรวจ finite และระบุ precision; preserve saved amount ไม่ round ทุกขั้น
reconciliation แสดง stored meal total เทียบ raw item total พร้อม delta
ไม่ใช้ canonical row ที่ถูกกรองแล้วเป็นฐาน grand total ทั้งระบบ

ถ้ามี unknown amount ให้ตั้ง totalsIncomplete และแสดงจำนวน/แหล่งรายการ
ที่ยังสรุปไม่ได้ ห้ามเอา null/invalid มาแทน0เพื่อแสดงยอดว่าครบ
คง known subtotal แยกจาก grand total ที่ยังยืนยันไม่ได้

เมื่อไม่มี stable item ID ไม่ generate ID ใหม่ให้ประวัติทั้งหมดโดยอัตโนมัติ
new optional item fields/aliases ต้อง compatible กับ old JSON parser
ข้อมูลกำกวมยังมี source refs/amount ใน review totals ไม่ถูก filter ทิ้ง

## 4. Security, performance และ compatibility

- ความเสี่ยง `VERIFIED`: existing mutations ไม่มี server session guard,
  clientมี fallback passcode และ LocalStorage boolean ไม่ใช่ authorization
  ต้องไม่สรุปว่า budget button hidden ทำให้ปลอดภัย
  guard budget mutation เป็นส่วนงาน; full auth redesign แยก follow-up
- library pin+hash+MIT notice; ไม่พิมพ์ secrets/endpoint/sheet IDs ลง docs
  ไม่ส่ง meal data ไป third-party export service
- export strings ใช้ typed string เท่านั้น, no user formula/hyperlink object;
  validate control chars/XML อย่างชัดเจนและทดสอบกับ independent parser
- source HTML ใช้ inline event handlers หลายจุด จึงต้อง test quote/text
  injection โดยเฉพาะ item names; hardening ทั้งระบบเกิน scope แยก issue
- range เดือน/ปีเพิ่ม API calls; GAS อ่าน sheet เต็มทุก getMonthData
  จึง cap concurrency/cache immutable responses และวัด latency/volume
  ไม่ตั้งใจเพิ่ม polling/retry ไม่จำกัด; quotaจริงยัง UNRESOLVED
- Excel browser writer ใช้ document memory ไม่ใช่ streaming;
  lazy load ขนาดประมาณ948KB ดิบ; large dataset ต้องวัดบน iPadจริง
- Desktop1440/mobile390/tablet820 ได้ดูใน Chromium mock แล้ว;
  เพิ่ม8คอลัมน์ต้องรักษา horizontal scroll, modal max-height,
  footer actions, search/filter focus และไม่ทำ body overflow
- fonts/icons ถูก block ใน baseline จึงยังไม่รับรอง Thai font metrics
  บน Safari/Excel; CORS/deployment/cloud durability เป็น staging gate

## 5. Alternatives และ risk ownership

เลือก adapter/read projection แทน rewrite Sheets ทั้งหมดเพราะ source ไม่มี
stable IDs และ production unknown; เสนอ persisted metadata เฉพาะ new writes
เลือก range reader แยก calendar เพราะ calendar load mutate prices;
เลือก ExcelJS browser document writer แทนเพิ่ม backend/framework
รายละเอียด library alternatives และ proof อยู่ใน Excel spec

T01 owns menu persistence/identity; T02 owns budget guards/history;
T03 owns categories/legacy; T04 owns report completeness/reconciliation;
T05 owns row math/print; T06 owns workbook; T07 owns cross-path/device QA;
T08 owns backup/deploy compatibility and rollback readiness
ทุก high-risk change ต้องมี baseline counterexample และ no-loss evidence
ตาม [TEST_PLAN.md](TEST_PLAN.md) ก่อนเปลี่ยนสถานะ VERIFIED
