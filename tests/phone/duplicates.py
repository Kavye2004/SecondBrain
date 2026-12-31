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
   def review():
    nav();btn("Duplicates").click()
    expect(btn("Keep both")).to_be_visible()
   review()
   modal=p.locator(".dupeDialog")
   expect(modal).to_contain_text("Same extracted text")
   assert modal.evaluate("e=>e.scrollWidth<=e.clientWidth+1")
   if os.getenv("SB_SHOT"):modal.screenshot(path=os.environ["SB_SHOT"]+engine+str(w)+".png")
   btn("Next pair").click()
   expect(modal).to_contain_text("Cosine similarity")
   btn("Previous pair").click()
   expect(modal).to_contain_text("Same extracted text")
   btn("Same text").click()
   btn("Keep both").click()
   expect(modal).to_contain_text("No pairs to review")
   btn("Kept").click()
   expect(btn("Trash B")).to_have_count(0)
   btn("Reopen pair").click()
   expect(modal).to_contain_text("No kept pairs")
   btn("Review").click()
   btn("Trash A").click();btn("Cancel").click()
   btn("Trash B").click();btn("Move to Trash").click()
   p.locator('.trashToast').get_by_role("button",name="Undo",exact=True).click()
   expect(p.locator('.trashToast')).to_have_count(0)
   review()
   expect(modal).to_contain_text("Same extracted text")
   btn("Similar").click()
   expect(modal).to_contain_text("Cosine similarity")
   p.keyboard.press('Escape')
   expect(modal).to_have_count(0)
   review();p.mouse.click(1,1);expect(modal).to_have_count(0)
   review();btn("Close duplicate review").click()
   review();btn("Open A").click();expect(modal).to_have_count(0)
   expect(p.locator(".sourceText")).to_be_visible()
   assert not errors,errors
   print('PASS',engine,w,'compare, filters, keep, reopen, cancel, trash, undo, dismiss and open',flush=True)
   p.close()
  browser.close()
