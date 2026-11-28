from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(args=["--no-sandbox"])
    pg=b.new_context(viewport={"width":1600,"height":1000}).new_page()
    pg.goto("http://localhost:3000", wait_until="networkidle"); pg.wait_for_timeout(800)
    pg.click(".ProseMirror")
    pg.keyboard.type("Budget: 12*4=")
    pg.wait_for_timeout(500)
    print("text:", repr(pg.locator(".ProseMirror").inner_text()))
    pg.screenshot(path="/tmp/hn/c1_calc.png")
    b.close()
