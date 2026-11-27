# MealTrack: Implementation Plan

วันที่ 26 พฤศจิกายน 2026, `IMPLEMENT`
Baseline: `main` @ `57fba445e04d337dd2c6106bd1ba94663eef1e12`
ผู้ใช้อนุมัติให้ลงมือและใช้ค่าแนะนำแล้ว พัฒนาทั้ง 6 REQ ในเครื่องแล้ว
สถานะปัจจุบันดู [progress](progress.md) และ
[ผลทดสอบ](docs/IMPLEMENTATION_RESULTS.md)
T00–T06 ผ่าน local tests; T07/T08 ยังมี staging/device/release gates
ยังไม่มีการ deploy หรือแก้ข้อมูลจริง รายการด้านล่างเป็นแผนและเกณฑ์ตรวจ

## 1. Scope และ architecture ที่ยืนยันแล้ว

พัฒนาแบบ incremental บน HTML/classic JavaScript/Tailwind เดิม,
GAS JSON action API, Google Sheets และ LocalStorage cache
reuse MealModal/FavoriteMenus/StandardPrices/Stats/DailyExport/UI
ไม่มี budget settings/XLSX writer/test framework ใน baseline
ไม่ย้าย framework/backend/database และไม่ rewriteทั้งระบบ

ขอบเขต:6REQ, confirmed menu-save flow, budget settingตามscopeที่ยืนยัน,
สามหมวด+gasexpense, historical-safe canonical reporting,
unitprice column และ styled native Excel; รักษา PDF/calendar/recipesเดิม

นอกขอบเขต:ลบgas,บังคับแก้moneyhistory,สร้างsellerquotationเทียม,
silentphysicalmigration,authredesignเต็มระบบ,bulkimport,deploy/pushจริง
การสั่งIMPLEMENTไม่รวมproduction migration/publish/deploy

## 2. เอกสารอ่านตามลำดับ

1. [CODEBASE_AUDIT](docs/CODEBASE_AUDIT.md):E01–E14,F01–F12,baseline
2. [REQUIREMENTS_ANALYSIS](docs/REQUIREMENTS_ANALYSIS.md):REQ/D01–D06
3. [IMPACT_ANALYSIS](docs/IMPACT_ANALYSIS.md):reuse/exactsymbols/contracts
4. [DATA_MIGRATION_PLAN](docs/DATA_MIGRATION_PLAN.md):no-loss/rollback
5. [EXCEL_EXPORT_SPEC](docs/EXCEL_EXPORT_SPEC.md):workbook/dependencyproof
6. [TEST_PLAN](docs/TEST_PLAN.md):fixtures/cases/baseline
7. [progress](progress.md):task/teststatesและnextaction

## 3. ก่อนเริ่ม IMPLEMENT

ตรวจroot/branch/SHA/statusใหม่และdiffจากbaseline;
ถ้าsymbol/flowเปลี่ยนให้auditเฉพาะpathที่เปลี่ยนก่อนapplyแผน
รักษาuntrackedMealTrack_Implementation_Prompt.mdและงานผู้ใช้
เพิ่มmaintained testsจากbaselineก่อนแก้defectสำคัญ
ใช้syntheticdata/GASstagingที่เจ้าของยืนยัน ไม่ใช้endpointจริงทดลอง
อย่าถือclientauthbooleanเป็นserverpermission

## 4. Phase dependencies

```mermaid
flowchart LR
  T00[Baseline and fixtures] --> T01[Menu persistence]
  T01 --> T02[Budget settings]
  T00 --> T03[Category adapter]
  T02 --> T04[Canonical range reports]
  T03 --> T04
  T04 --> T05[Unit price and print]
  T05 --> T06[Native Excel]
  T01 --> T07[Integration and device QA]
  T06 --> T07
  T07 --> T08[Release readiness]
```

ลำดับทำงานหลัก:T00→T01→T02→T03→T04→T05→T06→T07→T08
dependencygraphอนุญาตทำT03หรือexportersandboxระหว่างรอD01ได้
ห้ามข้ามgateที่กระทบdata correctnessเพื่อเดินตามลำดับอย่างเดียว

## 5. Task specifications

### T00 — Baseline, contracts และ fixture harness

- REQ:001–006; Objective:สร้างหลักฐานก่อนแก้และstaging isolation
- Files/symbols:sourceตามE01–E14;เสนอtests/fixturesและrunnerใหม่;
  docs/TEST_PLAN.md,docs/REQUIREMENTS_ANALYSIS.md,progress.md
- Steps:ตรวจSHA/status;ย้ายBASE-03/05/06/07/08/11/12เป็นmaintained
  reproducerที่failตามexpectedใหม่;เก็บFX-B/M/C/P/R/X;routeblockproduction;
  ทำsanitized schema inventoryและdecision logD01–D06
- Dependencies:คำสั่งIMPLEMENT;stagingaccessเฉพาะtestที่ต้องcloud
- Datachanges:ไม่มี;fixturesเท่านั้น; Risk/complexity:M/M
- Tests:SYNTAX,baselinecases,network deny assertion
- Acceptance:runnerทำซ้ำได้,defectก่อนแก้มีหลักฐาน,production requests0
- Rollback:ถอดtest-onlyfilesที่เพิ่มโดยไม่แตะuserfiles/data
- DoD:baseline/fixtures/decisionsบันทึกพร้อมSHA,testsactualซื่อตรง

### T01 — Menu synchronization, identity และ failure correctness

- REQ:002; Objective:saveมื้อแล้วค้น/reuseเมนูใหม่ได้จริง
- Files/symbols:MealModal.saveRecord/deleteRecord,
  FavoriteMenus.save/delete/fetchAll/search,
  FavoriteMenusModal.saveFormMenu/deleteMenu,
  API.call/saveFavoriteMenu/deleteFavoriteMenu,
  gas/FavoriteMenus.gs.saveFavoriteMenu/deleteFavoriteMenu,
  UI.showConfirmToast เฉพาะ async callbackที่ต้องใช้
- Steps:
  1. เก็บ immutable snapshot ของมื้อก่อน await,แยกpendingจากconfirmed
  2. ตรวจmealres.success;failureไม่saveสูตร/ไม่toastcloud success
  3. เมนูใหม่ที่ meal save สำเร็จให้ upsertทันทีจากvalid actual items;
     สูตรเดิมที่เปลี่ยน itemsยังให้ยืนยันก่อนreplaceตามD02
  4. RecipeAPIfalse/throwคืนfailure,rollback/retainpendingชัดเจน;
     awaitcallbackและrefetchโดยไม่ทำlocalID/nameหลุด
  5. ใช้ trim/lowercase/NFC ร่วมกัน,server id priority+collision check;
     lock find/upsertและpreserve unknown columns/use_count
  6. หยุดblindretryrecipewrites;lostresponse→readback/unknownstate
  7. Searchทั้งคลังและlabelcounterตรงD02;
     optionalold index recoveryมีdry-runแยก ไม่rebuildตอนเปิดหน้า
- Dependencies:T00;D02เฉพาะcount/replacepolicy;nohistorymigrationบังคับ
- Datachanges:recipeupsertที่ควรเกิดหลังmealsave;ไม่rewriteoldmeals
- Risk/complexity:H/H;partial writes ระหว่างสอง storesและconcurrent requests
- Tests:MENU-01–04,REG-01,GASstaging fresh readback
- Acceptance:ผัดกะหล่ำจันทร์เช้าค้นได้หลังsaveไม่ต้องกดtoast,
  ไม่มี phantom record หรือ ID สูญหาย,reload/duplicate/edit/deleteตามsemantics
- Rollback:กลับfrontend/GASคู่เดิม;เก็บสูตรที่สร้างสำเร็จไว้ไม่ลบย้อนหลัง
- DoD:reproducerfailก่อน/passหลัง+staging durability+failure pathผ่าน

### T02 — Effective-date budget settings

- REQ:001,006; Objective:Adminแก้งบได้และhistoryไม่ถูกทับ
- Files/symbols:js/config.js.DAILY_BUDGET_RATEfallback,
  proposedjs/budgetSettings.js.BudgetSettings,
  js/api.jsbudgetwrappers,gas/Code.gs.doPost,
  proposedgas/BudgetSettings.gs,
  Stats.calculateAndRenderStats,
  DailyExport.getDayData/updateSelectorPreview/generateOfficialReportHTML,
  index.htmlbudgetcard/nav/modal/scriptorder
- Steps:
  1. ปิดD01/D06;ถ้ายืนยันdailyใช้effective-date contractในdataplan
  2. Addread-onlygetterdefaultเมื่อไม่มีsheet;validated/guardedwrite,
     revisioncheck/lock;ไม่hardcodecredentialใหม่ในclient
  3. Addmodalใกล้cardพร้อมscope/effectivedate/0validation/feedback
  4. Cacheafterconfirmedwriteและfreshremoteอ่านได้;offline/pendingชัด
  5. Resolverdateเดียวแทนliteral/falsybudgetทุกconsumer;
     sumเฉพาะrecordeddatesและเปลี่ยนheadcountcaptionที่ไม่ตรงข้อมูล
- Dependencies:T00,T01,D01/D06;stagingใหม่ก่อนpersistenttest
- Datachanges:additiveBudgetSettingsเท่านั้น;ไม่แก้mealprices/quantities
- Risk/complexity:H/H;effective history/shared passcode permissions
- Tests:BUD-01–03,REP-02,REG-01
- Acceptance:formหาได้,refresh/freshclientได้ค่า,0ไม่fallback,
  invalid/unauthorizedไม่write,ย้อนหลังตรงscope
- Rollback:กลับcodeversionและเก็บbackup/new settings sheetไว้ไม่drop
- DoD:approved business scope+server validation+staging readback+all consumers

### T03 — Category compatibility และ gas expense projection

- REQ:003,006; Objective:สามหมวดจริงโดยไม่ทำข้อมูลหาย
- Files/symbols:proposedjs/reportData.js.CategoryPolicy,
  StandardPrices.mergeWithDefaults/getForMonth/saveForMonth/getItemMeta,
  searchItems,StandardPricesModalcategory/add/updateflows,
  index.htmlcategorycontrols,Stats.filterIngredientsCategory/cards
- Steps:
  1. Implementpurelegacy→targetadapterและmetadata provenance
  2. Approvedexactmappingของrice/meat/produce/dry/gas;
     generateambiguousreviewlistจากstagingไม่เดาegg/processed
  3. Normalizebeforemerge/defaultcloneป้องกันoldcategoriesกลับมา
  4. MasterUIสามingredientgroups+separateexpensegroup;
     preserve gas legacy JSONและqty/unit/price/totalทุกfield
  5. Round-trip new optional metadataโดยold parserยังอ่านได้
  6. Category-only dry-runไม่เรียกprice propagation;
     testrepeat/hash/count/identity/no-loss
- Dependencies:T00,D03เฉพาะambiguousmapping;
  reader/writerformatต้องผ่านstageก่อนpersistnewformat
- Datachanges:readprojectionก่อน;new metadata แบบ additiveเท่านั้น,
  ไม่ทำ bulk physical migration โดย default
- Risk/complexity:H/H;default merge/category labels/custom data
- Tests:CAT-01–03,MIG-01,REG-01
- Acceptance:riceแยกmeat,gasไม่หาย/ซ้ำ,oldrecordsครบ,reviewauditable
- Rollback:adapterflag/codeกลับเดิม,rawbackupคงเดิม;ไม่ลบnewfieldsทันที
- DoD:approved mapping+round-trip+reconciliationและraw money unchanged

### T04 — Canonical report snapshot และ historical-safe range read

- REQ:001,003,004,006; Objective:รายงานครบช่วงและไม่repriceขณะอ่าน
- Files/symbols:proposedReportData.loadRange/normalizeMeal/
  resolveItemMeta/buildReportSnapshot/selectIngredientRows,
  API.getMonthData/getStandardPrices,
  calculateAndRenderStats/Stats.cachedAggregatedIngredients,
  calendar.organizeMonthDataCache/loadCalendarView,
  StandardPrices.propagatePriceChanges,
  MealModal.switchMealTab,Dailydraftpreviewboundaries
- Steps:
  1. ให้ loader enumerate months,concurrency2,request generation guard,
     server raw cacheแยกจากcalendar drafts,completeness/errorsชัด
  2. Reportsไม่เรียกcalendarload/price propagation;
     normalize/validaterawvaluesพร้อมsourceRefs/reviewdiagnostics
  3. หลังD04ถอดautomatic repricingจากread/openexistingrecord;
     new meal prefillยังใช้master;explicit repricingแยกpreview/confirmation
  4. Group ด้วย identity+unit,compute historical amounts/price basis/percent,
     ingredient/gas/review/item grand/saved meal grandพร้อมdelta
  5. Budget ใช้ resolverT02;cardsใช้approved classificationไม่substringไก่
  6. Calendarrefreshจัดการserver deletionเฉพาะscopeที่โหลดและ
     preserve pending local writes;ไม่clearmonthDataทั้งหมดโดยไม่สำรอง
  7. Renderใช้snapshotเดียวและdraft PDFไม่ทำconfirmed reportปน
- Dependencies:T02,T03,D04/D05ส่วนbusinesspolicies
- Datachanges:readmodel/cacheisolation;ไม่writehistoricalrawrecords
- Risk/complexity:H/H;date range completeness/legacy zero and unit semantics
- Tests:CAT-03,PRICE-02/03,BUD-03,REP-01/02,REG-01
- Acceptance:multi-month ครบ,readไม่mutateprice,scope/diagnosticsตรง,
  stale async replyไม่ทับreportใหม่และไม่มี record สูญหายโดยไม่แจ้ง
- Rollback:กลับreportreader/renderers,cacheversionใหม่เก็บไว้เป็นbackup
- DoD:pure tests+DOM+staging read-only snapshot comparisonผ่าน

### T05 — Unit price UI, footer และ PDF layout

- REQ:004,006; Objective:คอลัมน์ใหม่และตัวเลขทุกoutputตรงกัน
- Files/symbols:Stats.renderIngredientTable/filterIngredientsCategory,
  calculateAndRenderStatsrenderer,index.html865–946,
  css/styles.cssfadeIn/print/scoped table,
  Stats.printReport,DailyExport.getDayData/generateOfficialReportHTML
- Steps:
  1. UnitpriceจากT04rows;8คอลัมน์unit→price→amount,
     weighted note/null state/precisionตามExcelspec
  2. Updatecolspan/header/footer/empty reset;
     quantity footer labelเป็นจำนวนรายการและpercent footerคำนวณตามscope
  3. แก้ CSS missing braceแล้วassertprint mediaกลับมา;
     scoped Stats landscape/thead repeat/overflowโดยdailyยังportrait
  4. รักษาscroll/mobilemodal/actions/stickybehaviorsที่มีจริง;
     dailyprice per itemเดิมไม่เพิ่มcolumnซ้ำ
- Dependencies:T04,D05denominator;T02budget resolver
- Datachanges:ไม่มี;derivedrows/displayเท่านั้น
- Risk/complexity:M/M;CSS parseและprint scopingมีผลวงกว้าง
- Tests:PRICE-01–04,REP-01,REG-01
- Acceptance:ตัวอย่างราคาถูก,historyไม่เปลี่ยน,8columnอ่านได้,
  empty/filterfooterไม่stale,PDFไม่พิมพ์หน้าUIทั้งหน้า
- Rollback:กลับHTML/CSS/rendererคู่เดิมโดยไม่เปลี่ยนstoreddata
- DoD:numeric/DOM/print emulation+manual previewผ่าน

### T06 — Native XLSX exporter

- REQ:004,005,006; Objective:แทนCSVโดยรักษาข้อมูลครบและพร้อมพิมพ์
- Files/symbols:proposedjs/excelExport.js.ExcelExport.download,
  Stats.exportToExcelแทนentryStats.exportToCSV,
  index.html954button/scriptloader,
  proposedstaticvendorExcelJS4.4.0+MITnoticeและtests
- Steps:
  1. ตรวจ vendor provenance/hash/license/advisoriesก่อนเพิ่มdependency
  2. Lazy-load pinned bundleในbrowser;inputimmutable T04 snapshot
  3. สร้าง3sheetsตามspecพร้อมครบmeal/ingredient/gasfields,
     static numeric cells/styles/A4/print titles/freeze/filter
  4. Typed strings/control safety,ไม่มี unintended formulas/externalLinks;
     loading/empty/incomplete/error/repeated click/URL cleanup
  5. เปลี่ยนชื่อปุ่มเดิม+scope captionตามD05;คงPDFfeatures
  6. Browser download→independent parser/ZIP diffกับsnapshot;
     manualExcel/Safariเลื่อนไปT07หากยังไม่มีเครื่อง
- Dependencies:T04,T05,D05;feasibilityผ่านแล้วแต่integrationต้องtestใหม่
- Datachanges:ไม่มีcloudwrite;localworkbookdownloadเท่านั้น
- Risk/complexity:M/H;browsermemory/Safari/fonts/dependencyfootprint
- Tests:XLSX-01–06,PRICE-04,REP-01,REG-01
- Acceptance:OOXMLจริง,fieldsครบ,editabletypes/styles/printถูก,
  valuesตรงscopeและfailureไม่ปลอมsuccess
- Rollback:กลับCSVhandler/buttonและถอดvendorที่ไม่ใช้ออกจากbuild
- DoD:integrationparserchecksผ่านพร้อมartifact,
  manualdevicegateยังไม่ผ่านห้ามmarkoverallVERIFIED

### T07 — Integration, devices และ Admin UAT

- REQ:001–006; Objective:ปิดcross-path/regression/businessacceptance
- Files/symbols:ทุกconsumerE01–E14ที่เปลี่ยน,maintained tests,
  docs/TEST_PLAN.md,USER_GUIDE.md/README.mdเฉพาะbehaviorใหม่,progress.md
- Steps:ทดสอบ fixture matrix ให้ครบและstaging fresh readbacks;
  UI/Excel/PDF reconciliation;viewport390/820/1440;
  Excel print preview/iPad Safari บนอุปกรณ์จริง;Admin reviewD01–D06และUAT6REQ;
  ตรวจchangedfiles/credentials/dependencyversionและอัปเดตคู่มือให้ตรงจริง
- Dependencies:T01–T06;staging/Excel/iPadavailability
- Datachanges:stagingfixturesเท่านั้น;ไม่ใช่productionUATwrites
- Risk/complexity:H/M;devicegapและincompletelegacyfacts
- Tests:ทุกacceptanceIDโดยเฉพาะREG-01,REP-01/02,XLSX-05
- Acceptance:allrequiredcasesPASSหรือexplicit release block;
  ไม่มีclaimbrowser/deviceที่ไม่ได้ใช้
- Rollback:revertเฉพาะchangeที่fail/re-testaffectedpaths,
  ยังไม่releaseจนrequiredgateผ่าน
- DoD:evidence pack+Admin business decisions+manual matrixครบ

### T08 — Release readiness และ recovery runbook

- REQ:001–006; Objective:พร้อมให้อนุมัติreleaseโดยข้อมูลไม่เสี่ยงสูญหาย
- Files/symbols:docs/DATA_MIGRATION_PLAN.md,docs/TEST_PLAN.md,
  implement_plan.md,progress.md,frontend/GAS version pairและsheetinventory
- Steps:backup/restoretrialในstaging;adapter/backfilldry-runถ้าจำเป็น;
  reconcilecounts/IDs/units/prices/totals;บันทึกexactfrontendSHA/GASrevision,
  deployedactionscompatibility/timezone/permissionsและrollbackpair;
  เตรียมpost-releaseverificationโดยไม่executeproduction
- Dependencies:T07,D01–D06ปิด,approved sanitized snapshot
- Datachanges:ไม่มีproductionchange;applyจริงมีคำอนุญาตแยก
- Risk/complexity:H/M;old clients/concurrent writes/partial deploy
- Tests:MIG-01,REG-01,readback/reconciliation gates
- Acceptance:restoreoldcodeอ่านได้,rollbackไม่ทับnewer writes,
  มีrelease checklist/evidenceให้reviewได้จริง
- Rollback:ตามdataplansection9;ไม่ใช้gitreset/cleanทำลายงานผู้ใช้
- DoD:runbook และ gatesครบ;stopก่อนpush/deploy/migrateproduction

### T09 — Reference Unit Price & Quotation Totals in Ingredient Reports (REQ-007)

- **REQ**: REQ-007 (Incremental Update — วันที่ 27 พฤศจิกายน 2026)
- **Objective**: แสดงคอลัมน์ **ราคากลางต่อหน่วย (บาท)** จากระบบ `StandardPrices` พร้อม **รวมตามราคากลาง (บาท)** สำหรับจัดทำใบเสนอราคาใน Web UI, PDF (A4) และ Excel (`.xlsx`) โดยแยกและรักษา **รวมบันทึกจริง (บาท)** และประวัติต้นทุนย้อนหลังไว้อย่างครบถ้วน
- **Root Cause (ยืนยันจาก Source Code จริง)**:
  1. `js/reportData.js` (`ReportData.buildReportSnapshot`): คำนวณ `row.unitPrice = row.total / row.qty` จากยอดย้อนหลัง/เฉลี่ยถ่วงน้ำหนัก และใช้ `masters` เฉพาะ fallback unit/category ใน `ReportData.metadata` เท่านั้น ไม่ได้ดึง `item.price` จาก `StandardPrices`
  2. `js/reportData.js` (`ReportData.loadRange`): ไม่ fail-closed เมื่อ `API.getStandardPrices` ล้มเหลว และยังไม่มีตัว resolve ราคากลางตามช่วงเดือน/หน่วยนับ/รายการขาดราคา
  3. `js/stats.js`, `index.html`, `css/styles.css`, `js/excelExport.js`: แสดงเฉพาะ `row.unitPrice` และ `row.total` (บันทึกจริง) จึงไม่ตรงกับราคากลางและยังไม่มีคอลัมน์แยกยอดตามราคากลางกับยอดบันทึกจริง
- **Files & Symbols ที่แก้ไข**:
  - `js/reportData.js`: เพิ่ม `resolveReferencePrice`, `referencePriceText`, `rowNotes`, `summarizeRows`, อัปเดต `unit`, `metadata`, `buildReportSnapshot`, `loadRange`
  - `js/standardPrices.js`: อัปเดตข้อความแจ้งขอบเขตราคากลาง และรีเฟรช `Stats` เมื่อเปิดอยู่หลังบันทึกสำเร็จ
  - `js/mealModal.js`: รักษา `ingredient_id` เมื่อเลือกจาก autocomplete (หากมีใน master)
  - `index.html`: ปรับหัวตารางเป็น 9 คอลัมน์ (`ราคากลางต่อหน่วย (บาท)`, `รวมตามราคากลาง (บาท)`, `รวมบันทึกจริง (บาท)`, `% ของค่าใช้จ่ายจริง`), เพิ่มแถบแจ้งเตือนรายการขาดราคากลาง, อัปเดต footer, ตารางค่าแก๊ส และกล่องสรุปยอดเสนอราคาแยกจากยอดบันทึกจริง
  - `css/styles.css`: ปรับสัดส่วนความกว้าง 9 คอลัมน์ใน `@media print` สำหรับ A4 แนวนอน (`100%`) และ `.report-data-table`
  - `js/stats.js`: แสดงราคากลาง, รวมตามราคากลาง, รวมบันทึกจริง, สถานะขาดราคากลาง/หน่วยไม่ตรง และแถบแจ้งเตือนโดยใช้ helper ร่วมจาก `ReportData`
  - `js/excelExport.js`: ปรับชีต `สรุปวัตถุดิบ` และ `รายละเอียดค่าแก๊ส` เป็น 9 คอลัมน์ตรงกับ UI/PDF ด้วย Numeric Cells จริง และเพิ่มยอดตามราคากลาง/ส่วนต่าง/รายการขาดราคาในชีต `สรุปค่าใช้จ่าย` โดยคงชีต `รายการมื้ออาหาร` และยอดบันทึกจริงเดิม
  - `tests/report.test.cjs`, `tests/browser_qa.py`: เพิ่มการทดสอบครอบคลุม TC-001–TC-013
- **Impact Assessment**:
  - ไม่เปลี่ยน GAS API contract (`get_standard_prices`, `save_standard_prices`, `get_month_data`), ไม่สร้างฐานข้อมูลซ้ำ, ไม่แก้ `MealRecords` ย้อนหลัง
  - คง `row.total` (= `recordedTotal`) และ `row.unitPrice` (= `historicalUnitPrice`) ไว้คู่กับ `row.referenceUnitPrice` และ `row.referenceTotal` เพื่อไม่ให้เกิด Regression ต่อระบบงบประมาณ, เมนูยอดฮิต, หมวดหมู่วัตถุดิบ และ Daily PDF
  - ไม่ Deploy หรือแก้ข้อมูล Production
- **Steps**:
  1. เพิ่ม pure logic ใน `ReportData` สำหรับจับคู่ราคากลางด้วย `ingredient_id`/ชื่อ+หน่วย, จัดการกรณีขาดราคากลาง/หน่วยไม่ตรง/หลายเดือน และคำนวณ `referenceTotal` + `summarizeRows` + fail-closed `loadRange`
  2. อัปเดต `index.html`, `css/styles.css`, `js/stats.js`, `js/standardPrices.js`, `js/mealModal.js` ให้ใช้ shared helpers จาก `ReportData`
  3. อัปเดต `js/excelExport.js` ให้ใช้ shared helpers จาก `ReportData` และรักษา OOXML/style/A4/security
  4. เพิ่มและรัน Unit Tests (`npm test`), Browser/Excel/PDF Tests (`npm run test:browser`), ตรวจภาพ PDF/Viewport และตรวจ Regression ทั้ง REQ-001–007
  5. อัปเดต `progress.md`, `docs/IMPLEMENTATION_RESULTS.md`, `docs/EXCEL_EXPORT_SPEC.md`, `docs/TEST_PLAN.md`, `USER_GUIDE.md`
- **Acceptance**: ผ่าน TC-001 ถึง TC-013 พร้อมหลักฐานการรันจริง และรักษาข้อจำกัด staging/device gate อย่างซื่อตรง
- **Rollback**: คืนไฟล์ JS/HTML/CSS ของ T09 กลับรุ่นก่อนหน้าโดยไม่กระทบข้อมูล Google Sheets หรือ LocalStorage เดิม

## 6. Decision gates ที่ใช้ในช่วงวางแผน

D01–D06 ได้รับอนุมัติให้ใช้ค่าแนะนำแล้วด้วยคำสั่งให้ลงมือ
ตารางนี้เก็บเหตุผลและ dependency เดิม ไม่ใช่รายการรอคำตอบปัจจุบัน

| Decision | Blocks | เดินต่อได้ระหว่างรอ |
| --- | --- | --- |
| D01 budget meaning | T02 schema/semantics | T01,T03,export sandbox |
| D02 recipe/count | T01 policy/backfill | failure/identity fixes |
| D03 ambiguity | ambiguous mapping/UAT | known mapping/adapter |
| D04 historical price | T04 reprice changes | pure snapshot/loader |
| D05 scope/percent/gas | final T05/T06 contract | serializer feasibility |
| D06 shared admin | T02 auth boundary | other read-model work |

ผู้พัฒนาเลือกtechnicalimplementationตามหลักฐาน;
ไม่ให้Adminเลือกlibrary/APIformat แต่ให้ยืนยันbusinessmeaningเท่านั้น
รายละเอียดdefaultและreasonอยู่requirementsdecisionregister

## 7. Definition of Done และ stop condition

แต่ละtaskต้องupdateprogressแยกimplementation/teststatus;
NOT_STARTED→IN_PROGRESS→IMPLEMENTED→TESTED→VERIFIEDเมื่อมีหลักฐานจริง
BLOCKEDเฉพาะdependencyที่ขาดพร้อมnextstep ไม่ปิดงานทั้งระบบโดยไม่จำเป็น

ก่อนจบimplementation:requiredtestsPASS,independentworkbookparser,
realExcel/iPadgate,reconciliation/backup restore,
Markdownchecker+links,gitdiffreviewและfrontend/GAS compatibilityครบ
productionยังต้องอนุญาตแยก

เกณฑ์ของรอบ PLAN_ONLY ที่จบไปแล้ว:เอกสาร8ไฟล์ครบและตรวจแล้ว,
Application Source Code/realdata/dependenciesในrepoไม่เปลี่ยน,
progressไม่อ้างว่า6REQทำเสร็จ;หยุดรอคำสั่งIMPLEMENT
