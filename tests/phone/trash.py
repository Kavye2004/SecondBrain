"""Test the real workspace UI with sample data or a local authenticated fixture."""
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
import os,sys
live=sys.argv[1]=='fixture'
base="http://127.0.0.1:3182" if live else Path(sys.argv[1]).resolve().as_uri()+"#"
with sync_playwright() as pw:
 for engine in sys.argv[2:] or ['chromium','webkit']:
  browser=pw.chromium.launch(executable_path=os.getenv('SB_TEST_CHROME') or None) if engine=='chromium' else pw.webkit.launch()
  for w in (1400,390):
   p=browser.new_page(viewport={"width":w,"height":860},is_mobile=w<900,has_touch=w<900,reduced_motion="reduce")
   p.set_default_timeout(11000)
   errors=[]
   p.on("pageerror",lambda e:errors.append(str(e)))
   if live:
    p.request.get('http://127.0.0.1:4182/reset')
    p.context.add_cookies([{'name':'sb-web-access','value':'sample','url':base}])
   p.goto(base+"/library")
   p.wait_for_selector('.filesToggle',state='attached')
   def btn(n):return p.get_by_role('button',name=n,exact=True)
   def nav():
    if not p.locator('.rail').is_visible():btn('Toggle navigation').click()
   def files():
    nav()
    if p.locator(".filesToggle").get_attribute("aria-expanded")=="false":btn("Files").click()
   def move():
    files()
    row.locator('.rowDots').click()
    btn('Move to Trash').click()
    btn('Move to Trash').click()
    expect(row).to_have_count(0)
   files()
   row=p.locator('.tree .fileLine:has([data-collect-id$="000001"])').first
   move()
   p.locator('.trashToast').get_by_role('button',name='Undo',exact=True).click()
   files();expect(row).to_be_visible()
   move()
   nav();btn('Trash').click()
   modal=p.locator('.libraryTrash')
   expect(modal).to_be_visible()
   box=modal.get_by_role('searchbox')
   box.fill("missing title xxx")
   expect(modal).to_contain_text('No matching items')
   box.fill("How memory works")
   expect(modal.locator('.binRow')).to_have_count(1)
   assert modal.evaluate('e=>e.scrollWidth<=e.clientWidth+1')
   if os.getenv("SB_SHOT"):modal.screenshot(path=os.environ["SB_SHOT"]+engine+str(w)+".png")
   modal.locator('.binErase').first.click()
   btn('Cancel').click()
   btn('Restore').click()
   expect(modal).to_contain_text("Restored to Library")
   p.keyboard.press('Escape')
   expect(modal).to_have_count(0)
   files();expect(row).to_be_visible()
   move()
   nav();btn('Trash').click()
   box.fill("How memory works")
   modal.locator('.binErase').first.click()
   btn('Delete forever').click()
   expect(modal).to_contain_text("Permanently deleted")
   expect(modal).to_contain_text("No matching items")
   btn('Close Trash').click()
   files();expect(row).to_have_count(0)
   assert not errors,errors
   print('PASS',engine,w,'move, Undo, search, cancel, restore, purge and keyboard dismissal',flush=True)
   p.close()
  browser.close()
