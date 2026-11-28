from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(args=["--no-sandbox"])
    ctx=b.new_context(viewport={"width":1600,"height":1000})
    pg=ctx.new_page()
    pg.goto("http://localhost:3000", wait_until="networkidle"); pg.wait_for_timeout(900)
    pg.get_by_label("Settings").click(); pg.wait_for_timeout(400)
    pg.get_by_text("Light", exact=True).click(); pg.wait_for_timeout(700)
    pg.keyboard.press("Escape"); pg.wait_for_timeout(500)
    pg.screenshot(path="/tmp/hn/l1_light.png")
    # open a note
    pg.locator("aside [role=button]").nth(2).click(); pg.wait_for_timeout(900)
    pg.screenshot(path="/tmp/hn/l2_light_note.png")
    b.close()
