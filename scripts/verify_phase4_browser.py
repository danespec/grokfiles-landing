"""Live read-only Phase 4 smoke suite. Needs Playwright and Chromium on PATH."""
from pathlib import Path
import shutil
import sys
import json
from playwright.sync_api import sync_playwright, expect

out = Path(sys.argv[1])
out.mkdir(exist_ok=True, parents=True)
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=shutil.which("chromium"))
    for width in (390, 1440):
        page = browser.new_page(viewport={"width":width, "height":900}, reduced_motion="reduce")
        page.set_default_timeout(15000)
        for key, path in [("home","/"), ("ledger","/contradiction-ledger#claim-credit-amount"),
                          ("room","/reading-room"), ("ask","/search"), ("atlas","/atlas/#shared-records")]:
            response = page.goto("https://grokarchivehub.com"+path,wait_until="domcontentloaded",timeout=45000)
            assert response.status == 200
            expect(page.locator(".edition-bar")).to_be_visible()
            reject = page.get_by_text("Reject nonessential",exact=True)
            if reject.count() and reject.first.is_visible():
                reject.first.click()
            if key == "home":
                expect(page.locator("#desk-daily")).to_contain_text("EFTA")
            elif key == "ledger":
                expect(page.locator("#claim-credit-amount p").first).to_be_visible()
            elif key == "room":
                page.get_by_label("Left record").select_option("EFTA00013764")
                page.get_by_label("Right record").select_option("EFTA00033413")
                expect(page.locator(".desk-panes a")).to_have_count(4)
                page.locator(".research-room select").last.select_option("credit-amount")
                def click(label):
                    page.get_by_role("button",name=label,exact=True).click()
                click("Bookmark on device")
                click("Clear filters")
                click("Continue reading")
                click("Share view")
                assert "credit-amount" in page.url
                page.reload(wait_until="domcontentloaded",timeout=45000)
                expect(page.locator(".research-room li")).to_have_count(1)
                with page.expect_download() as download:
                    click("Export citations")
                data=json.loads(download.value.path().read_text())
                assert len(data["comparisons"]) == 1 and len(data["records"]) == 2
                click("Forget bookmark")
                page.locator(".desk-panes").evaluate("e=>e.scrollIntoView()")
            elif key == "ask":
                page.keyboard.press("Control+k")
                page.locator('#command-palette button[data-overlay-open="ask-gah-panel"]').click()
                page.locator("#ask-gah-question").fill("What evidence contradicts the credit advice?")
                page.locator("[data-ask-gah-form] button").click()
                answer=page.locator("[data-ask-gah-response]")
                expect(answer).to_contain_text("EFTA01670187")
                expect(answer.locator("a").first).to_be_visible()
            elif key == "atlas":
                shared=page.locator("#shared-records")
                expect(shared.locator(".atlas-record")).to_have_count(87)
                expect(shared.locator("li")).to_have_count(181)
                expect(shared.get_by_text("DS9 archive copy",exact=False)).to_have_count(23)
                shared.get_by_role("button",name="Collapse EFTA00080250").click()
                expect(shared.locator("li:visible")).to_have_count(177)
                for control in ["Zoom in","Pan right","Reset zoom"]:
                    page.get_by_text(control,exact=True).click()
                view=page.locator("#atlas-view")
                view.select_option("time")
                page.locator("#atlas-year").select_option("2019")
                page.locator("#atlas-until").select_option("2020")
                page.locator("#atlas-compare").select_option("4")
                expect(page.locator(".atlas-notes")).to_contain_text("Shared citation EFTA00039416")
                view.select_option("graph")
                expect(page.locator("#atlas-network li")).not_to_have_count(0)
            page.screenshot(path=out/f"accept-{key}-{width}.jpg",quality=85)
            for size in (320,360,390,430,768,1440,width):
                page.set_viewport_size({"width":size,"height":900})
                assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"),(key,size)
            print(key,width,"OK",flush=True)
        page.close()
    browser.close()
