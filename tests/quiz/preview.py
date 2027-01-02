"""Exercise the actual offline build with sample data and no network access."""
import os,sys
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
url=Path(sys.argv[1]).resolve().as_uri()
def btn(name):return p.get_by_role('button',name=name,exact=True)
def snap(name):
 if os.getenv("QUIZ_SCREENSHOTS"):p.screenshot(path=f'{name}-{w}.png')
def fits():
 assert p.evaluate('''()=>[...document.querySelectorAll('.studyGuide,.quizBody,.studySwitch,.quizForm,.quizOptions')].every(n=>n.scrollWidth<=n.clientWidth+1)''')
with sync_playwright() as pw:
 for engine in sys.argv[2:] or ['chromium','webkit']:
  b=pw.chromium.launch(executable_path=os.getenv("SB_TEST_CHROME") or None) if engine=="chromium" else pw.webkit.launch()
  for w in [375,1366,320]:
   p=b.new_page(viewport={"width":w,"height":830},has_touch=True,reduced_motion="reduce")
   p.set_default_timeout(11000)
   errors=[]
   p.on('pageerror',lambda e:errors.append(str(e)))
   p.on('request',lambda r:errors.append(r.url[:70]) if r.url.startswith("http") else None)
   p.goto(url+'#/quiz')
   btn('Start quiz').wait_for()
   fits();snap("setup")
   btn('3').click()
   btn('Start quiz').click()
   expect(btn("Check answer")).to_be_disabled()
   fits();snap("question")
   for i in range(3):
    if i==0:
     btn('Skip').click()
     expect(p.locator('.quizFeedback')).to_contain_text('Skipped')
     snap("feedback")
     answer=p.locator('.quizQuote blockquote').inner_text()
     p.locator('.quizQuote button').click()
     expect(p.locator('.studyMark')).to_have_text(answer)
     btn('Resume quiz').click()
     expect(p.locator('.quizQuote blockquote')).to_have_text(answer)
    else:
     if p.locator('.quizOptions').count():
      p.locator('.quizOptions label').first.click()
     else:p.locator('.quizForm input').fill("wrong word")
     btn("Check answer").click()
    fits()
    btn("Next question" if i<2 else "See results").click()
   expect(p.locator('.quizReview')).to_have_count(3)
   fits();snap("score")
   p.locator('.quizReview summary').first.click()
   expect(p.locator('.quizQuote blockquote').first).to_have_text(answer)
   p.get_by_role('button',name="Retry missed").click()
   expect(p.locator("progress")).to_have_attribute("value","0")
   p.keyboard.press('Escape')
   expect(p.locator('dialog[open]')).to_have_count(0)
   btn("Switch to dark mode").click()
   btn("Resume quiz").click()
   btn("Skip").click()
   fits();snap("dark")
   p.locator("body").press("Escape")
   p.reload()
   btn("Take quiz").click()
   p.get_by_role('button',name="Type answers").click()
   btn("3").click()
   btn("Start quiz").click()
   for i in range(3):
    field=p.locator('.quizForm input')
    field.fill('    ')
    expect(btn('Check answer')).to_be_disabled()
    field.fill('wrong answer')
    field.press("Enter")
    expect(p.locator(".quizFeedback")).to_contain_text("Review this answer")
    btn("Next question" if i<2 else "See results").click()
   expect(p.locator(".quizScore")).to_have_text("0/3")
   btn("New quiz").click()
   expect(btn("Start quiz")).to_be_visible()
   assert not errors,errors
   print("PASS",engine,w,"setup, options, skip, source jump, retry, dark, type, reset, offline",flush=True)
   p.close()
  b.close()
