"""Run actual static UI against an isolated in-memory cloud. Never contact GAS.

    python tests/browser_qa.py

Requires Playwright + Chromium and openpyxl. Artifacts go to test-results/.
"""
import copy
import datetime
import hashlib
import json
import pathlib
import re
import sys
import urllib.request
import zipfile
import warnings
from urllib.parse import urlparse

from openpyxl import load_workbook
from pypdf import PdfReader  # pyrefly: ignore[missing-import]
import pymupdf as fitz  # pyrefly: ignore[missing-import]
from playwright.sync_api import sync_playwright, expect  # pyrefly: ignore[missing-import]

sys.stdout.reconfigure(encoding="utf-8")
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "test-results"
OUT.mkdir(exist_ok=True)
CSS_JS = OUT / "tailwind-3.4.17.js"
if not CSS_JS.exists():
    request = urllib.request.Request("https://cdn.tailwindcss.com/3.4.17", headers={"User-Agent": "Mozilla/5.0"})
    CSS_JS.write_bytes(urllib.request.urlopen(request, timeout=30).read())

RESULTS = []


def passed(name, details=None):
    RESULTS.append({"test": name, "status": "PASS", "details": details})
    print("PASS", name, json.dumps(details, ensure_ascii=False) if details else "", flush=True)
    (OUT / "browser-results.json").write_text(json.dumps(RESULTS, ensure_ascii=False, indent=2), encoding="utf-8")


class Cloud:
    def __init__(self):
        self.meals = {}
        self.favorites = []
        self.budgets = []
        self.revision = 0
        self.fail = set()
        self.calls = []
        self.month_reads = []
        self.blocked = set()
        self.fail_library = False
        self.prices = {"categories": [
            {"name": "อาหารแห้ง/เครื่องปรุง", "items": [{"name": "ข้าวสาร", "unit": "กิโลกรัม", "price": 40}, {"name": "ไข่ไก่", "unit": "แผง", "price": 140}]},
            {"name": "อาหารสด", "items": [{"name": "หมูแดง", "unit": "กิโลกรัม", "price": 165}]},
            {"name": "ผักสดและผลไม้", "items": [{"name": "กระหล่ำปลี", "unit": "กิโลกรัม", "price": 40}]},
            {"name": "แก๊สหุงต้ม", "items": [{"name": "แก๊สหุงต้ม", "unit": "ถัง", "price": 650}]}
        ]}

    def handle(self, payload):
        action = payload["action"]
        self.calls.append(action)
        if action in self.fail:
            return {"success": False, "message": "การทดสอบจำลอง: ส่งข้อมูลไม่สำเร็จ"}
        if action == "get_month_data":
            self.month_reads.append((int(payload['year']),int(payload['month'])))
            prefix = f"{payload['year']}-{int(payload['month']):02}"
            return {"success": True, "data": copy.deepcopy([m for m in self.meals.values() if m["date"].startswith(prefix)])}
        if action == "save_meal_record":
            record = copy.deepcopy(payload["record"])
            self.meals[(record["date"], record["meal_type"])] = record
        if action == "delete_meal_record":
            self.meals.pop((payload["date"], payload["meal_type"]), None)
        if action == "get_favorite_menus":
            return {"success": True, "data": copy.deepcopy(self.favorites)}
        if action == "save_favorite_menu":
            menu = copy.deepcopy(payload["menu"])
            existing = next((m for m in self.favorites if menu.get("id") and m["id"] == menu["id"] or m["name"].strip().lower() == menu["name"].strip().lower()), None)
            if existing and menu.get("only_if_absent"):
                return {"success": True, "id": existing["id"], "menu": copy.deepcopy(existing)}
            menu["id"] = existing["id"] if existing else f"fixture-favorite-{len(self.favorites) + 1}"
            menu["use_count"] = existing["use_count"] + 1 if existing else 1
            menu["updated_at"] = "2026-11-26T05:00:00.000Z"
            if existing:
                self.favorites.remove(existing)
            self.favorites.append(menu)
            return {"success": True, "id": menu["id"], "menu": copy.deepcopy(menu)}
        if action == "delete_favorite_menu":
            self.favorites = [m for m in self.favorites if m["id"] != payload["id"]]
        if action == "get_budget_settings":
            return {"success": True, "data": {"records": copy.deepcopy(self.budgets), "revision": self.revision}}
        if action == "save_budget_settings":
            if payload.get("passcode") != "fixture-pass":
                return {"success": False, "message": "รหัสผ่านผู้ดูแลไม่ถูกต้อง"}
            if payload.get("expected_revision") != self.revision:
                return {"success": False, "message": "ข้อมูลเปลี่ยน กรุณาเปิดหน้าตั้งค่าใหม่"}
            self.revision += 1
            self.budgets.append({"id": f"b{self.revision}", "daily_rate": payload["daily_rate"], "effective_from": payload["effective_from"], "revision": self.revision})
            return {"success": True, "data": {"records": copy.deepcopy(self.budgets), "revision": self.revision}}
        if action == "get_standard_prices":
            return {"success": True, "data": copy.deepcopy(self.prices)}
        if action == "save_standard_prices":
            self.prices = json.loads(payload["data"])
        if action == "verify_passcode":
            return {"success": payload.get("passcode") == "fixture-pass"}
        return {"success": True}

    def route(self, route):
        url = urlparse(route.request.url)
        if url.hostname == "mealtrack.test":
            if self.fail_library and url.path.startswith('/vendor/'):
                route.fulfill(status=404, body='fixture library failure')
                return
            file = ROOT / (url.path.lstrip("/") or "index.html")
            if file.is_file() and file.resolve().is_relative_to(ROOT):
                route.fulfill(path=str(file))
                return
        if url.hostname == "cdn.tailwindcss.com":
            route.fulfill(body=CSS_JS.read_bytes(), content_type="text/javascript")
            return
        if url.hostname in {"script.google.com", "script.googleusercontent.com"}:
            route.fulfill(json=self.handle(json.loads(route.request.post_data or "{}")))
            return
        self.blocked.add(url.hostname)
        route.abort()


def context(browser, cloud, width=1440, height=1000, timezone='Asia/Bangkok'):
    ctx = browser.new_context(viewport={"width": width, "height": height}, timezone_id=timezone, accept_downloads=True)
    ctx.route("**/*", cloud.route)
    ctx.add_init_script("localStorage.setItem('meal_tracker_auth', 'true')")
    return ctx


def open_page(ctx):
    page = ctx.new_page()
    page.set_default_timeout(15000)
    page.clock.install(time=datetime.datetime(2026, 11, 26, 12, tzinfo=datetime.timezone(datetime.timedelta(hours=7))))
    page.on("dialog", lambda dialog: dialog.accept())
    page.goto("https://mealtrack.test")
    page.wait_for_function("document.getElementById('syncStatusText').textContent.includes('ซิงค์')")
    return page


def fixture_record(date, items, name="รายการทดสอบ"):
    return {"date": date, "meal_type": "มื้อเช้า", "menu_name": name, "items": items, "total_cost": sum(i["total"] for i in items), "status": "COMPLETE"}


def inspect_workbook(path, snapshot):
    assert zipfile.is_zipfile(path)
    with warnings.catch_warnings():
        warnings.simplefilter("error", UserWarning)
        workbook = load_workbook(path, data_only=False)
    assert workbook.sheetnames == ["สรุปวัตถุดิบ", "รายการมื้ออาหาร", "สรุปค่าใช้จ่าย", "รายละเอียดค่าแก๊ส"]
    ws = workbook["สรุปวัตถุดิบ"]
    assert ws["E5"].value == "หน่วยนับ"
    assert ws["F5"].value == "ราคากลางต่อหน่วย (บาท)"
    assert ws["G5"].value == "รวมตามราคากลาง (บาท)"
    assert ws["H5"].value == "รวมบันทึกจริง (บาท)"
    assert ws["I5"].value == "% ของค่าใช้จ่ายจริงทั้งหมด"
    for i, row in enumerate(snapshot["ingredientRows"], 6):
        assert ws.cell(i, 2).value == row["name"].replace("\x01", "")
        if row["referenceUnitPrice"] is not None:
            actual_ref = ws.cell(i, 6).value
            assert abs(actual_ref - row["referenceUnitPrice"]) < 1e-10, (i, "referenceUnitPrice", actual_ref, row["referenceUnitPrice"])
            assert ws.cell(i, 6).data_type == "n"
        else:
            assert isinstance(ws.cell(i, 6).value, str) and "ราคากลาง" in ws.cell(i, 6).value
            assert ws.cell(i, 6).data_type == "s"
        for col, key in [(4, "qty"), (7, "referenceTotal"), (8, "recordedTotal"), (9, "share")]:
            expected = row[key]
            actual = ws.cell(i, col).value
            assert actual == expected or expected is not None and abs(actual - expected) < 1e-10, (i, key, actual, expected)
            if expected is not None:
                assert ws.cell(i, col).data_type == "n"
    assert ws.freeze_panes == "A6"
    assert ws.auto_filter.ref == f"A5:I{5 + len(snapshot['ingredientRows'])}"
    assert ws.page_setup.paperSize == 9
    assert ws.page_setup.orientation == "landscape"
    assert ws.page_setup.fitToWidth == 1 and ws.page_setup.fitToHeight == 0
    assert ws.print_title_rows == "$5:$5"
    assert ws.print_area
    assert ws["A5"].fill.fgColor.rgb == "FF0F4C3A"
    assert ws["F6"].number_format == "#,##0.00"
    assert ws["G6"].number_format == "#,##0.00"
    assert ws["H6"].number_format == "#,##0.00"
    assert ws["I6"].number_format == "0.0%"
    assert ws["A6"].border.bottom.style == "thin"
    assert all(not sheet.protection.sheet for sheet in workbook)
    assert all(cell.data_type != "f" for sheet in workbook for row in sheet for cell in row)
    assert len(workbook._external_links) == 0
    assert workbook["รายการมื้ออาหาร"]["C6"].value.startswith("=HYPERLINK")
    assert workbook["รายการมื้ออาหาร"]["C6"].data_type == "s"
    assert workbook["สรุปค่าใช้จ่าย"]["B9"].value == snapshot["totals"]["gas"]
    assert workbook["สรุปค่าใช้จ่าย"]["B13"].value == snapshot["totals"]["referenceIngredient"]
    assert workbook["สรุปค่าใช้จ่าย"]["B17"].value == snapshot["totals"]["missingReferenceCount"]
    assert workbook["รายละเอียดค่าแก๊ส"]["F6"].value == 650
    assert workbook["รายละเอียดค่าแก๊ส"]["G6"].value == 650
    assert workbook["รายละเอียดค่าแก๊ส"]["H6"].value == 650
    with zipfile.ZipFile(path) as archive:
        assert "[Content_Types].xml" in archive.namelist()
        assert b"_xlnm.Print_Titles" in archive.read("xl/workbook.xml")
    return {"sheets": workbook.sheetnames, "bytes": path.stat().st_size, "sha256": hashlib.sha256(path.read_bytes()).hexdigest()}


with sync_playwright() as playwright:
    cloud = Cloud()
    browser = playwright.chromium.launch()
    ctx = context(browser, cloud)
    page = open_page(ctx)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.evaluate("MealModal.openForDate('2026-11-23')")
    page.locator("#menuNameInput").fill("ผัดกะหล่ำ")
    row = page.locator("#ingredientsTableBody tr").nth(1)
    row.locator("input[type=text]").first.fill("กระหล่ำปลี")
    page.locator("#autocomplete-dropdown-1 > div").first.click()
    row = page.locator("#ingredientsTableBody tr").nth(1)
    row.locator("input[type=number]").first.fill("1.5")
    row.locator("input[type=number]").first.press("Tab")
    page.locator("#mealSaveButton").click()
    expect(page.locator("#mealModal")).to_be_hidden()
    page.wait_for_function("FavoriteMenus.search('ผัดกะหล่ำ').length===1")
    assert len(cloud.favorites) == 1
    assert cloud.meals[("2026-11-23", "มื้อเช้า")]["items"][1]["unit"] == "กิโลกรัม"
    passed("MENU-01 UI: meal save automatically creates recipe")

    page.get_by_role("button", name="เมนูยอดฮิต", exact=True).click()
    page.locator("#favMenuSearchInput").fill("ผัดกะหล่ำ")
    expect(page.locator("#favMenuListContainer")).to_contain_text("ผัดกะหล่ำ")
    page.evaluate("FavoriteMenusModal.close()")
    second = context(browser, cloud)
    independent = open_page(second)
    independent.wait_for_function("FavoriteMenus.search('ผัดกะหล่ำ').length===1")
    passed("MENU-02 UI: fresh browser context reads confirmed recipe")
    second.close()
    page.get_by_role("button", name="เมนูยอดฮิต", exact=True).click()
    page.locator("#favMenuSearchInput").fill("ผัดกะหล่ำ")
    page.get_by_title("แก้ไขสูตรเมนูนี้").first.click()
    original_id = cloud.favorites[0]["id"]
    page.locator("#favMenuFormNameInput").fill("ผัดกะหล่ำ O'Reilly")
    page.get_by_role("button", name="บันทึกสูตรเมนู", exact=True).click()
    expect(page.locator("#favMenuFormModal")).to_be_hidden()
    assert cloud.favorites[0]["id"] == original_id
    assert cloud.favorites[0]["name"] == "ผัดกะหล่ำ O'Reilly"
    page.get_by_title("ลบเมนูนี้ออกจากสูตรยอดฮิต").first.click()
    page.wait_for_function("FavoriteMenus.getAll().length===0")
    assert cloud.favorites == []
    page.get_by_role('button',name='ตรวจหาเมนูจากมื้อเก่า',exact=True).click()
    expect(page.locator('#menuRecoveryList')).to_contain_text('ผัดกะหล่ำ')
    assert cloud.favorites == []
    page.get_by_role('button',name='เก็บสูตรนี้ในเมนูยอดฮิต',exact=True).click()
    page.wait_for_function('MenuRecovery.candidates[0].saved')
    assert len(cloud.favorites)==1 and cloud.favorites[0]['use_count']==1
    page.get_by_role('button',name='เก็บสูตรแล้ว',exact=True).is_disabled()
    page.get_by_role('button',name='ปิดหน้าตรวจเมนูเก่า',exact=True).click()
    assert page.evaluate("document.body.classList.contains('overflow-hidden')")
    passed('MENU-03/MIG-01 UI: historical preview does not write until a recipe is selected')
    page.evaluate("FavoriteMenusModal.close()")
    passed("MENU-02 UI: quoted names, rename by ID and confirmed recipe deletion")

    page.get_by_role("button", name="ตั้งงบประมาณ", exact=True).click()
    expect(page.locator("#budgetSaveButton")).to_be_enabled()
    page.locator("#budgetDailyRate").fill("6000")
    page.locator("#budgetEffectiveDate").fill("2026-11-24")
    page.locator("#budgetPasscode").fill("wrong")
    page.locator("#budgetSaveButton").click()
    expect(page.locator("#budgetSettingsMessage")).to_contain_text("รหัสผ่านผู้ดูแลไม่ถูกต้อง")
    assert cloud.revision == 0
    page.locator("#budgetPasscode").fill("fixture-pass")
    page.locator("#budgetSaveButton").click()
    expect(page.locator("#budgetSettingsModal")).to_be_hidden()
    assert cloud.revision == 1
    assert page.evaluate("BudgetSettings.resolveForDate('2026-11-23')") == 5780
    assert page.evaluate("BudgetSettings.resolveForDate('2026-11-24')") == 6000
    assert page.locator("#budgetPasscode").input_value() == ""
    second = context(browser, cloud)
    independent = open_page(second)
    independent.wait_for_function("BudgetSettings.confirmed")
    assert independent.evaluate("BudgetSettings.resolveForDate('2026-11-24')") == 6000
    second.close()
    passed("BUD-01/02/03 UI: validation, effective date, shared mock readback")
    page.get_by_role("button", name="ตั้งงบประมาณ", exact=True).click()
    expect(page.locator("#budgetSaveButton")).to_be_enabled()
    page.locator("#budgetDailyRate").fill("0")
    page.locator("#budgetEffectiveDate").fill("2026-11-25")
    page.locator("#budgetPasscode").fill("fixture-pass")
    page.locator("#budgetSaveButton").click()
    expect(page.locator("#budgetSettingsModal")).to_be_hidden()
    assert page.evaluate("BudgetSettings.resolveForDate('2026-11-25')") == 0
    assert "0.00" in page.evaluate("DailyExport.generateOfficialReportHTML('2026-11-25')")
    passed("BUD-02 UI: explicit zero budget survives save and daily report")


    cloud.fail.add("save_meal_record")
    page.evaluate("MealModal.openForDate('2026-11-25')")
    page.locator("#menuNameInput").fill("เมนูที่ส่งไม่สำเร็จ")
    page.locator("#mealSaveButton").click()
    page.wait_for_function("!MealModal.saving")
    expect(page.locator("#mealModal")).to_be_visible()
    assert ("2026-11-25", "มื้อเช้า") not in cloud.meals
    assert not any(m["name"] == "เมนูที่ส่งไม่สำเร็จ" for m in cloud.favorites)
    assert page.evaluate("localStorage.getItem('meal_pending_2026-11-25_มื้อเช้า') !== null")
    cloud.fail.clear()
    page.evaluate("MealModal.close()")
    passed("MENU-03 UI: rejected meal stays as draft without phantom recipe")
    page.get_by_role("button", name="ราคากลาง", exact=True).click()
    page.wait_for_function("StandardPricesModal.ready && !StandardPricesModal.saving")
    before_prices = copy.deepcopy(cloud.meals)
    page.evaluate("""async () => {
        const data=StandardPrices.getForMonth(2026,11);
        const cat=data.categories.findIndex(c=>c.id==='rice_dry');
        const item=data.categories[cat].items.findIndex(i=>i.name==='ข้าวสาร');
        await StandardPricesModal.updateItem(cat,item,'price','99');
    }""")
    assert page.evaluate("StandardPrices.searchItems('ข้าวสาร',2026,11).find(i=>i.name==='ข้าวสาร').price") == 99
    assert cloud.meals == before_prices
    cloud.fail.add('save_standard_prices')
    page.evaluate("""async () => {
        const data=StandardPrices.getForMonth(2026,11);
        const cat=data.categories.findIndex(c=>c.id==='rice_dry');
        const item=data.categories[cat].items.findIndex(i=>i.name==='ข้าวสาร');
        await StandardPricesModal.updateItem(cat,item,'price','100');
    }""")
    assert page.evaluate("StandardPrices.searchItems('ข้าวสาร',2026,11).find(i=>i.name==='ข้าวสาร').price") == 99
    cloud.fail.clear()
    page.evaluate("StandardPricesModal.close()")
    passed("CAT-01/REG-01 pricing UI: prospective prices, failed save rollback, no historical writes")


    cloud.meals = {
        ("2026-11-23", "มื้อเช้า"): fixture_record("2026-11-23", [
            {"item": "ข้าวสาร", "qty": 2, "price": 40, "total": 80, "unit": "kg"},
            {"item": "แก๊สหุงต้ม", "qty": 1, "price": 650, "total": 650, "unit": "ถัง"}
        ], '=HYPERLINK("https://invalid.example")'),
        ("2026-11-24", "มื้อเช้า"): fixture_record("2026-11-24", [
            {"item": "ข้าวสาร", "qty": 3, "price": 50, "total": 150, "unit": "กิโลกรัม"},
            {"item": "หมูแดง", "qty": 120.5, "price": 180, "total": 21690, "unit": "กิโลกรัม"},
            {"item": "ไข่ไก่", "qty": 63, "price": 140, "total": 8820, "unit": "แผง"},
            {"item": "+ชื่อทดสอบ", "qty": 2, "price": 10, "total": 20, "unit": "ขวด"},
            {"item": "-ชื่อทดสอบ", "qty": 1, "price": 0, "total": 0, "unit": "ขวด"},
            {"item": "@SUM(1,2)", "qty": 1, "price": 0, "total": 0, "unit": "ขวด"},
            {"item": "\t=1+1", "qty": 1, "price": 0, "total": 0, "unit": "ขวด"},
            {"item": "ชื่อ\x01ทดสอบ", "qty": 1, "price": 0, "total": 0, "unit": "ขวด"}
        ])
    }
    page.get_by_role("button", name="สรุปวัตถุดิบ", exact=True).click()
    expect(page.locator("#statsExcelButton")).to_be_enabled()
    snapshot = page.evaluate("Stats.snapshot")
    assert snapshot["totals"]["budget"] == 11780
    rice = next(row for row in snapshot["rows"] if row["name"] == "ข้าวสาร")
    # Historical average is preserved (46) while reference unit price uses StandardPrices (99 -> 495)
    assert (rice["qty"], rice["total"], rice["unitPrice"]) == (5, 230, 46)
    assert (rice["referenceUnitPrice"], rice["referenceTotal"], rice["recordedTotal"]) == (99, 495, 230)
    pork = next(row for row in snapshot["rows"] if row["name"] == "หมูแดง")
    assert (pork["referenceUnitPrice"], pork["referenceTotal"], pork["recordedTotal"]) == (165, 19882.5, 21690)
    assert snapshot["totals"]["gas"] == 650
    assert snapshot["totals"]["missingReferenceIngredientCount"] == 5
    expect(page.locator("#missingRefPriceAlert")).to_be_visible()
    expect(page.locator("#ingredientStatsTableBody")).to_contain_text("ยังไม่กำหนดราคากลาง")
    assert page.evaluate("document.querySelectorAll('#ingredientStatsTableBody tr')[0].cells.length") == 9
    assert page.evaluate("document.querySelectorAll('#gasStatsTableBody tr').length") == 1
    assert page.evaluate("document.getElementById('statChickenKg').textContent") == "0"
    page.locator("#ing-cat-meat").click()
    expect(page.locator("#ingredientStatsTableBody")).to_contain_text("หมูแดง")
    expect(page.locator("#ingredientStatsTableBody")).not_to_contain_text("ข้าวสาร")
    assert page.locator("#statTotalIngPercent").inner_text() != "100%"
    page.locator("#statsIngredientSearch").fill("ไม่มีชื่อนี้")
    expect(page.locator("#statTotalIngCostSum")).to_have_text("0.00 บาท")
    expect(page.locator("#statTotalIngRefCostSum")).to_have_text("0.00 บาท")
    page.locator("#statsIngredientSearch").fill("")
    page.locator("#ing-cat-all").click()
    passed("CAT-01/03 PRICE-02/04 REP-01 REQ-007 UI: canonical values, reference prices, missing price alert, gas, category and empty footer")

    # REQ-007 TC-001, TC-002, TC-003, TC-004, TC-005, TC-006, TC-007, TC-009 E2E workflow
    req7_backup_prices = copy.deepcopy(cloud.prices)
    req7_backup_meals = copy.deepcopy(cloud.meals)
    cloud.prices = {"categories": [
        {"name": "อาหารสด", "items": [
            {"name": "หมูแดง", "unit": "กิโลกรัม", "price": 180},
            {"name": "หมูบด", "unit": "กิโลกรัม", "price": 180},
            {"name": "ไก่สับ", "unit": "กิโลกรัม", "price": 95}
        ]},
        {"name": "อาหารแห้ง/เครื่องปรุง", "items": [
            {"name": "ข้าวสาร", "unit": "กิโลกรัม", "price": 40}
        ]},
        {"name": "ผักสดและผลไม้", "items": []},
        {"name": "แก๊สหุงต้ม", "items": [{"name": "แก๊สหุงต้ม", "unit": "ถัง", "price": 650}]}
    ]}
    cloud.meals = {
        ("2026-11-23", "มื้อเช้า"): fixture_record("2026-11-23", [
            {"item": "หมูแดง", "qty": 120.5, "price": 165, "total": 19882.5, "unit": "กิโลกรัม"},
            {"item": "หมูบด", "qty": 100, "price": 165, "total": 16500, "unit": "กิโลกรัม"},
            {"item": "ไก่สับ", "qty": 107, "price": 90, "total": 9630, "unit": "กิโลกรัม"},
            {"item": "ข้าวสาร", "qty": 500, "price": 38, "total": 19000, "unit": "กิโลกรัม"}
        ]),
        ("2026-11-24", "มื้อเช้า"): fixture_record("2026-11-24", [
            {"item": "ข้าวสาร", "qty": 271, "price": 42, "total": 11382, "unit": "kg"},
            {"item": "หมูแดง", "qty": 2, "price": 90, "total": 180, "unit": "แพ็ค"},
            {"item": "ซอสพิเศษ", "qty": 3, "price": 50, "total": 150, "unit": "ขวด"}
        ])
    }
    # Put stale price (150) in localStorage to verify TC-007 refresh ignores stale cache
    page.evaluate("localStorage.setItem('std_prices_2026_11', JSON.stringify({categories:[{name:'อาหารสด',items:[{name:'หมูแดง',unit:'กิโลกรัม',price:150}]}]}))")
    page.evaluate("Stats.refresh()")
    expect(page.locator("#statsExcelButton")).to_be_enabled()
    req7_snap = page.evaluate("Stats.snapshot")
    pork_kg = next(r for r in req7_snap["ingredientRows"] if r["name"] == "หมูแดง" and r["unit"] == "กิโลกรัม")
    pork_pack = next(r for r in req7_snap["ingredientRows"] if r["name"] == "หมูแดง" and r["unit"] == "แพ็ค")
    minced = next(r for r in req7_snap["ingredientRows"] if r["name"] == "หมูบด")
    chicken = next(r for r in req7_snap["ingredientRows"] if r["name"] == "ไก่สับ")
    rice_req7 = next(r for r in req7_snap["ingredientRows"] if r["name"] == "ข้าวสาร")
    sauce = next(r for r in req7_snap["ingredientRows"] if r["name"] == "ซอสพิเศษ")
    assert (pork_kg["referenceUnitPrice"], pork_kg["referenceTotal"], pork_kg["recordedTotal"]) == (180, 21690, 19882.5)
    assert (minced["referenceUnitPrice"], minced["referenceTotal"]) == (180, 18000)
    assert (chicken["referenceUnitPrice"], chicken["referenceTotal"]) == (95, 10165)
    assert (rice_req7["qty"], rice_req7["referenceUnitPrice"], rice_req7["referenceTotal"], rice_req7["recordedTotal"]) == (771, 40, 30840, 30382)
    assert pork_pack["referenceUnitPrice"] is None and pork_pack["referencePriceStatus"] == "unit_mismatch"
    assert sauce["referenceUnitPrice"] is None and sauce["referencePriceStatus"] == "missing"
    assert req7_snap["totals"]["referenceIngredient"] == 80695
    assert req7_snap["totals"]["ingredient"] == 76724.5
    expect(page.locator("#ingredientStatsTableBody")).to_contain_text("180.00")
    expect(page.locator("#ingredientStatsTableBody")).to_contain_text("21,690.00")
    expect(page.locator("#ingredientStatsTableBody")).to_contain_text("หน่วยไม่ตรงราคากลาง")
    expect(page.locator("#ingredientStatsTableBody")).to_contain_text("ยังไม่กำหนดราคากลาง")
    expect(page.locator("#missingRefPriceAlert")).to_be_visible()

    # TC-002: Admin updates หมูแดง from 180 -> 190 via StandardPricesModal, then report updates to 190 while recordedTotal stays 19,882.50
    page.evaluate("Stats.closeModal()")
    page.get_by_role("button", name="ราคากลาง", exact=True).click()
    page.wait_for_function("StandardPricesModal.ready && !StandardPricesModal.saving")
    page.evaluate("""async () => {
        const data = StandardPrices.getForMonth(2026, 11);
        const cat = data.categories.findIndex(c => c.id === 'meat');
        const item = data.categories[cat].items.findIndex(i => i.name === 'หมูแดง');
        await StandardPricesModal.updateItem(cat, item, 'price', '190');
    }""")
    page.evaluate("StandardPricesModal.close()")
    page.get_by_role("button", name="สรุปวัตถุดิบ", exact=True).click()
    expect(page.locator("#statsExcelButton")).to_be_enabled()
    req7_updated = page.evaluate("Stats.snapshot")
    pork_updated = next(r for r in req7_updated["ingredientRows"] if r["name"] == "หมูแดง" and r["unit"] == "กิโลกรัม")
    assert (pork_updated["referenceUnitPrice"], pork_updated["referenceTotal"], pork_updated["recordedTotal"]) == (190, 22895, 19882.5)
    assert req7_updated["totals"]["meal"] == 76724.5
    # Verify TC-006 Excel & UI match after price update to 190
    with page.expect_download() as req7_dl:
        page.locator("#statsExcelButton").click()
    req7_xlsx = OUT / "req7-quotation-check.xlsx"
    req7_dl.value.save_as(req7_xlsx)
    req7_wb = load_workbook(req7_xlsx, data_only=False)
    ws7 = req7_wb["สรุปวัตถุดิบ"]
    pork_xl_row = next(r for r in range(6, 6 + len(req7_updated["ingredientRows"])) if ws7.cell(r, 2).value == "หมูแดง" and ws7.cell(r, 5).value == "กิโลกรัม")
    assert (ws7.cell(pork_xl_row, 6).value, ws7.cell(pork_xl_row, 7).value, ws7.cell(pork_xl_row, 8).value) == (190, 22895, 19882.5)
    assert ws7.cell(pork_xl_row, 6).data_type == "n" and ws7.cell(pork_xl_row, 7).data_type == "n"
    pack_xl_row = next(r for r in range(6, 6 + len(req7_updated["ingredientRows"])) if ws7.cell(r, 2).value == "หมูแดง" and ws7.cell(r, 5).value == "แพ็ค")
    assert ws7.cell(pack_xl_row, 6).value == "หน่วยไม่ตรงราคากลาง" and ws7.cell(pack_xl_row, 7).value is None
    sauce_xl_row = next(r for r in range(6, 6 + len(req7_updated["ingredientRows"])) if ws7.cell(r, 2).value == "ซอสพิเศษ")
    assert ws7.cell(sauce_xl_row, 6).value == "ยังไม่กำหนดราคากลาง" and ws7.cell(sauce_xl_row, 7).value is None
    req7_wb.close()
    # TC-006 PDF parity check with updated 190.00 / 22,895.00 quotation values
    page.evaluate("document.body.classList.add('printing-stats')")
    page.emulate_media(media="print")
    req7_pdf_path = OUT / "req7-quotation-check.pdf"
    page.pdf(path=str(req7_pdf_path), prefer_css_page_size=True, print_background=True)
    req7_pdf = PdfReader(str(req7_pdf_path))
    req7_pdf_text = "\n".join(p.extract_text() or "" for p in req7_pdf.pages)
    assert "190.00" in req7_pdf_text and "22,895.00" in req7_pdf_text and "19,882.50" in req7_pdf_text
    req7_fitz = fitz.open(req7_pdf_path)
    req7_fitz[0].get_pixmap(matrix=fitz.Matrix(1.5, 1.5)).save(str(OUT / "req7-pdf-page1.png"))
    req7_fitz.close()
    page.evaluate("document.body.classList.remove('printing-stats')")
    page.emulate_media(media="screen")
    # TC-007: Reload page in a fresh context and confirm 190 persists without stale cache
    fresh_ctx = context(browser, cloud)
    fresh_page = open_page(fresh_ctx)
    fresh_page.evaluate("localStorage.setItem('std_prices_2026_11', JSON.stringify({categories:[{name:'อาหารสด',items:[{name:'หมูแดง',unit:'กิโลกรัม',price:140}]}]}))")
    fresh_page.get_by_role("button", name="สรุปวัตถุดิบ", exact=True).click()
    expect(fresh_page.locator("#statsExcelButton")).to_be_enabled()
    assert fresh_page.evaluate("Stats.snapshot.ingredientRows.find(r=>r.name==='หมูแดง'&&r.unit==='กิโลกรัม').referenceUnitPrice") == 190
    fresh_ctx.close()
    passed("REQ-007 TC-001..TC-009 UI/Excel/Sync: reference prices, 180->190 update, historical preservation, unit mismatch, missing price, no stale cache")
    cloud.prices = req7_backup_prices
    cloud.meals = req7_backup_meals
    page.evaluate("Stats.refresh()")
    expect(page.locator("#statsExcelButton")).to_be_enabled()
    read_before=len(cloud.month_reads)
    page.evaluate("Stats.setFilterRange('year')")
    page.wait_for_function('!Stats.loading')
    assert set(cloud.month_reads[read_before:])=={(2026,m) for m in range(1,13)}
    assert page.evaluate('Stats.snapshot.dates.length')==2
    page.evaluate("Stats.setFilterRange('week')")
    page.wait_for_function('!Stats.loading')
    assert page.locator('#statsStartDate').input_value()=='2026-11-22'
    assert page.locator('#statsEndDate').input_value()=='2026-11-28'
    page.evaluate("Stats.setFilterRange('today')")
    page.wait_for_function('!Stats.loading')
    assert page.locator('#statsStartDate').input_value()=='2026-11-26'
    assert page.evaluate('Stats.snapshot.dates.length')==0
    page.evaluate("Stats.setFilterRange('month')")
    expect(page.locator('#statsExcelButton')).to_be_enabled()
    snapshot=page.evaluate('Stats.snapshot')
    passed('REP-02 UI: today, Sunday week, whole year and month scopes')


    with page.expect_download() as download:
        page.locator("#statsExcelButton").click()
    path = OUT / "MealTrack_Ingredients_2026-11.xlsx"
    download.value.save_as(path)
    assert download.value.suggested_filename == path.name
    details = inspect_workbook(path, snapshot)
    passed("XLSX-01/02/04/06: actual browser download + independent OOXML inspection", details)

    page.clock.run_for(5000)
    for name, width, height in [("desktop", 1440, 1000), ("mobile", 390, 844), ("tablet", 820, 1180)]:
        page.set_viewport_size({"width": width, "height": height})
        page.wait_for_timeout(350)
        # Scroll past highlights so the new price column and gas section are inspected.
        page.locator("#printReportArea").evaluate("el=>el.scrollTop=el.scrollHeight")
        page.screenshot(path=str(OUT / f"{name}.png"))
        dimensions = page.evaluate("""() => { const table = document.querySelector('#ingredientStatsTableBody').closest('table'); return {body:document.documentElement.scrollWidth,viewport:innerWidth,table:table.getBoundingClientRect().width,container:table.parentElement.clientWidth}; }""")
        assert dimensions["body"] <= width + 1
        passed(f"REG-01 viewport {name}", dimensions)
    page.emulate_media(media="print")
    page.evaluate("document.body.classList.add('printing-stats')")
    assert page.evaluate("getComputedStyle(document.querySelector('main')).display") == "none"
    assert page.evaluate("getComputedStyle(document.querySelector('#statsModal')).display") == "block"
    assert page.evaluate("getComputedStyle(document.querySelector('#statsModal')).opacity") == "1"
    assert page.evaluate("[...document.styleSheets].find(s=>s.href&&s.href.endsWith('styles.css')).cssRules.length") > 20
    page.screenshot(path=str(OUT / "stats-print.png"), full_page=True)
    page.evaluate("document.body.classList.remove('printing-stats')")
    page.emulate_media(media="screen")
    passed("REP-01 print emulation: no application chrome and restored CSS rules")
    page.evaluate("Stats.closeModal(); MealModal.openForDate('2026-11-23')")
    before_preview = page.evaluate("JSON.stringify(monthData)")
    page.locator("#menuNameInput").fill("ร่างที่ยังไม่ได้บันทึก")
    page.evaluate("DailyExport.previewCurrentDatePDF()")
    expect(page.locator("#dailyPreviewModalBody")).to_contain_text("ฉบับร่าง ยังไม่ได้บันทึก")
    assert page.evaluate("JSON.stringify(monthData)") == before_preview
    page.evaluate("DailyExport.closePreviewModal(); MealModal.close(); Stats.openModal('ingredients')")
    expect(page.locator("#statsExcelButton")).to_be_enabled()
    passed("REG-01 daily PDF draft preview preserves confirmed calendar data")

    large_items = [{"item": f"ผักทดสอบรายการ {i} ชื่อยาวสำหรับตรวจตารางพิมพ์", "qty": 1, "price": 1, "total": 1, "unit": "กิโลกรัม", "category_id": "produce"} for i in range(90)]
    backup_meals = copy.deepcopy(cloud.meals)
    cloud.meals = {("2026-11-23", "มื้อเช้า"): fixture_record("2026-11-23", large_items)}
    page.evaluate("Stats.refresh()")
    expect(page.locator("#statsExcelButton")).to_be_enabled()
    page.evaluate("document.body.classList.add('printing-stats')")
    page.emulate_media(media="print")
    pdf_path = OUT / "stats-report-multipage.pdf"
    page.pdf(path=str(pdf_path), prefer_css_page_size=True, print_background=True)
    pdf = PdfReader(str(pdf_path))
    assert len(pdf.pages) > 1
    for pdf_page in pdf.pages:
        assert float(pdf_page.mediabox.width) > float(pdf_page.mediabox.height)
        # Thai shaping in PDF extraction may separate or omit combining marks.
        key = lambda value: re.sub(r"[\s\x00-\x1f\u0e31\u0e34-\u0e3a\u0e47-\u0e4e\ue000-\uf8ff]", "", value)
        assert key("ราคากลางต่อหน่วย") in key(pdf_page.extract_text())
    rendered = fitz.open(pdf_path)
    gray = rendered[0].get_pixmap(colorspace=fitz.csGRAY)
    assert sum(value < 160 for value in gray.samples) > 1000, "Printed report must not inherit a fading modal's opacity"
    rendered[0].get_pixmap(matrix=fitz.Matrix(1.5, 1.5)).save(str(OUT / "stats-pdf-page1.png"))
    rendered[-1].get_pixmap(matrix=fitz.Matrix(1.5, 1.5)).save(str(OUT / "stats-pdf-last-page.png"))
    rendered.close()
    page.evaluate("document.body.classList.remove('printing-stats')")
    page.emulate_media(media="screen")
    cloud.meals = backup_meals
    page.evaluate("Stats.refresh()")
    expect(page.locator("#statsExcelButton")).to_be_enabled()
    passed("REP-01 multipage Chromium PDF: landscape A4 and repeat table headers", {"pages": len(pdf.pages)})

    original_name = page.evaluate("Stats.snapshot.ingredientRows[0].name")
    page.evaluate("Stats.snapshot.ingredientRows[0].name='X'.repeat(32768)")
    page.locator("#statsExcelButton").click()
    page.wait_for_function("!Stats.exporting")
    expect(page.locator("#toastContainer")).to_contain_text("ยาวเกิน")
    expect(page.locator("#statsExcelButton")).to_be_enabled()
    page.evaluate("name=>Stats.snapshot.ingredientRows[0].name=name", original_name)
    passed("XLSX-03 UI: serialization failure restores the download button")

    cloud.meals = {}
    page.evaluate("Stats.refresh()")
    expect(page.locator("#statsExcelButton")).to_be_enabled()
    page.locator("#statsExcelButton").click()
    expect(page.locator("#toastContainer")).to_contain_text("ไม่มีข้อมูลในช่วงวันที่เลือก")
    cloud.meals = backup_meals
    page.evaluate("Stats.refresh()")
    expect(page.locator("#statsExcelButton")).to_be_enabled()
    passed("XLSX-03 UI: empty range shows feedback without a broken workbook")


    # The report must fail closed rather than export a partial month.
    cloud.fail.add("get_month_data")
    page.evaluate("Stats.refresh()")
    page.wait_for_function("!Stats.loading")
    expect(page.locator("#statsExcelButton")).to_be_disabled()
    expect(page.locator("#reportStatus")).to_contain_text("ยังโหลดข้อมูลไม่ครบ")
    cloud.fail.clear()
    page.evaluate("Stats.refresh()")
    expect(page.locator("#statsExcelButton")).to_be_enabled()
    passed("REP-02/XLSX-03 UI: incomplete report cannot be exported")
    downloads = []
    page.on('download', lambda event: downloads.append(event.suggested_filename))
    with page.expect_download():
        page.evaluate("document.getElementById('statsExcelButton').click();document.getElementById('statsExcelButton').click()")
    page.wait_for_function('!Stats.exporting')
    assert len(downloads) == 1
    passed("XLSX-03 UI: repeated clicks create only one in-flight download")

    # Exercise the actual application writer with 10,000 synthetic detail rows.
    with page.expect_download() as bulk_download:
        metrics = page.evaluate("""async () => {
            const items=Array.from({length:10000},(_,i)=>({item:'วัตถุดิบทดสอบ '+i,qty:1,price:0.01,total:0.01,unit:'กิโลกรัม',category_id:'produce'}));
            const total=items.reduce((s,r)=>s+r.total,0);
            const report=ReportData.buildReportSnapshot([{date:'2026-11-23',meal_type:'มื้อเช้า',menu_name:'รายการจำนวนมาก',items,total_cost:total}],{start:'2026-11-01',end:'2026-11-30'});
            const begin=performance.now();await ExcelExport.download(report);return {milliseconds:performance.now()-begin,rows:report.ingredientRows.length};
        }""")
    bulk_path=OUT/'bulk-10000.xlsx'
    bulk_download.value.save_as(bulk_path)
    bulk=load_workbook(bulk_path,read_only=True,data_only=True)
    assert sum(1 for _ in bulk['สรุปวัตถุดิบ'].iter_rows(min_row=6,max_row=10005)) == 10000
    assert abs(sum(row[0] for row in bulk['สรุปวัตถุดิบ'].iter_rows(min_row=6,max_row=10005,min_col=8,max_col=8,values_only=True))-100) < 1e-7
    bulk.close()
    passed("XLSX-03 10,000-row application export",{**metrics,'bytes':bulk_path.stat().st_size})

    cloud.fail_library=True
    page.evaluate('window.ExcelJS=undefined;ExcelExport.library=null')
    page.locator('#statsExcelButton').click()
    page.wait_for_function('!Stats.exporting')
    expect(page.locator('#toastContainer')).to_contain_text('โหลดเครื่องมือ Excel ไม่สำเร็จ')
    expect(page.locator('#statsExcelButton')).to_be_enabled()
    cloud.fail_library=False
    passed("XLSX-03 UI: library load failure is recoverable without a damaged file")
    assert errors == [], errors
    passed("REG-01 Chromium page errors", {"errors": errors, "browser": browser.version, "productionRequestsSent": 0})
    ctx.close()
    foreign=context(browser,cloud,timezone='America/New_York')
    foreign_page=open_page(foreign)
    foreign_page.clock.set_fixed_time(datetime.datetime(2027,1,1,0,30,tzinfo=datetime.timezone(datetime.timedelta(hours=7))))
    foreign_page.evaluate("resetToCurrentMonth();Stats.openModal('ingredients');Stats.setFilterRange('today')")
    foreign_page.wait_for_function('!Stats.loading')
    assert foreign_page.locator('#statsStartDate').input_value()=='2027-01-01'
    assert foreign_page.evaluate('currentYear')==2027 and foreign_page.evaluate('currentMonth')==1
    passed('REP-02 timezone boundary: Thai new year remains correct on a New York device')
    foreign.close()
    browser.close()

    # WebKit is a browser-engine check, not a claim about a physical iPad.
    webkit = playwright.webkit.launch()
    ctx = context(webkit, cloud, 820, 1180)
    page = open_page(ctx)
    page.evaluate("Stats.openModal('ingredients')")
    expect(page.locator("#statsExcelButton")).to_be_enabled()
    with page.expect_download() as download:
        page.locator("#statsExcelButton").click()
    webkit_path = OUT / "webkit-report.xlsx"
    download.value.save_as(webkit_path)
    assert zipfile.is_zipfile(webkit_path)
    passed("XLSX-03 WebKit engine download", {"browser": webkit.version, "realIPad": False})
    ctx.close()
    webkit.close()

(OUT / "browser-results.json").write_text(json.dumps(RESULTS, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"{len(RESULTS)} browser/workbook checks passed. No production requests sent.")
