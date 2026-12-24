"""Serves pages-out the way GitHub Pages does and compares its search with the real server's."""
import http.server, os, threading, sys, urllib.parse
from playwright.sync_api import sync_playwright
B='/uae-property-demo'; R=os.path.abspath('pages-out'); FULL='http://localhost:3000'
class H(http.server.SimpleHTTPRequestHandler):
    def translate_path(s,p):
        p=urllib.parse.unquote(p.split('?')[0]); f=R+p[len(B):] if p.startswith(B) else R+'/none'
        return f+'.html' if os.path.isfile(f+'.html') else f
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',3200),H); threading.Thread(target=srv.serve_forever,daemon=True).start()
U='http://127.0.0.1:3200'+B; bad=[]
def ok(c,m): print(('PASS ' if c else 'FAIL ')+m); c or bad.append(m)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROME') or None); c=b.new_context(viewport={'width':390,'height':844}); g=c.new_page(); errs=[]; g.on('pageerror',lambda e:errs.append(str(e)))
    g.goto(U+'/'); g.wait_for_url('**/en'); g.fill('.searchbar [name=q]','Marina'); g.click('.searchbar button'); g.wait_for_url('**/en/search?**'); g.wait_for_timeout(500); ok(0<g.locator('.card').count()<12,'home search works')
    for q in ['','emirate=dubai&purpose=sale&max=2000000&beds=1','minYield=6','verified=1','completion=offplan&handover=2028','type=villa&furnished=1','q=دبي','tenure=usufruct','plan=1&minSize=1000','page=2']:
        t=c.request.get(f'{FULL}/api/v1/listings?{q}').json()['total']; g.goto(f'{U}/ar/search?{q}'); g.wait_for_timeout(400); n=int(g.locator('h1').inner_text().split()[0]); ok(n==t,f'same count as the server ({n}): {q}')
    g.goto(U+'/en/search?view=map'); g.wait_for_selector('.pin'); g.locator('.pin').first.click(force=True); h=g.locator('.leaflet-popup-content a').get_attribute('href'); ok(h.startswith(B),'map pins link correctly')
    g.goto(U+'/en/search'); g.wait_for_timeout(400); [g.locator('.card-foot .link').nth(i).click() for i in range(2)]; g.click('.compare-bar'); g.wait_for_url('**/compare?**'); g.wait_for_selector('thead th >> nth=2'); ok(g.locator('thead th').count()==3,'compare works')
    g.goto(U+'/en/search'); g.locator('.card-link').first.click(); g.wait_for_url('**/property/*'); g.wait_for_selector('.headline'); x=g.locator('main').inner_text(); ok('switched off' in x and g.locator('main form').count()==0,'no dead forms')
    g.goto(U+'/en/invest'); a=g.locator('.headline strong').inner_text(); g.fill('.calc-in input >> nth=0','3000000'); ok(a!=g.locator('.headline strong').inner_text(),'calculator works')
    g.click('.menu summary'); g.click('.menu a[lang=ar]'); g.wait_for_url('**/ar/invest'); ok(g.locator('html').get_attribute('dir')=='rtl','language switch works'); g.goto(U+'/ar'); g.screenshot(path='/tmp/s/pages.png'); ok(not errs,f'no browser errors {errs[:2]}')
sys.exit(bool(bad))
