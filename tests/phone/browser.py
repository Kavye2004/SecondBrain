from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import sys,traceback,os
errors=[]
with sync_playwright() as pw:
 for engine in sys.argv[1:]:
  b=pw.chromium.launch(executable_path=os.environ.get('SB_TEST_CHROME') or None) if engine=='chromium' else pw.webkit.launch()
  base='http://127.0.0.1:3182'
  def page(w=390,h=844):
   p=b.new_page(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,reduced_motion='reduce')
   p.request.get('http://127.0.0.1:4182/reset')
   p.set_default_timeout(10000)
   p.on('pageerror',lambda e: errors.append(str(e)[:220]))
   return p
  def auth(p):
   p.context.add_cookies([{'name':'sb-web-access','value':'sample','url':base}])
  def btn(s):return p.get_by_role('button',name=s,exact=True)
  def dot(sel):return p.locator(sel+' .rowDots')
  def sheet():return p.locator('dialog.actionSheet[open]')
  def action(x):sheet().get_by_role('button',name=x,exact=True).click()
  def check():
   expect(sheet()).to_be_visible()
   assert sheet().evaluate('n=>n.getBoundingClientRect().bottom<=innerHeight+1 && n.getBoundingClientRect().left>=0')
  def nav(n):
   if not p.locator('.rail').is_visible():btn('Toggle navigation').click()
   p.locator('.rail a[aria-label="'+n+'"]').click()
  def recent():
   if not p.locator('.rail').is_visible():btn('Toggle navigation').click()
   expect(dot('.chatRow').first).to_be_visible()
  def menu():
   for loc in [dot('.tree').first,dot('.tree').last]:
    loc.click();check();p.keyboard.press('Escape');expect(sheet()).to_have_count(0)
   assert p.locator('.tree .file').count()==33
   btn('Switch to dark mode').click()
   p.reload()
   expect(btn('Switch to light mode')).to_be_visible()
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
   btn('Grid view').click()
   expect(dot('.cards')).to_have_count(33)
   dot('.cards').first.click();check();p.mouse.click(1,1);expect(sheet()).to_have_count(0)
   p.locator('.tile').first.click();dot('dialog[open]').first.click();check();action('Rename');action('Cancel')
   btn('Close').last.click()
   btn('List view').click();dot('.rows').first.click();check();p.keyboard.press('Escape')
   btn('Explorer view').click()
   p.locator('.file').first.click()
   expect(p.locator('.pageBody .sourceText')).to_be_visible()
   btn('Study this source').click()
   expect(p.locator('.chapterLesson')).to_contain_text('Local AI is disabled')
   expect(p.locator('.sourceNotes')).to_contain_text('Working memory')
   sent=[]
   def inspect(r):
    if r.url.endswith('/references'):sent.append(r.post_data_json)
   p.on('request',inspect)
   btn('References').click()
   p.get_by_label('Exact quote').fill('Working memory')
   btn('Find').click()
   expect(p.locator('.refHit mark')).to_have_text('Working memory')
   p.get_by_label('Public DOI').fill('10.1126/science.1152408')
   btn('Review').click()
   btn('Cancel').click()
   btn('Review').click()
   assert not sent
   btn('Send to Crossref').click()
   expect(p.locator('.refRecord')).to_contain_text('DOI matched')
   assert sent==[{'mode':'doi','value':'10.1126/science.1152408','consent':True}],sent
   expect(p.locator('.refRecord a')).to_have_attribute('href','https://doi.org/10.1126/science.1152408')
   btn('Close study guide').click()
   btn('Reading settings').click()
   btn('Larger').click()
   btn('Serif').click()
   btn('Done').click()
   expect(p.locator('.pageBody .sourceText')).to_have_css('font-size','23px')
   btn('Focus mode').click()
   dot('.coverTools').click();check();p.keyboard.press('Escape')
   btn('Focus mode').click()
   nav('Chat')
   p.locator('.prompts button').first.click()
   expect(p.locator('.chatBox textarea')).to_have_value('What are the key ideas about memory?')
   btn('Clear draft').click()
   recent()
   expect(dot('.chatRow')).to_have_count(33)
   for loc in [dot('.chatRow').first,dot('.chatRow').last]:
    loc.click();check();p.keyboard.press('Escape')
  def changes():
   f=p.locator('.tree .fileLine').filter(has_text='failed')
   f.locator('.rowDots').click();action('Delete');action('Cancel');expect(f).to_have_count(1)
   f.locator('.rowDots').click();action('Rename')
   sheet().locator('input').fill('नया नाम');action('Save')
   expect(f).to_contain_text('नया नाम')
   p.reload();expect(f).to_contain_text('नया नाम')
   f.locator('.rowDots').click();action('Rename');action('Use original title');expect(f).to_contain_text('Morning lecture')
   f.locator('.rowDots').click();action('Delete');action('Delete item');expect(f).to_have_count(0)
   expect(dot('.tree')).to_have_count(32)
   p.locator('input[aria-label="Filter your library"]').fill('late passage')
   expect(dot('.tree')).to_have_count(31)
   nav('Chat');recent();dot('.chatRow').nth(1).click();action('Pin chat')
   expect(p.locator('.chatRow').first.locator('svg[aria-label=Pinned]')).to_have_count(1)
   dot('.chatRow').first.click();action('Rename');sheet().locator('input').fill('Semester 1');action('Save')
   expect(p.locator('.openChat').first).to_contain_text('Semester 1')
   p.locator('.openChat').first.click();dot('.currentActions').click();action('Unpin chat')
   expect(dot('.currentActions')).to_be_enabled();p.reload()
   dot('.currentActions').click();expect(sheet()).to_contain_text('Pin chat');action('Delete');action('Cancel')
   p.locator('.chatBox textarea').fill('keep draft')
   dot('.currentActions').click();expect(sheet().get_by_text('Delete',exact=True)).to_be_disabled();p.keyboard.press('Escape')
   nav('Library');p.locator('.tree .rowDots').first.click();action('Delete');action('Delete item')
   expect(dot('.tree')).to_have_count(31)
   nav('Chat');expect(p.locator('.chatBox textarea')).to_have_value('')
   recent();p.locator('.openChat').filter(has_text='Semester 1').first.click()
   expect(p.locator('.chatBox textarea')).to_have_value('keep draft')
   p.locator('.chatBox textarea').fill('');dot('.currentActions').click();action('Delete');action('Delete chat')
   expect(p).to_have_url(base+'/chat')
   recent();expect(dot('.chatRow')).to_have_count(32)
  def login():
   p.add_init_script("for (let key of ['sessionStorage','localStorage']) Object.defineProperty(window,key,{get(){throw Error('storage denied')}})")
   p.goto(base+'/library/00000000-0000-4000-8000-000000000001')
   p.wait_for_selector('html[data-interactive=yes]')
   p.locator('#email').fill('reader@example.invalid');p.locator('#password').fill('sample password')
   btn('Sign in').click()
   expect(p.locator('.sourceText')).to_contain_text('Working memory',timeout=9000)
   if p.locator('.sbArrival[open]').count():p.locator('.sbArrival button.primary').click()
   p.reload();expect(p.locator('.sourceText')).to_be_visible()
   p.locator('.accountTrigger').click();btn('Sign out').click();expect(p.locator('#email')).to_be_visible()
  for scenario,w,h in [(login,390,844),(changes,390,844),(menu,360,740),(menu,768,960),(menu,844,390),(menu,1440,900)]:
   p=page(w,h)
   try:
    if scenario!=login:auth(p);p.goto(base+'/library');p.wait_for_selector('.file')
    scenario()
    print('PASS',engine,scenario.__name__,w,h,flush=True)
   except Exception as exc:
    print('FAIL',engine,scenario.__name__,w,h,str(exc)[:550],p.url,flush=True)
    errors.append(scenario.__name__)
    traceback.print_exc(limit=2)
    p.screenshot(path=f'err{engine}{w}.png')
   p.close()
  b.close()

if errors: raise RuntimeError(errors)
