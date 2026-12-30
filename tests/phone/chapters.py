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
   p.goto(Path(sys.argv[1]).resolve().as_uri()+"#/lesson")
   def btn(label):return p.get_by_role('button',name=label,exact=True)
   expect(btn('References')).to_have_attribute('aria-pressed','true')
   btn('Chapter notes').click()
   cover=p.locator('.chapterCover h3')
   expect(cover).to_have_text('Active recall')
   assert p.locator('.chapterBody').evaluate('el=>el.scrollWidth<=el.clientWidth+1')
   btn('Explain this section').click()
   expect(p.locator('.recallAnswer')).to_have_count(0)
   btn('Reveal answer').click()
   expect(p.locator('.recallAnswer .noteLink')).to_be_visible()
   btn('Hide answer').click()
   with p.expect_download() as d:btn('Download').click()
   notes=Path(d.value.path()).read_text()
   assert 'AI explanation' in notes and 'Retrieval practice' in notes and 'Spacing your practice' not in notes
   btn('Next →').click()
   expect(cover).to_have_text('Spacing your practice')
   expect(p.locator('.recall')).to_have_count(0)
   if w==390:p.get_by_label('Choose chapter').select_option('2')
   else:p.get_by_role('navigation',name='Chapter outline').get_by_role('button').nth(2).click()
   expect(cover).to_have_text('Learning from mistakes')
   btn('← Previous').click()
   expect(cover).to_have_text('Spacing your practice')
   btn('← Previous').click()
   expect(cover).to_have_text('Active recall')
   p.locator('.sourceNotes .noteLink').first.click()
   expect(p.locator('.studyMark')).to_contain_text('Retrieval practice')
   expect(p.locator('.studyGuide')).to_have_count(0)
   assert not errors,errors
   print(engine,w,'chapter navigation, recall, export and reader link passed')
   p.close()
  b.close()
