"""Test the self-contained Study preview with Python Playwright."""
import os,sys
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
with sync_playwright() as pw:
 for engine in (sys.argv[2:] or ['chromium','webkit']):
  b=pw.chromium.launch(executable_path=os.getenv('SB_TEST_CHROME') or None) if engine=='chromium' else pw.webkit.launch()
  for w in [390,1440]:
   p=b.new_page(viewport={'width':w,'height':850},has_touch=True,reduced_motion='reduce')
   p.set_default_timeout(12000)
   errors=[]
   p.on('pageerror',lambda e:errors.append(str(e)))
   p.on('request',lambda r:errors.append(r.url[:60]) if r.url.startswith('http') else None)
   p.goto(Path(sys.argv[1]).resolve().as_uri()+'#/library')
   def btn(label):return p.get_by_role('button',name=label,exact=True)
   if w==390:
    btn('Browse files').tap()
    p.locator('.tree .file').first.tap()
   btn('Study this source').click()
   btn('Passages').click()
   expect(p.locator('.studyIntro')).to_be_visible()
   btn('Explain').first.click()
   expect(p.locator('.lesson blockquote')).to_contain_text('Memory is a process')
   assert p.locator('.studyGuide').evaluate('el=>el.scrollWidth<=el.clientWidth+1')
   p.get_by_label('Find a passage').fill('Friday')
   btn('Find').click()
   expect(p.locator('.studyRow')).to_have_count(1)
   p.locator('.sourceJump').click()
   expect(p.locator('.studyMark')).to_contain_text('Friday')
   expect(p.locator('.studyGuide')).to_have_count(0)
   btn('Study this source').click()
   btn('Passages').click()
   p.get_by_label('Find a passage').fill('nothing-in-the-document')
   btn('Find').click()
   expect(p.get_by_text('No matching passages.',exact=False)).to_be_visible()
   btn('Clear').click()
   expect(p.locator('.studyIntro')).to_be_visible()
   p.keyboard.press('Escape')
   expect(p.locator('.studyGuide')).to_have_count(0)
   assert not errors,errors
   print('PASS study, search, linked source, explanation, empty state, Escape',engine,w,flush=True)
   p.close()
  b.close()
