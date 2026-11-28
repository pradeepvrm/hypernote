from playwright.sync_api import sync_playwright
BASE="http://localhost:3000"
with sync_playwright() as p:
    b=p.chromium.launch(args=["--no-sandbox"])
    ctx=b.new_context(viewport={"width":1600,"height":1000})
    pg=ctx.new_page()
    errs=[]
    pg.on("console", lambda m: errs.append(f"{m.type}: {m.text}") if m.type=="error" else None)
    pg.on("pageerror", lambda e: errs.append(f"pageerror: {e}"))
    pg.goto(BASE, wait_until="networkidle"); pg.wait_for_timeout(1200)
    pg.click(".ProseMirror")
    pg.keyboard.type("UI test note")
    pg.keyboard.press("Enter")
    pg.keyboard.type("Some body text with a ")
    pg.keyboard.type("link")
    pg.wait_for_timeout(1500)
    print("sidebar first:", pg.locator("aside [role=button]").first.inner_text().replace("\n"," "))
    # save modal
    pg.get_by_text("Save", exact=True).click(); pg.wait_for_timeout(700)
    pg.screenshot(path="/tmp/hn/u1_savemodal.png")
    pg.get_by_text("Create share link").click(); pg.wait_for_timeout(1200)
    pg.screenshot(path="/tmp/hn/u2_shared.png")
    link=pg.locator("input[readonly]").first.input_value()
    pg.get_by_text("Done").click(); pg.wait_for_timeout(400)
    # settings
    pg.get_by_label("Settings").click(); pg.wait_for_timeout(500)
    pg.screenshot(path="/tmp/hn/u3_settings.png")
    pg.get_by_text("Light", exact=True).click(); pg.wait_for_timeout(800)
    pg.screenshot(path="/tmp/hn/u4_light.png")
    pg.keyboard.press("Escape"); pg.wait_for_timeout(400)
    # help
    pg.get_by_label("Help").click(); pg.wait_for_timeout(500)
    pg.screenshot(path="/tmp/hn/u5_help.png")
    pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
    # new note
    pg.get_by_label("New note").click(); pg.wait_for_timeout(600)
    print("placeholder:", pg.locator(".ProseMirror p").first.get_attribute("data-placeholder"))
    print("errors:", errs[:8])
    # share page
    pg2=ctx.new_page(); pg2.goto(link, wait_until="networkidle"); pg2.wait_for_timeout(800)
    pg2.screenshot(path="/tmp/hn/u6_sharepage.png")
    pg2.close()
    # mobile
    m=b.new_context(viewport={"width":420,"height":900}, device_scale_factor=2, is_mobile=True, has_touch=True).new_page()
    m.goto(BASE, wait_until="networkidle"); m.wait_for_timeout(1000)
    m.screenshot(path="/tmp/hn/u7_mobile.png")
    m.get_by_label("Show sidebar").click(); m.wait_for_timeout(600)
    m.screenshot(path="/tmp/hn/u8_mobile_sidebar.png")
    b.close()
