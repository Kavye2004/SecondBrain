"""Exercise mode selection, overrides and recall against the production fixture or offline preview."""
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
import os,sys
live=sys.argv[1]=='fixture'
base="http://127.0.0.1:3182" if live else Path(sys.argv[1]).resolve().as_uri()
with sync_playwright() as pw:
 for engine in sys.argv[2:] or ['chromium','webkit']:
  b=pw.chromium.launch(executable_path=os.getenv('SB_TEST_CHROME') or None) if engine=='chromium' else pw.webkit.launch()
  for w in (1366,360):
   p=b.new_page(viewport={"width":w,"height":800},is_mobile=w<900,has_touch=w<900,reduced_motion="reduce")
   p.set_default_timeout(22000)
   errors=[]
   p.on("pageerror",lambda e:errors.append(str(e)))
   if live:
    p.request.get('http://127.0.0.1:4182/reset')
    p.context.add_cookies([{'name':'sb-web-access','value':'sample','url':base}])
   else:
    p.add_init_script('localStorage.setItem("demo:theme","dark")')
   p.goto(base+'/chat' if live else base+'#/chat')
   def btn(n):return p.get_by_role("button",name=n,exact=True)
   picker=p.locator('.modePicker')
   mode=btn("Answer mode")
   mode.click()
   expect(picker).to_be_visible()
   assert picker.evaluate("e=>e.scrollWidth<=e.clientWidth+1")
   btn("Direct").click();btn("Cancel").click();expect(mode).to_contain_text("Auto")
   mode.click();p.mouse.click(1,1);expect(picker).to_have_count(0)
   mode.click();p.keyboard.press("Escape");expect(picker).to_have_count(0)
   mode.click();btn("Close answer mode").click();expect(picker).to_have_count(0)
   box=p.get_by_role("textbox",name="Ask your library")
   why=p.locator(".modeReason")
   box.fill("Where is it? Memory कैसे काम करती है?")
   expect(why).to_contain_text("1. Direct · 2. Teach")
   box.fill("/direct /teach What is recall?")
   expect(btn('Ask')).to_be_disabled()
   expect(p.locator('.styleHint')).to_contain_text("Choose one mode")
   box.fill("What is recall?")
   mode.click();btn("Teach").click();btn("Use Teach").click()
   expect(mode).to_contain_text("Teach")
   box.fill("/direct What is recall?")
   expect(why).to_contain_text("overrides Teach")
   box.fill("What is recall?")
   btn("Ask").click()
   reply=p.locator(".reply").last
   expect(reply).to_be_visible(timeout=25000)
   if live:p.wait_for_url("**/chat/*",timeout=25000)
   expect(mode).to_contain_text("Auto",timeout=25000)
   expect(box).to_be_editable(timeout=25000)
   original=reply.inner_text()
   assert "Check your notes" in original if live else len(original)>80
   btn("Practise recall").click()
   expect(p.locator('.reply')).to_have_count(0)
   btn("Reveal answer").click()
   assert reply.inner_text()==original
   box.fill("/direct What is recall?")
   btn("Ask").click()
   expect(p.locator('.exchange')).to_have_count(2,timeout=25000)
   assert len(reply.inner_text()) < len(original)
   assert not errors,errors
   print('PASS',engine,w,"mode picker, cancel, dismissal, bilingual batch, conflict, override, reset, recall, direct",flush=True)
   p.close()
  b.close()
