from pathlib import Path
from playwright.sync_api import sync_playwright,expect
import os,time
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('SB_TEST_CHROME') or None)
 base='http://127.0.0.1:3182'
 for mode in ['provider','blocked','offline','expired','slow','small','large']:
  Path('api-fixture-mode').write_text(mode)
  p=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
  p.on('pageerror',lambda e:print('ERROR',str(e)[:130]))
  p.route('https://accounts.google.com/**',lambda route:route.abort())
  if mode=='blocked':p.route('**/*.js*',lambda r:r.abort())
  if mode!='provider':p.context.add_cookies([{'name':'sb-web-access','value':'sample','url':base}])
  responses=[]
  p.on('response',lambda r:responses.append((r.url,r.status,r.headers.get('content-type',''))) if '/_next/static/' in r.url else None)
  for j in range(2 if mode in ['small','large'] else 1):
   t=time.monotonic()
   r=p.goto(base+'/library',wait_until='commit')
   if mode=='provider':
    expect(p.locator('.googleAccess')).to_contain_text('unavailable',timeout=17000)
    expect(p.locator('#password')).to_be_enabled()
   elif mode in ['offline','slow']:expect(p.get_by_text('Library unavailable')).to_be_visible(timeout=20000)
   elif mode=='blocked':expect(p.locator('.early a').first).to_be_visible()
   elif mode=='expired':expect(p.locator('#password')).to_be_visible()
   else:
    expect(p.get_by_role('button',name='Browse files')).to_be_visible()
    p.get_by_role('button',name='Browse files').click()
    expect(p.locator('.rail .tree .file').first).to_be_visible()
    assert p.locator('.paper').count()==0
    assert all(status==200 and ('javascript' in content if '.js' in url else 'css' in content if '.css' in url else True) for url,status,content in responses)
   print('PASS',mode,j,round((time.monotonic()-t)*1000),len(r.body()),p.evaluate('performance.getEntriesByType("navigation").map(n=>[Math.round(n.responseStart),n.encodedBodySize])'),len(responses),flush=True)
  p.close()
