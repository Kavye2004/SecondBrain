"""Production Next with fake login, local API and real multipart navigations."""
from playwright.sync_api import sync_playwright,expect
import os,sys,base64
base="http://127.0.0.1:3192"
def post(data,files=0):
 with p.expect_navigation(wait_until="domcontentloaded"):
  p.evaluate("""([data,n,image])=>{
   const f=document.createElement('form');f.method='post';f.action='/share/incoming';f.enctype='multipart/form-data';
   for(const [name,value] of Object.entries(data)){
    const el=document.createElement('input');el.name=name;el.value=value;el.type='hidden';f.append(el)
   }
   if(n){
    const el=document.createElement('input');el.name='file';el.type='file';el.multiple=true;
    const dt=new DataTransfer();
    for(let i=0;i<n;i++)dt.items.add(new File([Uint8Array.from(atob(image),c=>c.charCodeAt(0))],'pic'+i+'.png',{type:'image/png'}));
    el.files=dt.files;f.append(el)
   }
   document.body.append(f);f.submit()
  }""",[data,files,image])
def heading(text):expect(p.get_by_role("heading",name=text,exact=True)).to_be_visible(timeout=18000)
def writes():return p.request.get("http://127.0.0.1:4186/log").json()
def auth(token):p.context.add_cookies([{"name":"sb-web-access","value":token,"url":base}])
def btn(n):return p.get_by_role("button",name=n,exact=True)
def alert(s):expect(p.locator(".sbShare [role=alert]")).to_contain_text(s)
with sync_playwright() as pw:
 for engine in sys.argv[1:] or ["chromium","webkit"]:
  browser=pw.chromium.launch(executable_path=os.getenv("SB_TEST_CHROME") or None) if engine=="chromium" else pw.webkit.launch()
  p=browser.new_page(viewport={"width":390 if engine=="webkit" else 1366,"height":840},reduced_motion="reduce")
  p.set_default_timeout(15000)
  errors=[]
  p.on("pageerror",lambda e:errors.append(str(e)))
  n=len(writes())
  p.goto(base+"/share")
  heading("Sign in to share")
  auth("sample")
  p.reload()
  heading("Share to Library")
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  image=base64.b64encode(p.screenshot()).decode()
  assert p.request.get(base+"/manifest.webmanifest").json()["share_target"]["action"]=="/share/incoming"
  print("PASS",engine,"guest, responsive layout, manual entry and manifest",flush=True)
  if engine=="chromium":
   p.wait_for_function("""async()=> (await navigator.serviceWorker.getRegistration('/share/incoming'))?.active?.state==='activated'""")
   post({"text":"https://example.org/test","title":"Math"})
   heading("Review your share")
   assert p.url==base+"/share"
   expect(p.locator('input[type=url]')).to_have_value("https://example.org/test")
   expect(p.get_by_placeholder("Give it a name")).to_have_value("Math")
   assert len(writes())==n
   p.evaluate("()=>{let f=document.querySelector('.sbShare form');f.requestSubmit();f.requestSubmit()}")
   heading("Saved to Library")
   assert writes()[n:]==[{"source_type":"article","source_url":"https://example.org/test"},{"title":"Math"}],writes()[n:]
   n+=2
   print("PASS",engine,"worker handoff, review before write, edited title, double submit",flush=True)
   post({"text":"caption"},1)
   heading("Review your share")
   expect(p.get_by_alt_text("Image preview")).to_be_visible()
   btn("Save file").click()
   heading("Saved to Library")
   assert len(writes())==n+1 and writes()[-1]["route"]=="/items/image"
   n+=1
   post({},2)
   alert("one file")
   post({})
   alert("No content")
   post({"text":"note"})
   heading("Review your share")
   btn("Discard").click()
   heading("Draft discarded")
   assert len(writes())==n
   print("PASS",engine,"image upload, multiple files, empty share and discard",flush=True)
  p.goto(base+"/share")
  heading("Share to Library")
  p.locator("textarea").fill("Water cycle")
  p.locator('input[type=url]').fill("https://example.org/book")
  p.context.set_offline(True)
  btn("Save note").click()
  alert("offline")
  p.context.set_offline(False)
  btn("Save note").click()
  heading("Saved to Library")
  assert [{**v,"text":v["text"].replace("\r\n","\n")} for v in writes()[n:]]==[{"source_type":"text","text":"Water cycle\n\nSource · https://example.org/book"}],writes()[n:]
  n+=1
  print("PASS",engine,"offline recovery and attributed note",flush=True)
  btn("Share another").click()
  p.locator("textarea").fill("simulate failure")
  btn("Save note").click()
  alert("Check the library")
  expect(btn("Save note")).to_be_disabled()
  btn("I checked · Enable retry").click()
  expect(btn("Save note")).to_be_enabled()
  p.locator("textarea").fill("")
  print("PASS",engine,"uncertain save blocks blind retry",flush=True)
  p.locator('input[type=file]').set_input_files({"name":"file.exe","mimeType":"application/octet-stream","buffer":b'123'})
  alert("Choose a PDF")
  p.locator('input[type=file]').set_input_files({"name":"file.pdf","mimeType":"application/pdf","buffer":b'%PDF-1.4'})
  auth("other")
  btn("Save file").click()
  expect(p.locator(".sbShare [role=alert]")).to_be_visible()
  assert len(writes())==n
  print("PASS",engine,"unsupported file, account switch prevented upload",flush=True)
  assert not errors,errors
  if engine=="chromium":
   p.context.clear_cookies()
   post({"text":"retained?"})
   heading("Sign in to share")
   auth("sample")
   p.goto(base+"/share")
   heading("Share to Library")
   expect(p.locator("textarea")).to_have_value("")
   assert len(writes())==n
   print("PASS",engine,"signed-out share discarded",flush=True)
   p=browser.new_page(service_workers="block")
   auth("sample")
   p.goto(base+"/share")
   heading("Share to Library")
   post({"text":"manual fallback"})
   alert("wasn’t ready")
   assert len(writes())==n
   print("PASS",engine,"worker unavailable fallback",flush=True)
  browser.close()
