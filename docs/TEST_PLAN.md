# MealTrack: Test Plan and Baseline Evidence

วันที่ 26 พฤศจิกายน 2026, baseline และแผนเดิมจากรอบ `PLAN_ONLY`
Baseline commit `57fba445e04d337dd2c6106bd1ba94663eef1e12`

หลังผู้ใช้สั่งให้ลงมือ มี maintained tests ใน tests/ แล้ว
ผลล่าสุดหลัง REQ-007 + Audit Fixes (27 พ.ย. 2026): Node `npm test` **47 PASS, 0 FAIL**
(รวม `tests/report.test.cjs`, `tests/excel.test.cjs`, `tests/regressions.test.cjs`, `tests/gas.test.cjs`)
และ Headless Chrome E2E QA (TC-001–TC-013 + Audit fixes, ดาวน์โหลด `.xlsx` จริง, พิมพ์ A4 PDF จริง) **12 PASS, 0 FAIL**
ดู [ผลพัฒนาและ acceptance matrix](IMPLEMENTATION_RESULTS.md)
หัวข้อ 1–3 เป็นหลักฐาน baseline ก่อนแก้ ไม่ใช่ผลของรุ่นใหม่

## 1. Environment และขอบเขตการตรวจจริง

Repository ไม่มี test framework/package scripts/Markdown lint config
ตรวจโดย Node26.3.1, Python3.14.6, Playwright Chromium151.0.7922.34,
openpyxl และ browser route mocks; ไม่ติดตั้ง dependency ลง repository
ไม่เรียก production API/Google Sheets และไม่รัน deployment

temporary runner/output อยู่ที่ `%TEMP%/mealtrack-plan-20261126/`:
syntax.cjs, baseline.py, baseline-results.json, baseline.csv,
desktop/mobile/tablet.png, gas_probe.cjs, excel_probe.py,
excel-results.json, feasibility.xlsx และ sandbox node_modules
ไฟล์เหล่านี้อาจถูกระบบล้าง หลักฐานถาวรคือขั้นตอน/fixtures/ผลในเอกสารนี้
T00 ต้องย้าย meaningful reproducers เป็น maintained tests เมื่อ IMPLEMENT
ไม่ถือ temporary sandbox เป็น production test suite

browser route หลักโหลด source จาก virtual origin mealtrack.test,
fulfill GAS URL ด้วย in-memory responses และ abort external requests อื่น
dateติดตั้ง2026-11-26 timezone Asia/Bangkok;
Tailwind unversioned fetch403 จึงใช้ downloaded Play CDN3.4.17 แทน
fonts/icons ถูก block จึงจำกัดความแม่นยำของ visual/print typography

## 2. Baseline tests ที่รันแล้ว

ทุก BASE/GAS/FEAS เป็น observational check ที่ PASS เมื่อยืนยันพฤติกรรม
ตาม actual ได้ ไม่ใช่การบอกว่าข้อบกพร่องถูกแก้ หรือ feature acceptanceผ่าน
actual ด้านล่างคือค่าที่รันได้ ไม่ใช่ expected ของ implementation ใหม่

| ID | Actual observation | Result |
| --- | --- | --- |
| SYNTAX | JS10+GAS2 parse ผ่าน Node VM | PASS |
| BASE-01 | app scripts10, pageErrors0 | PASS |
| BASE-02 | rice qty5,total230; budget11560 | PASS |
| BASE-03 | meal save แล้ว search0,prompt1 | PASS |
| BASE-04 | กดยืนยัน toast แล้ว search1 | PASS |
| BASE-05 | API false แต่ save true,phantom1→0หลังrefetch | PASS |
| BASE-06 | ชื่อเดียว kg/ถุง ถูกบวกเป็น qty2,unitkg,total7 | PASS |
| BASE-07 | propagate เปลี่ยน total7→80 | PASS |
| BASE-08 | server[] ยังเหลือ stale date2026-11-23 | PASS |
| BASE-09 | filterเห็น1จาก2แถว; rice80/730=11.0% | PASS |
| BASE-10 | CSVยังมี gasและสองsections,current-month filename | PASS |
| BASE-11 | rate0:daily5780/stats0; HTMLยัง5780เมื่อrate6000 | PASS |
| BASE-12 | CSSOMมีprint media0 | PASS |
| BASE-13 | print emulation ยังมี main flex/modal flex | PASS |
| GAS-01/02 | normalized upsertได้1row,use_count2หลังสองsave | PASS |
| FEAS-01 | browser XLSX+independent parserตามExcel spec | PASS |

BASE-03/04 ใช้มื้อเช้าวันจันทร์2026-11-23 ชื่อผัดกะหล่ำ itemsจริงสังเคราะห์
ผัดกะหล่ำก่อนกดยืนยันไม่พบเป็น defect reproducer ที่ต้องเปลี่ยน expected
เมื่อ T01 เสร็จ ไม่ใช้การกดยืนยัน toast เป็น acceptance หลังแก้

Visual checks จริงใน Chromium viewport:

| Mode | Viewport | Modal | Table/scroll container |
| --- | --- | --- | --- |
| Desktop | 1440×1000 | 1024px | 972/972px |
| Mobile | 390×844 | 374px | 452/330px |
| Tablet | 820×1180 | 788px | 736/736px |

ตรวจภาพแล้ว mobileใช้ scroll ภายใน; tablet long labels wrap;
desktopภาพแรก captureระหว่าง animation จึงไม่ใช้ตัดสินopacityสุดท้าย
print CSS parse failureยืนยันด้วย CSSOM+media emulation ไม่ใช้ภาพอย่างเดียว
ไม่มี Excel desktop, physical print preview หรือ real iPad/Safari test

## 3. ทำซ้ำ baseline อย่างปลอดภัย

Syntax ไม่ execute application/network และไม่โหลด secretsลงรายงาน:

```javascript
const fs = require('node:fs');
const vm = require('node:vm');
for (const dir of ['js', 'gas']) {
  for (const file of fs.readdirSync(dir)) {
    if (/\.(js|gs)$/.test(file)) {
      const source = fs.readFileSync(`${dir}/${file}`, 'utf8');
      new vm.Script(source, { filename: `${dir}/${file}` });
    }
  }
}
```

Browser reproduction recipe สำหรับ BASE-01–13:

1. สร้าง fresh browser context timezone Asia/Bangkok; routeทุกrequestก่อนgoto
2. virtual app origin fulfillเฉพาะไฟล์ภายใน root; route GAS POST parseaction
   แล้วตอบ ping/get_month_data/get_favorite_menus/save mocks เท่านั้น
   ไม่ใช้ route.continue สำหรับ GAS; abortสิ่งที่ไม่อยู่ allowlist
3. set synthetic auth boolean เพื่อเข้า UI; ไม่ทดสอบ/เผยจริง passcode
4. BASE-02 set monthDataเป็น23/24พ.ย. itemsrice2×40และ3×50;
   Stats.openModal('ingredients')แล้วอ่าน cached rowsและbudget card
5. BASE-03 set FavoriteMenus cache[]; MealModal.openForDate('2026-11-23');
   ชื่อผัดกะหล่ำ/itemกะหล่ำปลี1×40; awaitsaveRecordแต่ไม่clickconfirm;
   ตรวจ FavoriteMenus.search แล้วBASE-04 click .btn-confirmและawaitmocksave
6. BASE-05 patch API.saveFavoriteMenuเฉพาะในpage memoryให้ตอบfalse;
   saveชื่อRejected sandboxแล้วอ่าน return/cache; remotegetตอบ[]หรือ
   confirmed favoritesเดิมและตรวจหลังfetchAll
7. BASE-06 setชื่อข้าวสารสองitem qty1 unitkg/ถุง amount2/5;
   calculateAndRenderStatsแล้วตรวจรวมผิด; BASE-07 propagate masterprice40
8. BASE-08 monthData{}; organizeMonthDataCacheหนึ่งrecordแล้ว[];
   ตรวจkeyยังเหลือ; ไม่ใช้serverจริง
9. BASE-09 rice2×40+gas1×650; filter rice/meat;
   BASE-10 expect_downloadจากStats.exportToCSVแล้วตรวจ BOM/สองsections/gas
10. BASE-11 patchCONFIG rate0/6000ในmemoryเท่านั้น อ่านdaily/stat/html
11. BASE-12อ่าน local stylesheet.cssRules; BASE-13emulateprintและตรวจ
    computeddisplayของmain/modal; ไม่ส่งงานไปprinter
12. บันทึก request allow/abort counts ต้อง productionRequestsSent=0;
    ปิด contextและตรวจgit diffว่าไม่มีsourceเปลี่ยน

GAS reproducerใช้ Node VMโหลดFavoriteMenus.gsพร้อม fake sheet methods
getDataRange/getValues/appendRow/getRange.setValues/deleteRow
saveชื่อเดียวแบบมี/ไม่มีleading/trailing whitespaceสองครั้ง →row1,count2
ไม่ใช้ SpreadsheetApp จริง; ไม่พิสูจน์ quotas/lock/cloud durability

Excel feasibilityทำ browser bundle writeBuffer→Blob download แล้วใช้
openpyxl+zipfileตรวจตามผลใน[Excel spec](EXCEL_EXPORT_SPEC.md)
ต้องแยก testนี้จาก feature XLSX-01–06หลังintegration

## 4. Test architecture ที่เสนอเมื่อ IMPLEMENT

- Pure normalization/category/budget/aggregation: Node built-in node:test
  หรือ browser-test runnerที่ทีมเลือก โดยไม่ตั้ง frameworkใหม่ทั้งapp
- DOM/network/download/regression: Playwrightผ่านlocal originและroute mocks
  assertionตรงobservables ไม่ให้testคัดลอกสูตรimplementationมาเทียบตัวเอง
- GAS: fake SpreadsheetAppสำหรับvalidation/upsert/failure,
  ตามด้วยstaging deploymentจริงสำหรับreadback/authorization/concurrency
- Workbook: independent openpyxl+ZIP/XMLไม่ใช้ExcelJSอ่านตัวเองเพียงอย่างเดียว
- Manual: Excel desktop/print/iPadSafari และ UATของAdmin
- Production verificationต้องอนุญาตแยกและมีrunbook ไม่ใช้liveทดลองfailure

Fixtures versioned/synthetic ไม่มี credentials/spreadsheet IDs/user data:

- FX-B: rate5780เดิม,rate6000มีผล2026-11-24,rate0วันถัดไป,
  มีrecord23/24/25และวันที่ไม่มีrecord; ทดสอบทุกconsumer
- FX-M: ผัดกะหล่ำ/หลายชื่อมากกว่า30,ชื่อtrim/NFC/rename collision,
  existingrecipeต่างitems,API false/throw/late response,serverrefetch
- FX-C: rice,pork,chicken,produce,egg,processed foods,gas,customunknown,
  oldmaster/defaultsและrenamedtargetJSON,invaliditems
- FX-P: rice771/30840,pork120.5/21690,2×40+3×50,
  price0,total0,missingtotal,qty0,mixed units,0.0001quantity,negativelegacy
- FX-R: ข้ามเดือน/ปี,Sundayweek,local-only/stale/deleted/dual lunch alias,
  savedmeal totalไม่ตรงitemsและmalformedJSON
- FX-X: ข้อมูลFX-P+C,ชื่อไทยยาว,stringsขึ้นต้น=,+,-,@,tab/controlchar,
  emptycomplete range,1000และ10000rows,download/write/load failure

## 5. Acceptance test cases หลัง implementation

case ต่อไปเก็บ preconditions/steps/expected ตามแผนเดิม
Actual/Status อัปเดตตามขอบเขตที่ตรวจได้ในเครื่อง
หาก case ระบุ staging หรืออุปกรณ์จริง ส่วนที่ยังขาดทำให้เป็น BLOCKED
หลักฐานกลางคือ maintained tests และ acceptance matrix ที่ลิงก์ด้านบน

### BUD-01 — บันทึกงบและอ่านกลับ

- REQ:001; Preconditions:stagingและD01/D06ยืนยัน; Fixture:FX-B
- Steps:เปิดformจากcard/mobile,save6000มีผล24พ.ย.,refresh,
  เปิดfreshcontextและอ่านผ่านAPIใหม่ ดูStats/daily/officialPDF
- Expected:บันทึกdurable,consumerค่าเดียว,ก่อน24พ.ย.ยัง5780
- Actual: UI/fresh-context mock readback ผ่าน; รอ GAS staging durability
- Status: `BLOCKED`; Evidence: tests/ และ
  [ผลทดสอบปัจจุบัน](IMPLEMENTATION_RESULTS.md)

### BUD-02 — Validation, failure และสิทธิ์

- REQ:001; Preconditions:budget guardเปิด; Fixture:FX-B+APIerror
- Steps:ส่งblank,negative,text,Infinity,0,สามทศนิยม,wrong/missing passcode,
  stale revision,throwและsuccess:false ทั้งUIและdirectstagingAPI
- Expected:invalidไม่เปลี่ยนstore;0validตามD01;ไม่มีsuccessเท็จ/conflictทับค่า
- Actual: validation/guard/conflict/failure ผ่านใน mocks; รอ direct staging API
- Status: `BLOCKED`; Evidence: tests/ และ
  [ผลทดสอบปัจจุบัน](IMPLEMENTATION_RESULTS.md)

### BUD-03 — History และขอบเขตงบ

- REQ:001,006; Preconditions:มีหลายeffective date; Fixture:FX-B+FX-R
- Steps:รายงานก่อน/คร่อม/หลัง24พ.ย.,วันไม่มีrecord,emptyrangeและrate0
- Expected:รวมrateตามrecorded dates,daily0ไม่fallback,historyไม่ถูกทับ
- Actual: effective dates, history, explicit zero และ daily/report ผ่าน
- Status: `PASS`; Evidence: tests/ และ
  [ผลทดสอบปัจจุบัน](IMPLEMENTATION_RESULTS.md)

### MENU-01 — ผัดกะหล่ำบันทึกแล้วค้นพบ

- REQ:002; Preconditions:emptyrecipe store,cloud mock success; Fixture:FX-M
- Steps:saveเช้าวันจันทร์23พ.ย.โดยไม่กดtoast,search,reuse,refresh/freshcontext
- Expected:พบเมนูใหม่และitems/qtyจริง,ไม่มีprompt gateสำหรับcreation
- Actual: บันทึกมื้อแล้วค้นสูตร/ใช้ซ้ำ/อ่านจาก context ใหม่ผ่าน
- Status: `PASS`; Evidence: tests/ และ
  [ผลทดสอบปัจจุบัน](IMPLEMENTATION_RESULTS.md)

### MENU-02 — Edit/delete/duplicate identity

- REQ:002; Preconditions:existingrecipe+meals; Fixture:FX-M
- Steps:saveซ้ำtrim/NFC,renamebyid,collision,เปลี่ยนส่วนผสมแล้วปฏิเสธ/
  ยืนยันupdate,delete meal/recipeและreload
- Expected:masterไม่ซ้ำ,existingIDคงเดิม,deleteตามD02,recipeไม่ถูกทับเงียบ
- Actual: identity/rename/collision/confirm/delete และ quoted names ผ่าน
- Status: `PASS`; Evidence: tests/ และ
  [ผลทดสอบปัจจุบัน](IMPLEMENTATION_RESULTS.md)

### MENU-03 — Async/cache/partial failure และประวัติ

- REQ:002; Preconditions:controlleddelayedresponses; Fixture:FX-M+FX-R
- Steps:mealfalse/throw,favoritefalse/throw,lostresponse,refetchระหว่างsave,
  สลับมื้อก่อนresponse,oldmealsไม่มีrecipeแล้วdry-runrecovery
- Expected:no phantom/durable recipeจากfailedmeal,recordไม่สลับcontext,
  pending/partialstateชัด,oldrecoveryไม่เดาสูตรและไม่เพิ่มซ้ำ
- Actual: failed meal/favorite, draft, async race และ recovery preview ผ่าน
- Status: `PASS`; Evidence: tests/ และ
  [ผลทดสอบปัจจุบัน](IMPLEMENTATION_RESULTS.md)

### MENU-04 — Search ทุกอันดับและ counter semantics

- REQ:002; Preconditions:D02ยืนยัน; Fixture:FX-Mมากกว่า30recipes
- Steps:ค้นเมนูuse_countต่ำ,manualedit/retry/readbackและdelete meal
- Expected:ค้นได้ครบ,counterไม่เพิ่มจากblindretry,labelตรงความหมายที่ยืนยัน
- Actual: search/count/no-blind-retry ผ่าน local; รอ staging readback
- Status: `BLOCKED`; Evidence: tests/ และ
  [ผลทดสอบปัจจุบัน](IMPLEMENTATION_RESULTS.md)

### CAT-01 — Three categories และ gas

- REQ:003,006; Preconditions:D03approved mapping; Fixture:FX-C
- Steps:เปิดpricingnav/add/search,reportfilters/cards,save/reload/cloneเดือนใหม่
- Expected:riceไม่รวมmeat,สามหมวดหลักตรงกัน,gasexpenseแยกและนับครั้งเดียว
- Actual: pricing UI/adapter/3 groups/gas/save ผ่าน
- Status: `PASS`; Evidence: tests/ และ
  [ผลทดสอบปัจจุบัน](IMPLEMENTATION_RESULTS.md)

### CAT-02 — Legacy และ ambiguity

- REQ:003,006; Preconditions:adapterพร้อม; Fixture:FX-C+malformed/custom
- Steps:อ่านoldJSON/missingmetadata,reviewegg/processed,mappingซ้ำสองรอบ
- Expected:rawrecords/IDs/qty/pricesคงเดิม,reviewครบ,ไม่มีorphan/duplication
- Actual: legacy adapter roundtrip/ambiguous units/input preservation ผ่าน
- Status: `PASS`; Evidence: tests/ และ
  [ผลทดสอบปัจจุบัน](IMPLEMENTATION_RESULTS.md)

### CAT-03 — Reconciliation

- REQ:003,006; Preconditions:complete snapshot; Fixture:FX-C+FX-R
- Steps:คำนวณcategory/gas/review/itemtotal/mealstotalก่อนหลังmapping
- Expected:itemsubtotalsรวมครบ,gasไม่ซ้ำ,meal/itemdeltaเปิดเผยและไม่ปรับเงินกลบ
- Actual: canonical totals/gas once/reconciliation ผ่าน
- Status: `PASS`; Evidence: tests/ และ
  [ผลทดสอบปัจจุบัน](IMPLEMENTATION_RESULTS.md)

### PRICE-01 — ตัวอย่าง Admin

- REQ:004; Preconditions:canonicalrowsพร้อม; Fixture:FX-Pสองรายการแรก
- Steps:สร้างsnapshotดูUI/Excel/StatsPDF
- Expected:771/30840→40;120.5/21690→180;คอลัมน์ระหว่างunitกับamount
- Actual: ตัวอย่าง 771/30840 และ 120.5/21690 ผ่าน
- Status: `PASS`; Evidence: tests/ และ
  [ผลทดสอบปัจจุบัน](IMPLEMENTATION_RESULTS.md)

### PRICE-02 — หลายราคา

- REQ:004; Preconditions:สองrecordsหน่วยเดียว; Fixture:FX-P2×40+3×50
- Steps:รวมช่วงสองวันที่เลือกและexport
- Expected:qty5,total230,price46และaverage note;ไม่ใช้(40+50)/2
- Actual: weighted 5/230/46 ผ่านทั้ง UI และ workbook
- Status: `PASS`; Evidence: tests/ และ
  [ผลทดสอบปัจจุบัน](IMPLEMENTATION_RESULTS.md)

### PRICE-03 — Edge cases และ precision

- REQ:004; Preconditions:D04pricecontract; Fixture:FX-Pedges
- Steps:zero/missing/negative/mixed unit/nonfinite/longdecimal/roundingcases
- Expected:ไม่หาร0/NaN/Infinity,total0ยัง0,unknownnull,หน่วยต่างแยก,
  savedmoneyไม่เปลี่ยนและlegacynegativeไม่ถูกทิ้ง
- Actual: zero/missing/negative/mixed units/precision ผ่าน
- Status: `PASS`; Evidence: tests/ และ
  [ผลทดสอบปัจจุบัน](IMPLEMENTATION_RESULTS.md)

### PRICE-04 — UI/workbook parity

- REQ:004,006; Preconditions:scopeเดียวกัน; Fixture:FX-P+C+R
- Steps:เทียบrows/valuesก่อนformatกับparsedworkbookสำหรับrange/filter
- Expected:price/quantity/unit/totalตรงsnapshot,scopecaptionตรงD05
- Actual: independent workbook เทียบ canonical/UI/scope ผ่าน
- Status: `PASS`; Evidence: tests/ และ
  [ผลทดสอบปัจจุบัน](IMPLEMENTATION_RESULTS.md)

### XLSX-01 — Native file integrity

- REQ:005; Preconditions:integratedbutton/library; Fixture:FX-X
- Steps:คลิกdownloadจริง,ตรวจMIME/ZIP/ContentTypes/relations,openpyxlload
- Expected:OOXMLไม่ใช่CSV/HTMLrename,parserไม่error
- Actual: actual download และ openpyxl/ZIP/XML ผ่าน
- Status: `PASS`; Evidence: tests/ และ
  [ผลทดสอบปัจจุบัน](IMPLEMENTATION_RESULTS.md)

### XLSX-02 — Types/styles/Thai และ column contract

- REQ:004,005; Preconditions:completeworkbook; Fixture:FX-X+FX-P
- Steps:independentparserตรวจcells/types/values/numfmt/fill/fonts/borders/
  merges/sheetsและtotals;แก้numericcellในExcelได้
- Expected:numericจริง,Thaiครบ,priceคอลัมน์F,ไม่merge/protectdatarows
- Actual: types/styles/Thai/numfmt ผ่าน parser; รอแก้/save ใน Excel จริง
- Status: `BLOCKED`; Evidence: tests/ และ
  [ผลทดสอบปัจจุบัน](IMPLEMENTATION_RESULTS.md)

### XLSX-03 — Scope, retention และ failure

- REQ:005,006; Preconditions:download/loaderfaultmocks; Fixture:FX-X+FX-R
- Steps:datecustom/category/search,empty/long/1000/10000rows,partialmonth,
  load/writefailure,กดซ้ำ,เปลี่ยนfilterระหว่างสร้าง
- Expected:legacy meal/ingredient/gas fieldsครบ,scopeชัด,emptyfeedback,
  incompleteไม่ปลอมว่าครบ,ไม่มี corrupt file หรือ false success,UIคืนstate
- Actual: scope/10k/empty/partial/load/write/repeat-click failures ผ่าน
- Status: `PASS`; Evidence: tests/ และ
  [ผลทดสอบปัจจุบัน](IMPLEMENTATION_RESULTS.md)

### XLSX-04 — Print metadata

- REQ:005; Preconditions:generatedfile; Fixture:FX-Xหลายหน้า
- Steps:ตรวจXML/definednames/pageSetup/margins/freeze/filterranges
- Expected:A4,landscape,width1/height0,areaครบ,repeatheaderถูก,
  autofilterไม่รวมsubtotalและgasdetailsที่ข้ามหน้ามีheaderเหมาะสม
- Actual: A4/repeat/freeze/filter/print area metadata ผ่าน
- Status: `PASS`; Evidence: tests/ และ
  [ผลทดสอบปัจจุบัน](IMPLEMENTATION_RESULTS.md)

### XLSX-05 — Real Excel และ iPad/Safari

- REQ:005; Preconditions:อุปกรณ์จริงและExcel; Fixture:FX-Xหลายหน้า/ชื่อยาว
- Steps:download/openบนSafari iPad,เปิดExceldesktop,printpreviewA4,
  ทดสอบfileedit/saveและThaiheadersหลายหน้า
- Expected:no repair/warning,ข้อความไม่ถูกตัด,ไม่ย่อทั้งเล่มหน้าเดียว,
  usergesture/downloadทำงานจริงและแก้ไขเซลล์ได้
- Actual: WebKit download ผ่าน; ไม่มี Microsoft Excel หรือ iPad จริง
- Status: `BLOCKED`; Evidence: tests/ และ
  [ผลทดสอบปัจจุบัน](IMPLEMENTATION_RESULTS.md)

### XLSX-06 — Formula injection และ external data

- REQ:005; Preconditions:typedstringserializer; Fixture:FX-Xdangeroustext
- Steps:exportชื่อเริ่ม=,+,-,@,tab/controlchars,quotes,newlinesและnegative numeric
- Expected:stringsไม่กลายเป็นformula/hyperlink,ไม่มีexternalLinks/macros,
  numericnegativeยังnumber,XMLถูกต้องและdiagnosticsตรงsanitization
- Actual: typed strings/control cleanup/no formulas/externalLinks/macros ผ่าน
- Status: `PASS`; Evidence: tests/ และ
  [ผลทดสอบปัจจุบัน](IMPLEMENTATION_RESULTS.md)

### REP-01 — Cross-path totals และ PDF

- REQ:003,004,005,006; Preconditions:completeconfirmed snapshot; Fixture:FX-R+C
- Steps:เทียบUI/XLSX/StatsPDFรายแถว/subtotal/%และdailyPDFในวันเดียวกัน;
  ตรวจprint CSSOM/afterprintcleanupและno-datafooter
- Expected:ยอดตรงตามscope/D05,gasไม่ซ้ำ,reviewไม่หาย,ไม่มีstalefooter100%,
  main/navไม่หลุดเข้าพิมพ์,dailyยังportraitและมีper-rowprice
- Actual: UI/XLSX/PDF totals, 4-page print และ draft preservation ผ่าน
- Status: `PASS`; Evidence: tests/ และ
  [ผลทดสอบปัจจุบัน](IMPLEMENTATION_RESULTS.md)

### REP-02 — Range/timezone/cache completeness

- REQ:001,006; Preconditions:multiplemonths+delayedAPI; Fixture:FX-R+FX-B
- Steps:today/Sundayweek/currentmonth/year/customข้ามปีและmidnight,
  boundaryinclusive,invalidrange,remote-deletedrow,slowoldfilterresponse
- Expected:โหลดครบเดือน,ไม่reprice/readไม่write,partialแจ้งชัด,
  ไม่เอาstale/draftdataปนconfirmedtotals,requestใหม่ไม่ถูกผลเก่าทับ
- Actual: range/multiple months/cache/race/Thai timezone ผ่าน
- Status: `PASS`; Evidence: tests/ และ
  [ผลทดสอบปัจจุบัน](IMPLEMENTATION_RESULTS.md)

### REG-01 — Existing workflows และ responsive

- REQ:001–006; Preconditions:stagingและmocksพร้อม; Fixture:FX-M+C+R
- Steps:login/logout,calendargrid/agenda,mealCRUD/lunchaliases,recipeCRUD,
  masterclone/edit/reload,reportsearch/filter,dailyselector/preview/print,
  viewport390/820/1440และrealSafari
- Expected:เดิมใช้งานได้,focus/scroll/modal/footerไม่พัง,failuresไม่successเท็จ
- Actual: local workflows และ 390/820/1440 ผ่าน; รอ staging/real Safari/UAT
- Status: `BLOCKED`; Evidence: tests/ และ
  [ผลทดสอบปัจจุบัน](IMPLEMENTATION_RESULTS.md)

### MIG-01 — Dry-run/repeat/restore/rollback

- REQ:003,006; Preconditions:sanitizedsnapshotและbackup; Fixture:FX-C+R
- Steps:hash/inventoryก่อน,adapterสองรอบ,optionalbackfilldry-run,
  stagingbackup restore,concurrentwriteconflict,rollbackold frontend+GAS
- Expected:rawcount/IDs/qty/unit/price/moneyไม่เปลี่ยน,ไม่มีduplicate,
  ambiguouslistครบ,restoreอ่านด้วยoldcodeได้,newerwriteไม่ถูกทับ
- Actual: fake restore/compatibility/recovery ผ่าน; รอ staging backup/rollback จริง
- Status: `BLOCKED`; Evidence: tests/ และ
  [ผลทดสอบปัจจุบัน](IMPLEMENTATION_RESULTS.md)

## 6. Quality gates และ evidence handling

ก่อน mark task TESTED: testsที่เกี่ยวข้องPASSในlayerที่failureเกิดได้จริง
ก่อน VERIFIED: acceptance+independentreadback/QAและdocumentevidenceครบ
ถ้าไม่มีอุปกรณ์/สิทธิ์stagingให้teststatus BLOCKEDพร้อมเหตุผล
ไม่เอาmockstorage successมาอ้างว่าcloud persistenceผ่าน

Release gates:

1. DecisionD01–D06ที่เกี่ยวข้องปิดหรือมีapproveddefaultชัดเจน
2. Syntax+unit+DOM+GASstaging+reconciliationผ่านตามtask
3. XLSXindependentparserและExcel/iPadmanualผ่าน; PDFเดิมยังผ่าน
4. Backuprestore/dry-run/rollback runbookพร้อม; no pendingdata conflicts
5. Source/dependency/credentialreviewและfrontend/GAS version pairตรง
6. อนุญาตrelease/migrationแยกก่อนลงproduction

Markdown-only gate ของรอบวางแผนเดิม: checkerที่pinในsandboxตรวจ8ไฟล์ที่สร้าง,
localrelative links/requiredsections/REQ-task-testcoverageครบ,
git statusและtrackedblobเท่าbaseline; บันทึกผลจริงในprogressหลังตรวจ
ไม่รันacceptanceทั้งหมดซ้ำโดยไม่มีimplementationใหม่
