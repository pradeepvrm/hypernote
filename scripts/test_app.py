from playwright.sync_api import sync_playwright, expect
import time, json

BASE="http://localhost:3000"
with sync_playwright() as p:
    b=p.chromium.launch(args=["--no-sandbox"])
    ctx=b.new_context(viewport={"width":1600,"height":1000}, device_scale_factor=1)
    pg=ctx.new_page()
    errs=[]
    pg.on("console", lambda m: errs.append(f"{m.type}: {m.text}") if m.type=="error" else None)
    pg.on("pageerror", lambda e: errs.append(f"pageerror: {e}"))
    pg.goto(BASE, wait_until="networkidle")
    pg.wait_for_timeout(1500)

    # 1. Type into the editor
    pg.click(".ProseMirror")
    pg.keyboard.type("Playwright test note")
    pg.keyboard.press("Enter")
    pg.keyboard.type("This line will be bold.")
    pg.wait_for_timeout(400)
    # select the second line
    pg.keyboard.press("Home")
    pg.keyboard.press("Shift+End")
    pg.get_by_title("Bold (Ctrl+B)").click()
    pg.keyboard.press("End")
    pg.keyboard.press("Enter")
    pg.keyboard.type("A task for tomorrow")
    pg.get_by_title("Task list").click()
    pg.wait_for_timeout(500)
    pg.keyboard.press("Enter")
    pg.keyboard.press("Enter")
    pg.get_by_title("Code block").click()
    pg.keyboard.type("const x = 1;")
    pg.wait_for_timeout(1600)
    print("sidebar titles:", pg.locator("aside >> text=/Playwright/").count())
    pg.screenshot(path="/tmp/hn/t1_editing.png")

    # 2. Save modal + share
    pg.get_by_text("Save", exact=True).click()
    pg.wait_for_timeout(800)
    pg.screenshot(path="/tmp/hn/t2_modal.png")
    pg.get_by_text("Create share link").click()
    pg.wait_for_timeout(1200)
    link = pg.locator("input[readonly]").first.input_value()
    print("share link:", link)
    pg.screenshot(path="/tmp/hn/t3_shared.png")
    pg.get_by_text("Done").click()

    # 3. open share link
    pg2=ctx.new_page()
    pg2.goto(link, wait_until="networkidle")
    pg2.wait_for_timeout(800)
    print("share body:", pg2.locator("main").inner_text()[:200].replace("\n"," | "))
    pg2.screenshot(path="/tmp/hn/t4_sharepage.png")
    pg2.close()

    # 4. settings light theme
    pg.get_by_label("Settings").click()
    pg.wait_for_timeout(400)
    pg.get_by_text("Light", exact=True).click()
    pg.wait_for_timeout(600)
    pg.screenshot(path="/tmp/hn/t5_light.png")
    pg.get_by_text("Dark", exact=True).click()
    pg.wait_for_timeout(300)
    pg.keyboard.press("Escape")

    # 5. search
    pg.get_by_placeholder("Search").fill("Playwright")
    pg.wait_for_timeout(400)
    print("search results:", pg.locator("aside [role=button]").count())
    pg.get_by_placeholder("Search").fill("")
    pg.wait_for_timeout(300)

    # 6. delete
    pg.locator("aside [role=button]").first.click(button="right")
    pg.wait_for_timeout(300)
    pg.screenshot(path="/tmp/hn/t6_context.png")
    pg.get_by_text("Delete", exact=True).click()
    pg.wait_for_timeout(300)
    pg.get_by_text("Delete", exact=True).last.click()
    pg.wait_for_timeout(800)
    print("after delete count:", pg.locator("aside [role=button]").count())
    print("ERRORS:", errs[:10])
    b.close()
