"""Pointer tests on the bundled React app, including modal search and cancelled drags."""
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
import sys,os
with sync_playwright() as pw:
 for engine in (sys.argv[2:] or ['chromium','webkit']):
  browser=pw.chromium.launch(executable_path=os.getenv('SB_TEST_CHROME') or None) if engine=='chromium' else pw.webkit.launch()
  p=browser.new_page(viewport={'width':1360,'height':850},reduced_motion="reduce")
  p.set_default_timeout(6000)
  errors=[]
  p.on("pageerror",lambda e:errors.append(str(e)))
  p.goto(Path(sys.argv[1]).resolve().as_uri()+"#/library")
  p.evaluate("""()=>{const send=window.fetch;window.writes=[];window.fetch=async (url,opts)=>{
   if(url==='/collection-data'){
    const cmd=JSON.parse(opts.body);
    if(cmd.op!=='list'){writes.push(cmd);if(window.refuse)return Response.json({error:{code:'SELECTION_CHANGED'}},{status:409})}
   }
   return send(url,opts);
  }}""")
  def btn(t):return p.get_by_role("button",name=t,exact=True)
  def point(loc):
   r=loc.bounding_box()
   return r['x']+r['width']/2,r['y']+r['height']/2
  rail=p.locator('.rail')
  link=rail.locator('a[aria-label="Collections"]')
  toast=p.locator(".dropToast")
  board=p.locator(".dropBoard")
  def begin(loc,peek=False):
   loc.evaluate("el=>el.scrollIntoView({block:'center',behavior:'instant'})")
   loc.hover()
   x,y=point(loc)
   p.mouse.move(x,y);p.mouse.down();p.mouse.move(x+14,y+2,steps=3)
   expect(p.locator(".dropGhost")).to_be_visible()
   if peek:
    p.mouse.move(29,430,steps=4);expect(rail).to_have_attribute('data-peek','true')
    assert rail.bounding_box()['width']>190
   p.mouse.move(*point(link),steps=5)
   expect(board).to_be_visible()
   expect(board.locator('[data-drop-id=new]')).to_be_visible()
   expect(board).not_to_contain_text("First semester")
  def aim(label):
   dest=board.locator('[data-drop-id]').filter(has_text=label).first
   p.mouse.move(*point(dest),steps=5)
   expect(dest).to_have_attribute("data-over","true")
  def release():
   p.mouse.up();expect(board).to_have_count(0)
  def count():return p.evaluate("writes.length")
  def snap(label):
   if os.getenv("DRAG_SNAP"):p.screenshot(path=os.path.join(os.environ["DRAG_SNAP"],engine+'-'+label+'.png'))
  title=p.locator(".pageBody h2").first
  expect(title).to_have_text("How memory works")
  btn("Toggle navigation").click()
  expect(p.locator('.shelf')).to_have_attribute('data-collapsed','yes')
  begin(title,True);aim("Watch later");snap("peek")
  p.keyboard.press("Escape");release()
  assert count()==0 and rail.bounding_box()['width']<100
  begin(title,True);aim('Exam essentials');release()
  expect(toast).to_contain_text("Already in collection")
  assert count()==0
  begin(title,True);aim('Watch later');release()
  expect(toast).to_contain_text("Added to")
  toast.get_by_role("button",name="Undo").click()
  expect(toast).to_contain_text("Removed from")
  assert count()==2
  print("PASS",engine,"collapsed rail, escape, duplicate, drop and Undo",flush=True)
  btn("Toggle navigation").click()
  if rail.locator(".filesToggle").get_attribute("aria-expanded")=="false":btn("Files").click()
  pdf=rail.locator('.file[data-collect-type=pdf]').first
  begin(pdf);aim("New collection")
  expect(board.locator('[data-drop-id=new] small')).to_contain_text("Cognitive science")
  snap("new");release()
  dlg=p.locator('dialog.clDialog')
  expect(dlg.locator('.dropAttached')).to_contain_text("Cognitive science")
  assert count()==2
  p.mouse.click(2,2);expect(dlg).to_have_count(0)
  assert count()==2
  begin(pdf);aim("New collection");release()
  dlg.locator('input').fill('Exam essentials');btn("Create").click()
  expect(dlg.get_by_role('alert')).to_contain_text('already used')
  dlg.locator('input').fill('Study list');btn("Create").click()
  expect(toast).to_contain_text('Study list')
  expect(title).to_have_text("How memory works")
  pdf.focus();p.keyboard.press("Alt+Enter")
  expect(dlg.get_by_role("button",name="Study list")).to_have_attribute("aria-pressed","true")
  btn("Done").click()
  print("PASS",engine,"PDF, hover preview, cancel, conflict, atomic create and keyboard picker",flush=True)
  rail.locator('a[aria-label="Chat"]').click()
  draft=p.locator(".chatBox textarea").first
  draft.fill("Keep this draft")
  btn("Switch to dark mode").click()
  recent=rail.locator(".openChat").first
  begin(recent);aim("Study list");release();expect(toast).to_contain_text("Study list")
  expect(draft).to_have_value("Keep this draft")
  btn("Search conversations").click()
  search=p.locator(".findChats .openChat").nth(2)
  begin(search);aim("Study list");snap("search");release()
  expect(p.locator(".findChats")).not_to_be_visible()
  expect(draft).to_have_value("Keep this draft")
  assert p.evaluate("writes.at(-1).kind==='chats' && writes.at(-1).entry.endsWith('103')")
  print("PASS",engine,"recent, modal search, draft preserved",flush=True)
  p.evaluate("window.refuse=true")
  begin(recent);aim("Watch later");release()
  expect(toast).to_contain_text("selection has changed")
  n=count()
  begin(recent);p.mouse.move(940,260);release()
  assert count()==n
  p.evaluate("""async()=>{window.refuse=false;for(let i=0;i<25;i++)await fetch('/collection-data',{body:JSON.stringify({op:'create',files:[],chats:[],name:'Series '+i})})}""")
  begin(recent)
  r=board.locator(".dropList").bounding_box()
  p.mouse.move(r['x']+85,r['y']+r['height']-5)
  p.wait_for_function('() => document.querySelector(".dropList").scrollTop>110')
  p.keyboard.press("Escape");release()
  assert not errors,errors
  print("PASS",engine,"failed drop, outside release, edge scroll",flush=True)
  browser.close()
