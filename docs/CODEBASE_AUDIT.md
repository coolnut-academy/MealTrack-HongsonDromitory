# MealTrack: Deep Repository Audit

เอกสารนี้เก็บผล audit ก่อนแก้ที่ baseline SHA; ตำแหน่งบรรทัดอ้างรุ่นเดิม
สถานะปัจจุบันหลังพัฒนาดู
[Implementation results](IMPLEMENTATION_RESULTS.md)
และ [progress](../progress.md)

วันที่ตรวจ: 26 พฤศจิกายน 2026 (Asia/Bangkok), โหมด `PLAN_ONLY`

## 1. Baseline และขอบเขตหลักฐาน

- Root: `D:/MealTrack-HongsonDromitory`, branch `main`
- Commit: `57fba445e04d337dd2c6106bd1ba94663eef1e12`
- ก่อนเริ่ม: tracked files สะอาด มีไฟล์ untracked เดิมเพียง
  `MealTrack_Implementation_Prompt.md` ซึ่งเก็บไว้โดยไม่แก้ไข
- อ่านไฟล์คำสั่งครบ 325 บรรทัดด้วย UTF-8 รวม README และ USER_GUIDE
  แล้วตรวจเทียบโค้ด ไม่ใช้คำอธิบายใน README แทนหลักฐาน runtime
- ไม่พบ `AGENTS.md` ใน repository; ไฟล์ระดับผู้ใช้ที่พบเป็นไฟล์ว่าง
- ไม่พบเอกสารแผนเดิมหรือ `docs/` จึงสร้างเอกสารใหม่ตามคำสั่ง
- สำรวจ tracked files ทั้งหมด 18 ไฟล์ และไฟล์คำสั่ง untracked
- ไม่เรียก deployment, Google Sheets หรือ API จริงแม้เป็น read action:
  getter บางตัวสร้าง sheet เมื่อไม่พบ จึงไม่ถือว่าปลอดภัยแบบ read-only

สถานะข้อค้นพบใช้ `VERIFIED`, `SUSPECTED`, `UNRESOLVED` และ
`BUSINESS_DECISION_REQUIRED` เท่านั้น; VERIFIED หมายถึงหลักฐานใน
checkout หรือ sandbox ไม่ใช่การรับรอง production

## 2. Technology stack ที่ตรวจพบ

| ส่วน | สิ่งที่พบ | หลักฐาน |
| --- | --- | --- |
| Frontend | HTML5, classic ES6+ scripts, global objects | E01, E02 |
| CSS | Tailwind Play CDN, custom CSS | E01, E14 |
| Font/icons | Sarabun, Font Awesome 6.5.1 CDN | E01 |
| Backend | Google Apps Script Web App | E10, E11 |
| Storage | Google Sheets และ browser LocalStorage cache | E03–E11 |
| Auth | shared passcode และ local boolean | E02, E10 |
| Transport | HTTP POST JSON, `text/plain;charset=utf-8` | E02 |
| Reports | DOM tables, Blob CSV, browser print | E08, E09 |
| Excel/PDF library | ไม่พบ library สร้าง XLSX หรือ PDF | E01, E08, E09 |
| Testing/build | ไม่พบ package, lockfile, tests หรือ CI | file inventory |

JavaScript ไม่มี `import`/`export` หรือ bundler; ลำดับโหลดท้าย HTML คือ
config → api → ui → calendar → standardPrices → favoriteMenus →
dailyExport → mealModal → stats → app การเพิ่มไฟล์ต้องรักษาลำดับนี้
และไม่สมมติว่า top-level `const` เป็น property ของ `window`

ไม่พบ `.github/`, Pages workflow, `appsscript.json`, `.clasp.json`,
environment example หรือ deployment manifest จึงยืนยัน hosting จริง,
GAS revision, deployment permissions, timezone และ quotas ที่ตั้งไว้ไม่ได้
README ระบุแนวทางเปิด static HTML และ deploy GAS แบบ owner/Anyone;
เป็นคำแนะนำในเอกสาร ไม่ใช่หลักฐานว่า production ตั้งเช่นนั้น

`CONFIG.API_URL` ชี้ GAS Web App แต่ไม่คัดลอก endpoint ลงเอกสาร
ไม่มี session token/role แนบไปกับ mutation ของเดิม `API.call` timeout
35 วินาที retry อีกหนึ่งครั้งหลังหนึ่งวินาที และอ่าน JSON โดยไม่ตรวจ
HTTP status หรือบังคับ `success:true` ที่ transport layer
`text/plain` ลดโอกาสเกิด preflight แต่ไม่พิสูจน์ CORS/redirect จริง

## 3. File และ function inventory

ช่วงบรรทัดทั้งหมดอ้างอิง baseline commit ข้างต้น
E-codes ใช้อ้างอิงร่วมกับเอกสาร requirements, impact และแผนงาน

### E01: หน้าและ entry points

- `index.html:1–57`: metadata, Tailwind config, Sarabun และ icons
- `index.html:71–143`: auth modal รับ passcode → `App.handleLogin`
- `index.html:145–316`: navigation desktop/mobile → modal controllers
- `index.html:319–410`: calendar grid/agenda และ month navigation
- `index.html:413–528`: meal modal และ ingredients input
- `index.html:529–680`: standard prices และ add-item modal
- `index.html:681–966`: stats modal; date input → aggregation;
  category/search → table; CSV button ที่ 954; print button ที่ 959
- `index.html:796–946`: cards/filter/table 7 คอลัมน์ ไม่มี unit price
- `index.html:970–1104`: favorite list และ recipe form modals
- `index.html:1105–1230`: daily export/preview/print containers
- `index.html:1244–1253`: script loading order ไม่มี spreadsheet library
- I/O: form values และ events → global controllers → DOM/print/download
  เกี่ยวข้องทุก REQ; ไม่พบ budget settings หรือ ingredient master แยก

### E02: config, app และ API

- `js/config.js:4–14`: CONFIG รวม `DAILY_BUDGET_RATE:5780`, auth key
  สูตร comment คือ 86×40 + 39×60; ไม่มี persisted budget
- `js/app.js:9–22`: init/warmUp/checkAuthSession; boolean ใน LocalStorage
- `js/app.js:40–83`: handleLogin/logout → API verification → calendar
- `js/api.js:6–39`: warmUp/call, action+payload → parsed JSON/rejection
- `js/api.js:40–51`: verifyPasscode มี fallback credential ใน client
  ไม่เผยแพร่ค่ารหัสผ่านในรายงานนี้
- `js/api.js:52–99`: meal/standard-price API wrappers และ JSON parsing
- `js/api.js:100–123`: favorite read/save/delete wrappers
- Dependencies: CONFIG, fetch, AbortController; consumer คือ controllers
  ทุก REQ และ authorization/persistence regression

### E03: calendar และ meal cache

- `js/calendar.js:4–28`: current year/month, monthData, cache helpers;
  key `meal_cache_${year}_${month}`; JSON ↔ browser cache
- `js/calendar.js:29–90`: loadCalendarView; cache → remote month read →
  merge → save cache → price propagation → favorite prefetch → render
- `js/calendar.js:92–121`: header/changeMonth/resetToCurrentMonth
- `js/calendar.js:122–157`: organizeMonthDataCache; array → date/meal map
  merge เพิ่ม/ทับ แต่ไม่ลบรายการที่หายจาก response;
  `_localSaveTime` ป้องกัน remote ทับ local ที่ใหม่กว่า fetch
- `js/calendar.js:159–204`: loading grid; `205–301`: renderCalendarGrid;
  `303–367`: renderMobileAgendaView อ่านสามมื้อและ lunch alias
- Dependencies: API, UI/ProgressLoader, StandardPrices, Stats, MealModal
  เกี่ยวข้อง REQ-001/002/006 และ cross-period reports

### E04: meal input และ persistence

- `js/mealModal.js:10–100`: openForDate/switchMealTab; clone record
  หรือ default ข้าวสาร 12×40; เปิด record แล้วแทนราคาจาก master เดือนนั้น
- `js/mealModal.js:101–245`: renderIngredientsRows, autocomplete,
  selectAutocompleteItem, updateItemRow, add/remove และ grand total
  รับ item/qty/price → `qty*price` และ `total_cost`
- `js/mealModal.js:246–336`: handleMenuNameInput/selectFavoriteMenu;
  ค้นคลังสูตรทั้งหมดแล้ว copy items พร้อมราคาเดือนที่เลือก
- `js/mealModal.js:337–419`: saveRecord; local COMPLETE/cache/success
  มาก่อน cloud response; จากนั้น prompt เพิ่ม/อัปเดตสูตร
- `js/mealModal.js:420–445`: deleteRecord; ลบ local ก่อน API;
  ไม่ลบสูตรหรือปรับ use_count
- Dependencies: E02/E03/E05/E06/E13; REQ-002/003/004/006

### E05: recipe book และ search

- `js/favoriteMenus.js:6–53`: cache key `meal_favorite_menus_cache`,
  getAll/fetchAll; remote success แทน cache ทั้งชุด
- `js/favoriteMenus.js:54–78`: search; trim/lowercase keyword,
  includes → sort use_count แล้ว score; ไม่มี top-N limit
- `js/favoriteMenus.js:79–128`: save; match name trim/lowercase,
  optimistic cache → API → refetch; คืน success แม้ API ตอบ false
- `js/favoriteMenus.js:129–145`: delete; optimistic remove/refetch
- `js/favoriteMenus.js:152–311`: modal open/render/search/expand;
  filter ก่อน sort use_count/name; ทั้งหมดไม่ใช่เพียง top N
- `js/favoriteMenus.js:312–472`: add/edit form, item CRUD,
  calculateFormTotalCost/saveFormMenu/deleteMenu → FavoriteMenus
- Dependencies: E02/E13 และ E11; REQ-002 และ recipe regression

### E06: monthly standard prices และ metadata

- `js/standardPrices.js:6–105`: defaults 72 รายการ, 4 categories
  จำนวนตามลำดับ gas/fresh/vegetable/dry คือ 1/9/38/24
- `js/standardPrices.js:108–181`: key, mergeWithDefaults/getForMonth;
  match category ด้วยชื่อ, เติม defaults และ clone เดือนก่อนใน cache
- `js/standardPrices.js:182–221`: saveForMonth/fetchRemoteForMonth;
  ทั้งสองเรียก propagatePriceChanges; save ไม่ตรวจ success false
- `js/standardPrices.js:222–312`: searchItems/getItemMeta;
  รับ name+optional period → unit/category/icon; fallback keyword guessing
- `js/standardPrices.js:313–368`: propagatePriceChanges;
  monthly master → prices/items.total/meal.total_cost ใน memory/cache
  ไม่มี API.saveMealRecord ภายใน จึงไม่ใช่ cloud historical migration
- Dependencies: LocalStorage, API, monthData และ renderers;
  REQ-003/004/006 และ historical pricing decision

### E07: pricing UI เป็น ingredient master ที่มีจริง

- `js/standardPrices.js:377–446`: modal open/changeMonth/render;
  remote price sync เกิดเมื่อเปิด/สลับ pricing modal
- `js/standardPrices.js:447–546`: category nav และ list จาก master
- `js/standardPrices.js:547–640`: updateItem/removeItem/add item form;
  category index+item index → edited monthly JSON → E06.saveForMonth
- ไม่พบ bulk import UI; การมีไฟล์ XLSX อ้างอิงไม่ได้แปลว่าระบบ import ได้
- REQ-003/006; ต้องไม่เปลี่ยนชื่อ category แล้วปล่อย merge เติมหมวดเก่า

### E08: stats, aggregation, CSV และ PDF summary

- `js/stats.js:10–95`: open/switchTab/setFilterRange/formatDateISO;
  today/week จาก browser date, week เริ่มอาทิตย์;
  month/year จาก current calendar; inclusive ISO string comparisons
- `js/stats.js:96–199`: category/search renderer; derived cached rows →
  table/footer; % ใช้ total ของทุก aggregated row รวม gas ก่อน filter
- `js/stats.js:200–240`: exportToCSV; date-filtered meal rows +
  cachedAggregatedIngredients ทั้งชุด → BOM CSV → Blob anchor
  filename ใช้ current calendar month ไม่ใช่ custom report range
- `js/stats.js:241–255`: printReport → body class → window.print
- `js/stats.js:258–398`: calculateAndRenderStats;
  monthData → budget/meal totals/ingredientMap/cards/table cache
  key คือ item name เท่านั้น; qty>0; `Number(total)||qty*price`;
  unit/category จาก getItemMeta โดยไม่ส่ง record year/month
- งบ = จำนวนวันที่มี record × DAILY_BUDGET_RATE ไม่ใช่ทุกวันในช่วง
  ไม่กรอง status DRAFT/COMPLETE; ไม่มี API สำหรับดึงทั้งช่วงใน Stats
- REQ-001/003/004/005/006; ไม่พบ separate dashboard engine

### E09: daily official PDF/preview

- `js/dailyExport.js:14–99`: bahtText/formatFullThaiDate
- `js/dailyExport.js:100–146`: getDayData; day map → meal costs,
  daily budget/difference; rate 0 ถูก fallback เป็น 5780
- `js/dailyExport.js:147–326`: selector/date navigation/preview cards
- `js/dailyExport.js:327–354`: findItemUnit; monthly lookup แล้ว fallback
- `js/dailyExport.js:355–537`: generateOfficialReportHTML;
  มี price/unit อยู่แล้ว แต่ header งบที่ 454 hardcode 5,780.00
- `js/dailyExport.js:538–666`: exportPDF; isolated iframe และ window.print
- `js/dailyExport.js:667–779`: preview/export current date และ preview modal;
  copy active draft เข้า monthData ได้โดยยังไม่ cloud-save
- REQ-001/004/006; ไม่ใช่ summary table เดียวกับ Stats

### E10: GAS router และ sheets

- `gas/Code.gs:6–54`: doPost action dispatcher → JSON ContentService
  ไม่มีตรวจ session/role ก่อน meal/price/favorite mutation
- `gas/Code.gs:55–75`: doGet health และ verifyPasscode
- `gas/Code.gs:76–95`: getMealRecordsSheet และ header aliases
- `gas/Code.gs:96–156`: getMonthData(year,month) → records array;
  dates ผ่าน Session.getScriptTimeZone เมื่อเป็น Date/ต้อง parse
- `gas/Code.gs:157–232`: saveMealRecord; date+meal_type upsert,
  preserve other columns on update; ไม่มี trigger บันทึก FavoriteMenus
- `gas/Code.gs:233–267`: deleteMealRecord ลบ row แรกที่ตรง key
- `gas/Code.gs:268–323`: pricing sheet getter/read/upsert year+month JSON
- Dependencies: SpreadsheetApp, Utilities, Session, E11;
  REQ-001/002/003/006 ไม่มี LockService/version checks ใน baseline

### E11: GAS recipe store

- `gas/FavoriteMenus.gs:6–27`: handleFavoriteMenus/get-or-create sheet
- `gas/FavoriteMenus.gs:28–49`: getFavoriteMenus → all row objects
- `gas/FavoriteMenus.gs:50–100`: saveFavoriteMenu; match id OR normalized
  name; keep id; increment use_count ทุก save รวม manual edit/retry
  และสร้าง id จาก timestamp; write columns ตามตำแหน่งตายตัว
- `gas/FavoriteMenus.gs:101–116`: deleteFavoriteMenu by id
- Inputs: payload.menu/id; output success/id/data; REQ-002

### E12–E14: reference data, UI และ styles

- E12: `ราคากลาง-ผัก-ผลไม้-เครื่องปรุง-2569.xlsx` เป็น reference workbook
  หนึ่ง worksheet, 190×8 ตาม openpyxl read-only; ส่วนหมวดในไฟล์สอดคล้อง
  defaults: rice/egg อยู่ส่วน dry, gas แยก; ไม่ใช่ production meal data
  ไม่คัดลอกชื่อ/ที่อยู่/รายละเอียดผู้ขายไปยัง export ใหม่
- E13: `js/ui.js:5–95` toast/confirm/modal, `96–256` mobile/sync controls,
  `258–381` ProgressLoader, `396–404` escapeHtml;
  showConfirmToast ที่ 38–78 timeout 10,000 ms และ callback ไม่ await
- E14: `css/styles.css:1–78` tokens/components;
  `79–91` keyframes มี closing brace หายหลัง fadeIn;
  `113–123` responsive, `194–316` intended print CSS,
  `318–343` autocomplete อยู่หลัง syntax defect
- Asset: `Hs_logo_mid.png` ใช้ใน header/report ไม่พบ asset pipeline
- README/USER_GUIDE อธิบาย workflows แต่ไม่มี test/deploy manifests

## 4. Architecture และ data flows

```mermaid
flowchart LR
  Browser[Static HTML and classic JS] --> API[HTTP action wrapper]
  Browser <--> Cache[LocalStorage and memory]
  API --> GAS[GAS doPost router]
  GAS <--> Sheets[Google Sheets]
  Browser --> CSV[Blob CSV download]
  Browser --> Print[DOM or iframe print to PDF]
  Browser -. proposed .-> XLSX[Browser OOXML workbook]
```

### Meal → persistent data → popular menus

```mermaid
flowchart TD
  Input[MealModal input] --> Local[monthData and local cache]
  Local --> Save[save_meal_record]
  Save --> MealSheet[MealRecords date and meal key]
  Save --> Prompt[Optional recipe confirmation]
  Prompt -->|confirm only| FavSave[FavoriteMenus.save]
  FavSave --> FavSheet[FavoriteMenus sheet]
  FavSheet --> Fetch[fetchAll replaces recipe cache]
  Fetch --> Search[Search and recipe reuse]
  MealSheet -. no automatic index in baseline .-> Search
```

### Budget → summary/daily report

```mermaid
flowchart LR
  Rate[CONFIG daily rate 5780] --> Stats[recorded days times rate]
  Records[monthData in date range] --> Stats
  Rate --> Day[getDayData allocatedBudget]
  Day --> Preview[Daily preview cards]
  Hardcode[5780 literal] --> Official[Official daily HTML header]
  Stats --> Summary[Stats budget card and print]
```

### Ingredient/price/category → aggregation → outputs

```mermaid
flowchart TD
  Master[Monthly StandardPrices JSON] --> Meta[Unit category metadata]
  Master --> Reprice[Propagate on calendar load or price update]
  Sheet[MealRecords saved items and amounts] --> Memory[monthData]
  Reprice --> Memory
  Memory --> Agg[Stats name-only aggregation]
  Meta --> Agg
  Agg --> UI[Filtered seven-column table]
  Agg --> CSV[All cached ingredient rows in CSV]
  UI --> PDF[Stats browser print]
  Memory --> Daily[Daily PDF individual unit prices]
  Agg -. planned canonical model .-> Excel[Styled XLSX]
```

## 5. Data model และ Source of Truth

- `MealRecords`: Date, MealType, MenuName, ItemsJSON, TotalCost, Status
  โดย header aliases รองรับ snake_case ด้วย; logical key date+meal_type
  ไม่มี stable meal ID, revision, transaction หรือ timestamp ที่ server บังคับ
- items ที่ UI สร้างปกติคือ `{item,qty,price,total}` ไม่มี mandatory
  unit/category/id snapshot; arbitrary JSON ที่เก็บอาจมี field เพิ่ม
  ห้ามสรุปว่า production ไม่มี unit จากการดู producer เพียงอย่างเดียว
- `StandardPrices`: year, month, data, updated_at;
  data คือ categories[{name,icon,items[{name,unit,price}]}]
  ไม่มี stable ingredient/category ID ใน baseline
- `FavoriteMenus`: id,name,items,total_cost,updated_at,use_count;
  เป็นคลังสูตร persistent แยก ไม่ใช่ projection จาก MealRecords
  use_count คือจำนวนการ save สูตร ไม่ใช่จำนวนมื้อที่ยังคงอยู่
- Sheets เป็น durable source ตาม code intent; memory/LocalStorage เป็น
  working state/cache แต่เก็บข้อมูลที่ cloud-save ไม่สำเร็จได้ด้วย
  จึงห้ามล้าง cache ทิ้งก่อนสำรองและเทียบ pending/local-only records
- Derived: aggregated rows, cards, displayed percentages/budgets;
  cache ไม่มี TTL/version และไม่มี durable outbox
- Historical amount อยู่ใน row.price/total และ rec.total_cost;
  ไม่มี immutable audit snapshot รับประกัน และ load propagation เปลี่ยน
  memory/cache ทำให้แสดงต่างจากค่าที่อ่านจาก cloud ได้
- วันที่ ISO ค.ศ.; UI แสดง พ.ศ.+543; browser timezone กับ GAS script
  timezone ยังยืนยันว่าตรง Asia/Bangkok ไม่ได้
- เงินเป็น JS Number ไม่มี decimal policy ที่บันทึกไว้;
  UI money 2 decimals, qty สูงสุด 2 ใน Stats; ไม่มี tax/discount/conversion
  module ที่พบ; ไม่อ้างว่าข้อมูลจริงไม่มีกรณีเหล่านี้
- Duplication: price/meta lookup หลายที่; daily/stat cost fallback ต่างกัน;
  literal budget ซ้ำ; lunch alias มีทั้ง มื้อเที่ยง/มื้อกลางวัน

## 6. Findings และระดับความมั่นใจ

| ID | REQ | สถานะ | ข้อค้นพบย่อ |
| --- | --- | --- | --- |
| F01 | 001 | VERIFIED | hardcoded daily rate ไม่มี settings |
| F02 | 001 | VERIFIED | daily PDF budget literal และ zero fallback |
| F03 | 002 | VERIFIED | recipe creation ขึ้นกับ timed confirmation |
| F04 | 002 | VERIFIED | optimistic/failure path รายงาน success เท็จ |
| F05 | 002 | VERIFIED | search ทั้งคลัง ไม่มี top-N restriction |
| F06 | 003 | VERIFIED | stored category ต่างจาก report filter |
| F07 | 004 | VERIFIED | name-only group, ไม่มี unit-price column |
| F08 | 005 | VERIFIED | CSV จริง มีสองชุดข้อมูล ไม่ใช่ XLSX |
| F09 | 006 | VERIFIED | price propagation เปลี่ยน historical cache |
| F10 | 006 | VERIFIED | Stats อาศัย cache ที่อาจขาดเดือน/มี stale row |
| F11 | 005,006 | VERIFIED | CSS parse ทำ print rules หาย |
| F12 | All | VERIFIED | ไม่มี server role/session guard ของเดิม |

F03 เป็นสาเหตุที่ reproduce ได้จาก checkout ไม่ใช่การยืนยันว่าคลิปจริง
เกิดจากการไม่กด toast เพราะไม่ได้รับวิดีโอหรือภาพต้นฉบับ
ปัญหา async race เมื่อสลับมื้อ/เดือนระหว่าง await เป็น `SUSPECTED`;
exact production root cause, deployment mismatch และข้อมูลเสียจริง
เป็น `UNRESOLVED` ไม่ใช้ข้อสันนิษฐานเหล่านี้แทนหลักฐาน

mapping ไข่ไก่/processed foods, ความหมายงบจัดสรร และนโยบาย reprice
เป็น `BUSINESS_DECISION_REQUIRED` ตาม decision register ใน requirements

## 7. Baseline ที่ทำจริงและข้อจำกัด

- Parse JS ทั้ง 10 และ GAS ทั้ง 2 ด้วย Node VM: PASS ด้าน syntax
  ไม่ได้พิสูจน์ Google service execution
- Chromium 151.0.7922.34 ใช้ HTML/JS/CSS จริง, virtual origin,
  timezone Asia/Bangkok, date 2026-11-26 และ synthetic route mocks
  ไม่มี production request ถูกส่ง; app runtime ไม่มี page error ตอนโหลด
- ข้าวสาร 2×40+3×50 → qty5,total230; budget สองวันที่บันทึก=11560
- save meal เมนูใหม่ก่อนกด toast → search0; กดยืนยัน → search1
- mock favorite API success:false → save คืน true, phantom1;
  refetch ลบ phantom เหลือ0
- ชื่อเดียวหน่วย kg/bag → รวม qty2 unit kg; propagation total7→80;
  server response [] ไม่ลบ stale date ใน merge
- Filter rice แสดงหนึ่งแถว 11.0% ของ730 แต่ CSV ยังรวม gas;
  CSV filename ใช้ current month และมีทั้งสอง sections
- daily rate0 → daily fallback5780 ขณะที่ Stats0;
  เปลี่ยน rate6000 แล้ว official HTML ยังมี5780
- CSSOM พบ print media0; print emulation ยังแสดง main/navigation;
  เป็นหลักฐาน F11 นอกเหนือจากการอ่าน closing brace
- Desktop1440, mobile390, tablet820: ตรวจภาพจริงใน Chromium emulation;
  mobile table452px ใน scroll container330px, body390px;
  tablet table736px/modal788px ใช้ได้แต่ label wrap
  ไม่ใช่ real iPad/Safari และ fonts/icons CDN ถูกตัดออก
- Tailwind URL unversioned เดิมได้ HTTP403 ใน fetch ของ audit;
  ใช้ Play CDN 3.4.17 ที่ดาวน์โหลดสำเร็จแทนใน mock route เท่านั้น
  จึงไม่อ้างว่า visual ตรง production ทุก pixel
- Excel feasibility แบบแยก app: ดูผลจริงและข้อจำกัดใน
  [EXCEL_EXPORT_SPEC.md](EXCEL_EXPORT_SPEC.md)

baseline observations ไม่ใช่ acceptance tests หลังแก้ ทั้งหก REQ
ยังไม่ได้ implement รายละเอียด fixtures/steps/actual อยู่ใน
[TEST_PLAN.md](TEST_PLAN.md)

## 8. Feature coverage และสิ่งที่ยังเข้าถึงไม่ได้

พบ: login/logout, grid/agenda calendar, meal CRUD, recipe CRUD/search,
monthly ingredient master, stats budget/ingredient tabs, date/category/search,
CSV, Stats print และ daily PDF preview/print

ไม่พบ: budget settings UI/API/store, true roles, XLSX writer, test harness,
automated deploy, dedicated dashboard page หรือ unit conversion

ยังยืนยันไม่ได้: production Sheets content/header variants/data volumes,
GAS deployed version/owner/scopes/quotas/timezone/CORS, hosting provider,
browser/device ที่ Admin ใช้จริง และรายละเอียดคลิป/ภาพที่อ้างถึงใน prompt
ไม่ค้น connected account เพื่อเดาว่า spreadsheet ใดเป็น production

การตรวจด้านหน้า/หลังต้องอาศัย approved sanitized snapshot และ staging
ใน implementation; ไม่ใช้ reference price XLSX เป็น production baseline

## 9. เอกสารที่อ่านต่อ

- [Requirement และ decisions](REQUIREMENTS_ANALYSIS.md)
- [Impact และ reuse matrix](IMPACT_ANALYSIS.md)
- [Data compatibility และ rollback](DATA_MIGRATION_PLAN.md)
- [แผนพัฒนาหลัก](../implement_plan.md)
- [สถานะงาน](../progress.md)
