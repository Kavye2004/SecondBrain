"""Exercise the real workspace components with an offline sample dataset."""
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
import os,sys
with sync_playwright() as pw:
 for engine in (sys.argv[2:] or ['chromium','webkit']):
  browser=pw.chromium.launch(executable_path=os.getenv('SB_TEST_CHROME') or None) if engine=='chromium' else pw.webkit.launch()
  for width in [1440,390,1120,320]:
   p=browser.new_page(viewport={'width':width,'height':840},has_touch=True,reduced_motion='reduce')
   p.set_default_timeout(6500)
   errors=[]
   p.on("pageerror",lambda error:errors.append(str(error)))
   p.goto(Path(sys.argv[1]).resolve().as_uri()+'#/chat')
   def btn(name):return p.get_by_role('button',name=name,exact=True)
   def rail():
    if not p.locator('.rail').is_visible():btn('Toggle navigation').click()
   def nav(name):
    rail();p.locator('.rail a[aria-label="'+name+'"]').click()
   def dismiss(trigger,selector,close):
    box=p.locator(selector)
    for outside in [True,False]:
     trigger.click();expect(box).to_be_visible()
     if outside:p.mouse.click(1,1)
     else:box.get_by_role("button",name=close,exact=True).click()
     expect(box).not_to_be_visible()
   expect(p.locator('.chatStart')).to_be_visible()
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
   if width in [1120,390]:btn('Switch to dark mode').click()
   dismiss(btn('Choose sources'),'.pickSources','Close source picker')
   dismiss(btn('Search conversations'),'.findChats','Close search')
   dismiss(btn('New item'),'dialog[aria-label="New item"]','Close')
   dismiss(p.locator('.accountTrigger'),'#accountPanel','Close account')
   dismiss(btn('Quick open'),'dialog.palette','Close')
   rail()
   expect(p.locator('.recentSlot .openChat')).to_have_count(16)
   btn('Recent').click();expect(p.locator('.recentSlot .openChat')).to_have_count(0)
   btn('Recent').click()
   p.locator('.recentSlot .openChat').first.click()
   expect(p.locator('.exchange')).to_have_count(7)
   p.wait_for_function('scrollY>50')
   assert p.locator('.chatLog').evaluate('el=>el.scrollHeight<=el.clientHeight+1 && getComputedStyle(el).overflowY==="visible"')
   p.evaluate('scrollTo(0,0)')
   expect(p.locator('.askBar')).to_be_in_viewport()
   p.locator('.chatBox textarea').fill('unsent')
   btn('Search conversations').click()
   p.get_by_label('Search saved chats').fill('revision plan')
   p.locator('.findChats .openChat').filter(has_text='Exam revision plan').first.click()
   expect(p.locator('.chatNav h2')).to_have_text('Exam revision plan')
   btn('Search conversations').click()
   p.get_by_label('Search saved chats').fill('memory stick')
   expect(p.locator('.findChats .openChat')).to_have_count(1)
   p.locator('.findChats .openChat').click()
   expect(p.locator('.chatBox textarea')).to_have_value('unsent')
   btn('New chat').click()
   expect(p.locator('.chatStart')).to_be_visible()
   expect(p.locator('.chatBox textarea')).to_have_value('')
   nav('Library')
   if width<=760:
    btn('Browse files').click()
    p.locator('.file').first.click()
   conn=p.locator('.connections')
   expect(conn).to_be_visible()
   if width>=1120:
    dismiss(btn('Resize panes'),'.paneDialog','Close')
    p.locator('.grip-links').press('ArrowLeft')
    before=conn.bounding_box()['width']
    reader=p.locator('.pageBody').bounding_box()['width']
   btn('Close connections').click()
   expect(conn).to_have_count(0)
   if width>=1120:
    assert p.locator('.pageBody').bounding_box()['width']>reader+180
    expect(p.locator('.grip-links')).to_have_count(0)
    p.reload();expect(btn('Show connections')).to_be_visible()
   btn('Show connections').click()
   expect(conn).to_be_visible()
   if width>=1120:assert abs(conn.bounding_box()['width']-before)<=1
   dismiss(btn('Reading settings'),'.readingTools','Close')
   dismiss(p.locator('.studyTrigger'),'.studyGuide','Close study guide')
   dismiss(p.locator('.coverTools .rowDots'),'.actionSheet','Close actions')
   p.locator('.coverTools .rowDots').click();btn('Move to Trash').click();p.mouse.click(1,1)
   expect(p.locator('dialog[open]')).to_have_count(0)
   expect(p.locator('.sourceText')).to_be_visible()
   nav('Chat');expect(p.locator('.chatStart')).to_be_visible()
   assert not errors,errors
   print("PASS",engine,width,"recent, scroll, search, draft, panels and connections",flush=True)
   p.close()
  browser.close()
