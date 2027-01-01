"""Production Next, simulated Chrome messaging and disposable auth and API."""
from playwright.sync_api import sync_playwright,expect
import os,sys,json,base64
base="http://localhost:3000"
url=base+"/clip#"+'b'*32+".11111111-1111-4111-8111-111111111111"
with sync_playwright() as pw:
 for engine in sys.argv[1:] or ["chromium","webkit"]:
  browser=pw.chromium.launch(executable_path=os.getenv("SB_TEST_CHROME") or None) if engine=="chromium" else pw.webkit.launch()
  p=browser.new_page(viewport={"width":390 if engine=="webkit" else 1366,"height":840},reduced_motion="reduce")
  p.set_default_timeout(18000)
  errors=[]
  p.on("pageerror",lambda e:errors.append(str(e)))
  def writes():return p.request.get('http://127.0.0.1:4185/log').json()
  def auth(token):p.context.add_cookies([{"name":"sb-web-access","value":token,"url":base}])
  def btn(n):return p.get_by_role("button",name=n,exact=True)
  n=len(writes())
  p.goto(url)
  expect(p.get_by_text("Sign in to save a clip")).to_be_visible()
  auth("sample")
  p.goto(base+"/clip")
  expect(p.get_by_text("Open a fresh clip")).to_be_visible()
  jpeg="data:image/jpeg;base64,"+base64.b64encode(p.screenshot(type='jpeg')).decode()
  p.add_init_script("""window.chrome=window.chrome||{};window.chrome.runtime={sendMessage:(id,msg,cb)=>{
   if(id!=='b'.repeat(32)||msg.type!=='claim'||msg.nonce.length!==36)throw Error('bad request');
   cb(JSON.parse(sessionStorage.getItem('sampleClip')));
  }}""")
  def review(kind,body=''):
   sample={"kind":kind,"title":"Sample page","url":"https://example.org/page?ref=abc","body":body}
   p.evaluate("(v)=>sessionStorage.setItem('sampleClip',JSON.stringify(v))",sample)
   p.goto('about:blank');p.goto(url)
   expect(p.get_by_text("Review your clip")).to_be_visible()
   assert p.url==base+'/clip',p.url
   assert p.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
  review('text','Hindi अभ्यास')
  btn("Discard").click()
  expect(p.get_by_text("Clip discarded")).to_be_visible()
  assert len(writes())==n
  review('text','Hindi अभ्यास')
  p.get_by_label('Title').fill("Revision")
  p.get_by_label('Passage').fill('किताब पढ़ें')
  link=p.get_by_label('Source URL')
  link.fill("https://user:secret@example.com");expect(btn("Save note")).to_be_disabled()
  link.fill('https://example.org/page')
  btn("Save note").click()
  expect(p.get_by_text("Saved to Library",exact=True)).to_be_visible()
  saved=writes()[n:]
  saved[0]["text"]=saved[0]["text"].replace("\r\n","\n")
  assert saved==[{'source_type':'text','text':'किताब पढ़ें\n\nSource · https://example.org/page'},{'title':'Revision'}]
  review("article")
  btn("Save article").click()
  expect(p.get_by_text("Saved to Library",exact=True)).to_be_visible()
  assert writes()[n+2:]==[{'source_type':'article','source_url':'https://example.org/page?ref=abc'},{'title':'Sample page'}]
  review("image",jpeg)
  btn("Save image").click()
  expect(p.get_by_text("Saved to Library",exact=True)).to_be_visible()
  assert writes()[n+4]['image'] and writes()[n+5]=={'title':'Sample page'}
  for kind,label in [('article','article'),('image','image')]:
   review(kind,jpeg if kind=="image" else "")
   auth('changed')
   btn("Save "+label).click()
   expect(p.locator(".clipFields [role=alert]")).to_contain_text("Account changed")
   auth('sample')
  assert len(writes())==n+6
  assert not errors,errors
  print('PASS',engine,'guest, invalid handoff, discard, edited Unicode, link, screenshot, no cross-account writes',flush=True)
  browser.close()
