"""End-to-end quiz checks on a real compiled reader with an isolated Library."""
import os,sys
from playwright.sync_api import sync_playwright,expect
base="http://127.0.0.1:3211"
def btn(s):return p.get_by_role("button",name=s,exact=True)
def original():
 suffix=p.locator(".quizStem").inner_text().strip()
 lines=[line for line in source.splitlines() if line.endswith(suffix)]
 assert len(lines)==1,(lines,suffix)
 return lines[0].split(" ")[0],lines[0]
with sync_playwright() as pw:
 for engine in sys.argv[1:] or ["chromium","webkit"]:
  browser=pw.chromium.launch(executable_path=os.getenv("SB_TEST_CHROME") or None) if engine=="chromium" else pw.webkit.launch()
  p=browser.new_page(viewport={"width":390 if engine=="webkit" else 1280,"height":810},has_touch=True,reduced_motion="reduce")
  p.set_default_timeout(15000)
  errors=[];sent=[]
  p.on("pageerror",lambda e:errors.append(str(e)))
  p.context.add_cookies([{"name":"sb-web-access","value":"sample","url":base}])
  p.goto(base+"/library/00000000-0000-4000-8000-000000000001")
  source=p.locator(".sourceText").inner_text()
  p.wait_for_load_state("networkidle")
  p.on('request',lambda r:sent.append(r.url) if r.method=="POST" else None)
  btn("Take quiz").click()
  btn("3").click()
  btn("Start quiz").click()
  for i in range(3):
   answer,line=original()
   p.get_by_role("radio",name=answer).check()
   btn("Check answer").click()
   expect(p.locator(".quizFeedback b").first).to_have_text("Correct")
   expect(p.locator(".quizQuote blockquote")).to_have_text(line)
   btn("See results" if i==2 else "Next question").click()
  expect(p.locator(".quizScore")).to_have_text("3/3")
  expect(p.get_by_role("button",name="Retry missed")).to_have_count(0)
  p.locator(".quizReview summary").first.click()
  p.locator(".quizQuote button").first.click()
  expect(p.locator(".studyMark")).to_be_visible()
  btn("Quiz results").click()
  btn("New quiz").click()
  p.get_by_role("button",name="Type answers").click()
  btn("3").click()
  btn("Start quiz").click()
  missed=""
  for i in range(3):
   answer,line=original()
   if i==1:missed=line
   field=p.locator(".quizForm input")
   field.fill("other" if i==1 else " "+answer.upper()+" ")
   field.press("Enter")
   btn("See results" if i==2 else "Next question").click()
  expect(p.locator(".quizScore")).to_have_text("2/3")
  btn("Retry missed (1)").click()
  answer,line=original()
  assert line==missed
  p.locator(".quizForm input").fill(answer)
  btn("Check answer").click()
  btn("See results").click()
  expect(p.locator(".quizScore")).to_have_text("1/1")
  assert not sent,sent
  p.mouse.click(2,2)
  expect(p.locator(".studyGuide")).to_have_count(0)
  btn("Study this source").click()
  btn("Quiz").click()
  expect(p.locator(".quizScore")).to_have_text("1/1")
  btn("Close study guide").click()
  p.reload()
  expect(btn("Take quiz")).to_be_visible()
  assert not errors,errors
  print("PASS",engine,"production reader, 3/3, source jump, 2/3, retry 1/1, no answer POST, outside close, tab, reload",flush=True)
  browser.close()
