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
   p.set_default_timeout(18000)
   p.goto(base+"/chat" if live else base[:-1])
   def btn(n):return p.get_by_role('button',name=n,exact=True)
   box=p.get_by_role("textbox",name="Ask your library")
   if not live:btn("Close answer mode").click()
   btn("Reply style").click()
   dialog=p.locator('.styleEditor')
   btn('Study notes').click()
   expect(dialog.locator('.styleSample')).to_contain_text('Detailed · Bullets')
   assert dialog.evaluate("e=>e.scrollWidth<=e.clientWidth+1")
   if os.getenv("SB_SHOT"):dialog.screenshot(path=os.environ["SB_SHOT"]+engine+str(w)+".png")
   btn("Save default").click()
   if live:
    expect(dialog).to_have_count(0)
    p.reload()
   hint=p.locator(".styleHint")
   expect(hint).to_contain_text("Default · Detailed · Bullets",timeout=20000)
   box.fill('/brief /deep Explain memory?')
   expect(hint).to_contain_text('Choose either')
   expect(btn("Ask")).to_be_disabled()
   box.fill('/mystery यह क्या है?')
   expect(hint).to_contain_text("Unknown command")
   box.fill('/brief Memory kaise kaam karti hai?')
   expect(hint).to_contain_text("Command · Brief · Bullets")
   btn('Reply style').click();btn("Explain").click();btn('Use once').click()
   expect(hint).to_contain_text("Command · Brief · Paragraphs")
   btn("Ask").click()
   reply=p.locator('.reply').last
   expect(reply).to_be_visible(timeout=25000)
   assert not reply.inner_text().startswith("- ")
   expect(hint).to_contain_text("Default · Detailed · Bullets",timeout=20000)
   box.fill("What is memory? What is recall?")
   btn('Ask').click()
   expect(p.locator('.exchange')).to_have_count(3,timeout=25000)
   assert reply.inner_text().startswith("- ")
   btn("Reply style").click();btn("Standard").click();btn("Save default").click()
   expect(hint).to_have_count(0)
   btn("Reply style").click();p.keyboard.press("Escape");expect(dialog).to_have_count(0)
   btn("Reply style").click();p.mouse.click(1,1);expect(dialog).to_have_count(0)
   btn("Reply style").click();btn("Close reply style").click();expect(dialog).to_have_count(0)
   assert not errors,errors
   print('PASS',engine,w,'save, reset, once, overrides, conflict, unknown, Hindi, batch, dismiss',flush=True)
   p.close()
  browser.close()
