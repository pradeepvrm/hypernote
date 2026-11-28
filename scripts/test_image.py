from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(args=["--no-sandbox"])
    pg=b.new_context(viewport={"width":1600,"height":1000}).new_page()
    errs=[]
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto("http://localhost:3000", wait_until="networkidle"); pg.wait_for_timeout(800)
    pg.click(".ProseMirror"); pg.keyboard.type("Image test"); pg.keyboard.press("Enter")
    pg.get_by_title("Image").click(); pg.wait_for_timeout(300)
    # set file chooser on hidden input
    with pg.expect_file_chooser() as fc:
        pg.get_by_text("Upload image").click()
    fc.value.set_files("/tmp/hn/testimg.png")
    pg.wait_for_timeout(2000)
    print("images:", pg.locator(".ProseMirror img").count())
    src=pg.locator(".ProseMirror img").first.get_attribute("src") if pg.locator(".ProseMirror img").count() else None
    print("src:", src)
    pg.screenshot(path="/tmp/hn/i1_image.png")
    print("errors:", errs)
    b.close()
