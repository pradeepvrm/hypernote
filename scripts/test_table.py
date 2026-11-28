from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(args=["--no-sandbox"])
    pg=b.new_context(viewport={"width":1582,"height":863}).new_page()
    pg.goto("http://localhost:3000", wait_until="networkidle"); pg.wait_for_timeout(900)
    # open the note with a table (14 Nov. 2025[1],)
    pg.get_by_text("14 Nov. 2025[1],", exact=True).click()
    pg.wait_for_timeout(1200)
    print("table:", pg.locator(".ProseMirror table").count(), "cells:", pg.locator(".ProseMirror td").count())
    print("cell padding:", pg.evaluate("() => { const td=document.querySelector('.ProseMirror td'); return td?getComputedStyle(td).padding:null }"))
    pg.screenshot(path="/tmp/hn/f1_table_note.png")
    b.close()
