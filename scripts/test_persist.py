from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(args=["--no-sandbox"])
    ctx=b.new_context(viewport={"width":1600,"height":1000})
    pg=ctx.new_page()
    pg.goto("http://localhost:3000", wait_until="networkidle"); pg.wait_for_timeout(900)
    pg.click(".ProseMirror")
    pg.keyboard.type("Persistence check")
    pg.keyboard.press("Enter")
    pg.keyboard.type("Line two")
    pg.wait_for_timeout(1800)
    title_before = pg.locator("aside [role=button]").first.inner_text().replace("\n"," ")
    pg.reload(wait_until="networkidle"); pg.wait_for_timeout(1200)
    # open the first note
    pg.locator("aside [role=button]").first.click(); pg.wait_for_timeout(1200)
    body = pg.locator(".ProseMirror").inner_text()
    print("title:", title_before, "| body:", repr(body))
    pg.screenshot(path="/tmp/hn/p1_after_reload.png")
    b.close()
