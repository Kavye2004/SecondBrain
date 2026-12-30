"""Offline interaction checks. Pass the generated demo HTML as the first argument."""
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
import sys,os
with sync_playwright() as pw:
 for engine in (sys.argv[2:] or ['chromium','webkit']):
  b=pw.chromium.launch(executable_path=os.getenv('SB_TEST_CHROME') or None) if engine=='chromium' else pw.webkit.launch()
  p=b.new_page(viewport={'width':1440,'height':900},has_touch=True,reduced_motion='reduce')
  p.set_default_timeout(5000)
  errors=[]
  p.on('pageerror', lambda e:errors.append(str(e)))
  p.goto(Path(sys.argv[1]).resolve().as_uri()+'#/login')
  def button(name):return p.get_by_role('button',name=name,exact=True)
  def grip(pane):return p.locator('.grip-'+pane)
  def value(pane):return int(grip(pane).get_attribute('aria-valuenow'))
  def drag(pane,n):
   g=grip(pane)
   expect(g).to_be_visible()
   rect=g.bounding_box()
   x,y=rect['x']+rect['width']/2,rect['y']+rect['height']/2
   p.mouse.move(x,y);p.mouse.down();p.mouse.move(x+n,y,steps=5);p.mouse.up()
  button('Switch to dark mode').click()
  p.get_by_text('Open sample library',exact=False).click()
  expect(button('Switch to light mode')).to_be_visible()
  reader=p.locator('.pageBody')
  expect(reader).to_be_visible()
  before=reader.bounding_box()['width']
  initial={}
  for pane in ['rail','links']:
   initial[pane]=value(pane)
   drag(pane,-32 if pane=='links' else 32)
   expect(grip(pane)).to_have_attribute('aria-valuenow',str(initial[pane]+32))
  assert abs(before-reader.bounding_box()['width']-64)<2
  p.wait_for_timeout(250);p.reload()
  for pane in initial:expect(grip(pane)).to_have_attribute('aria-valuenow',str(initial[pane]+32))
  grip('rail').press('ArrowLeft')
  assert value('rail')==initial['rail']+22
  grip('links').dblclick()
  expect(grip('links')).to_have_attribute('aria-valuenow',str(initial['links']))
  button('Resize panes').click()
  p.get_by_role('slider',name='Navigation size').press('Home')
  assert value('rail')==264
  button('Reset all widths').click();button('Done').click()
  for pane in initial:assert value(pane)==initial[pane]
  button('Search chats').click();button('Close search').click()
  expect(p.locator('.chatRow').first).to_be_visible()
  p.locator('.rail a[aria-label="Brain map"]').click()
  expect(grip('map')).to_be_visible()
  n=value('map');drag('map',-32)
  assert value('map')==n+32
  p.locator('.rail a[aria-label="Library"]').click()
  expect(reader).to_be_visible()
  expect(grip('links')).to_be_visible()
  expect(grip('files')).to_have_count(0)
  for width,count in [(1920,2),(1150,2),(1120,2),(1024,1),(961,1),(768,0),(760,0),(390,0)]:
   p.set_viewport_size({'width':width,'height':850})
   expect(p.locator('.grip:visible')).to_have_count(count)
   if count==2:
    p.wait_for_function("""() => {
     const article=document.querySelector('.pageBody').getBoundingClientRect();
     const links=document.querySelector('#pane-links').getBoundingClientRect();
     return article.right+10<=links.left;
    }""")
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  p.locator('.mobileRoutes a[href="#/chat"]').tap()
  expect(p.locator('.chatBox')).to_be_visible()
  assert not errors,errors
  b.close()
  print('PASS controls, widths, reload, shortcuts, responsive layout',engine,flush=True)
