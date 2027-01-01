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
   import json,zipfile,tempfile
   p.goto(base+"/settings" if live else base[:-1])
   def btn(n):return p.get_by_role('button',name=n,exact=True)
   if live:btn('Export data').click()
   d=p.locator('.exportDialog')
   expect(btn("Prepare ZIP")).to_be_enabled(timeout=25000)
   assert d.evaluate("e=>e.scrollWidth<=e.clientWidth+1")
   if os.getenv("SB_SHOT"):d.screenshot(path=os.environ["SB_SHOT"]+engine+str(w)+".png")
   def download():
    btn('Prepare ZIP').click()
    link=d.get_by_role('link',name="Download ZIP")
    expect(link).to_be_visible(timeout=20000)
    with p.expect_download(timeout=15000) as file:link.click()
    with tempfile.TemporaryDirectory() as tmp:
     path=Path(tmp)/"workspace.zip"
     file.value.save_as(path)
     with zipfile.ZipFile(path) as z:
      assert z.testzip() is None
      report=json.loads(z.read("report.json"))
      assert report["skipped"]==[] and report["chats"]==1
      assert 'अभ्यास' in z.read("items/12345678-1234-4234-8234-000000000001.md").decode()
      assert b"Start with one question" in z.read("chats/12345678-1234-4234-8234-000000000008.md")
      assert len(json.loads(z.read("workspace.json"))["projects"])==2
      return report,z.namelist(),json.loads(z.read("items/12345678-1234-4234-8234-000000000001.json"))
   report,names,row=download()
   assert report["items"]==3 and report["originals"]==1 and len(row["search"]["embedding"])==768
   assert any(n.endswith(".png") for n in names)
   btn("New export").click()
   for name in ["Include Trash","Original uploads","Search embeddings"]:d.get_by_role('checkbox',name=name).click()
   report,names,row=download()
   assert report["items"]==4 and report["originals"]==0 and "search" not in row
   assert any(n.startswith("trash/") for n in names) and not any(n.endswith(".png") for n in names)
   btn("Close export").click()
   btn("Export data").click();p.keyboard.press("Escape");expect(d).to_have_count(0)
   btn("Export data").click();p.mouse.click(1,1);expect(d).to_have_count(0)
   assert not errors,errors
   print('PASS',engine,w,'two ZIP downloads, JSON, Markdown, upload, Unicode, embeddings, Trash, close',flush=True)
   p.close()
  browser.close()
