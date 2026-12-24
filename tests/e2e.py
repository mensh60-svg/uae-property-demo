"""End-to-end run against a seeded server: python3 tests/e2e.py [screenshot_dir]"""
import os, sys, re, json, time
from playwright.sync_api import sync_playwright
B=os.environ.get('SITE_URL','http://localhost:3000'); PW=os.environ['DEMO_PASSWORD']; S=sys.argv[1] if len(sys.argv)>1 else None
n=0
def ok(c,m):
    global n; n+=1; print(('PASS ' if c else 'FAIL ')+m)
    if not c: bad.append(m)
bad=[]; errs=[]
png=bytes.fromhex('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360606060000000050001a5f645400000000049454e44ae426082')
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROME') or None)
    def ctx(w=1280,h=900):
        c=b.new_context(viewport={'width':w,'height':h}); pg=c.new_page()
        pg.on('pageerror',lambda e:errs.append(f'{pg.url}: {e}')); return c,pg
    def login(pg,who,l='en'):
        pg.goto(f'{B}/{l}/login'); pg.fill('[name=email]',f'{who}@example.com'); pg.fill('[name=password]',PW); pg.click('main form button'); pg.wait_for_url('**/dashboard')
    def shot(pg,name,full=False):
        if S: pg.screenshot(path=f'{S}/{name}.png',full_page=full)
    c,pg=ctx()
    pg.goto(B); ok(pg.url.endswith('/en'),'root redirects to English'); shot(pg,'home')
    pg.fill('.searchbar [name=q]','Marina'); pg.click('.searchbar button'); pg.wait_for_url('**/search?**'); ok(pg.locator('.card').count()>0,'keyword search returns listings')
    api=lambda s: c.request.get(f'{B}/api/v1/listings?{s}').json()
    r=api('emirate=dubai&purpose=sale&max=2000000&beds=1'); ok(r['total']>0 and all(x['emirate']=='dubai' and x['purpose']=='sale' and x['price_aed']<=2e6 and x['bedrooms']>=1 for x in r['items']),'filters combine correctly')
    r=api('minYield=6&sort=yield'); y=[x['gross_yield_estimate'] for x in r['items']]; ok(y and min(y)>=.06 and y==sorted(y,reverse=True),'yield filter and sort')
    r=api('verified=1'); ok(r['total']>0 and all(x['trust'] in('documents_reviewed','official') for x in r['items']),'verified filter excludes expired and unchecked')
    ok(api('q=%27%3B+drop+table+users%3B--')['total']==0 and api('min=abc&page=-4&type=zzz')['total']>0,'hostile query strings are harmless')
    ok(not any(x['trust']=='official' for q in range(1,6) for x in api(f'page={q}')['items']),'no demo listing claims an official check')
    pg.goto(f'{B}/en/search'); shot(pg,'search'); pg.goto(f'{B}/en/search?view=map'); pg.wait_for_selector('.pin'); ok(pg.locator('.pin').count()>=15,'map shows community pins'); pg.goto(f'{B}/en/search?view=list'); ok(pg.locator('tbody tr').count()==12,'list view')
    sale=api('purpose=sale&type=apartment&completion=ready')['items'][0]['id']
    pg.goto(f'{B}/en/property/{sale}?ref=cairo-01'); shot(pg,'property',True)
    before=pg.locator('.headline strong').inner_text(); pg.fill('.calc-in input >> nth=5','400000'); ok(pg.locator('.headline strong').inner_text()!=before,'calculator updates live')
    dub=api('emirate=dubai&purpose=sale')['items'][0]['id']; pg.goto(f'{B}/en/property/{dub}')
    pg.fill('#contact [name=name]','Test Visitor'); pg.fill('#contact [name=email]','visitor@example.com'); pg.fill('#contact [name=viewing]','2027-01-10T15:30'); pg.check('#contact [name=consent]'); pg.click('#contact button'); pg.wait_for_url('**ok=sent**'); ok(pg.locator('#contact .ok').is_visible(),'visitor sends an inquiry')
    pg.click('#report summary'); pg.click('#report button'); pg.wait_for_url('**ok=reported**'); ok(True,'visitor reports a listing')
    pg.goto(f'{B}/en/search'); 
    for i in range(3): pg.locator('.card-foot .link').nth(i).click()
    pg.click('.compare-bar'); pg.wait_for_url('**/compare?**'); ok(pg.locator('thead th').count()==4,'compare three properties'); shot(pg,'compare')
    pg.goto(f'{B}/en/dashboard'); ok('/login' in pg.url,'dashboard needs sign-in')
    pg.goto(f'{B}/en/login'); pg.fill('[name=email]','admin@example.com'); pg.fill('[name=password]','wrong-password'); pg.click('main form button'); pg.wait_for_url('**e=e_credentials'); ok(True,'wrong password refused')
    mail=f'new{int(time.time())}@example.com'; pg.goto(f'{B}/en/register'); pg.fill('[name=name]','New Investor'); pg.fill('[name=email]',mail); pg.fill('[name=password]','long-test-password'); pg.check('[name=consent]')
    pg.evaluate("document.querySelector('[name=role]').innerHTML='<option value=admin selected>x</option>'"); pg.click('main form button'); pg.wait_for_url('**/dashboard'); ok(pg.locator('text=Saved properties').count()==1 and pg.locator('text=Audit log').count()==0,'a forged admin role at sign-up is ignored')
    pg.goto(f'{B}/en/property/{dub}'); pg.click('.prop-head form button'); pg.wait_for_selector('[aria-pressed=true]:has-text("Saved")'); pg.goto(f'{B}/en/invest'); pg.fill('form.row [name=name]','My case'); pg.click('form.row button'); pg.wait_for_url('**/dashboard'); ok(pg.locator('.card').count()==1 and pg.locator('text=My case').count()==1,'favourite and analysis are saved')
    c2,br=ctx(); login(br,'broker'); shot(br,'broker'); ld=br.locator('.lead:has-text("Test Visitor")').first; ok(ld.count()==1,'the inquiry reaches the right agency'); ld.locator('summary').click(); ok('cairo-01' in ld.inner_text(),'referral code follows the visitor to another listing'); ok('3:30' in ld.inner_text(),'viewing time is shown in UAE time')
    ld.locator('[name=stage]').select_option('qualified'); ld.locator('[name=note]').fill('Called back'); ld.locator('button').click(); br.wait_for_timeout(1200); br.reload(); q=br.locator('.board section').nth(2); ok('Test Visitor' in q.inner_text(),'lead moves through the pipeline')
    def submit(ref,permit=True,off=False,files=None,ar='شقة للاختبار'):
        br.goto(f'{B}/en/dashboard/new'); br.locator('[name=community]').select_option(label='Dubai Marina')
        for k,v in {'title_en':'Test flat '+ref,'title_ar':ar,'price':'1500000','size':'900','beds':'1','property_ref':ref}.items(): br.fill(f'[name={k}]',v)
        if permit: br.fill('[name=permit_no]','TEST-1'); br.fill('[name=permit_expires_on]','2027-12-01')
        if off: br.locator('[name=completion]').select_option('offplan'); br.fill('[name=handover]','2028-06-01')
        if files: br.set_input_files('[name=photos]',files.get('p',[])); br.set_input_files('[name=documents]',files.get('d',[]))
        br.click('main form button'); br.wait_for_selector('.form2 .alert, .ok')
        return 'submitted' if 'ok=submitted' in br.url else br.inner_text('.form2 .alert')
    R=f'T{int(time.time())}'
    ok('permit number' in submit(R,permit=False),'Dubai listing without a permit is blocked'); ok(br.input_value('[name=title_en]')=='Test flat '+R,'a blocked form keeps what was typed'); shot(br,'blocked')
    ok('escrow account' in submit(R,off=True),'Dubai off-plan without escrow is blocked')
    f=lambda n,m,d:{'name':n,'mimeType':m,'buffer':d}
    ok('Photos must be' in submit(R,files={'p':[f('x.png','image/png',b'<script>alert(1)</script>')]}),'a script renamed .png is refused')
    ok('submitted' in submit(R,files={'p':[f('a.png','image/png',png)],'d':[f('deed.pdf','application/pdf',b'%PDF-1.4 test')]}),'valid listing goes to review')
    ok('already has a listing' in submit(R.lower()),'duplicate property reference is caught')
    c3,ad=ctx(); login(ad,'admin'); card=ad.locator(f'.review:has-text("{R}")'); ok(card.count()==1,'listing appears in the review queue'); shot(ad,'admin')
    doc=card.locator('a.tag:has-text("deed.pdf")').get_attribute('href'); lid=card.locator('h3 a').get_attribute('href').split('/')[-1]
    ok(c.request.get(B+doc).status==404 and c3.request.get(B+doc).status==200,'ownership documents are private to reviewers and the agency'); ok(c.request.get(f'{B}/en/property/{lid}').status==404,'unpublished listing is hidden')
    row=card.locator('.checkrow').first; row.locator('[name=status]').select_option('official'); row.locator('button').click(); ad.wait_for_url('**e=officialNote'); ok(True,'"official" is refused without evidence')
    card=ad.locator(f'.review:has-text("{R}")'); card.locator('button[value=approve]').click(); ad.wait_for_timeout(1500); ok(c.request.get(f'{B}/en/property/{lid}').status==200,'approved listing is live'); ad.reload(); ok('listing.approve' in ad.inner_text('main'),'approval is in the audit log')
    ok(c2.request.get(f'{B}/en/dashboard').ok and 'Audit log' not in br.inner_text('main'),'broker cannot see the admin panel')
    ca,ar=ctx(); ar.goto(f'{B}/ar'); ok(ar.locator('html').get_attribute('dir')=='rtl','Arabic is right-to-left'); shot(ar,'home_ar'); ar.goto(f'{B}/ar/invest'); shot(ar,'invest_ar')
    cm,m=ctx(390,844)
    for path in ['/en','/ar','/en/search','/ar/search?view=list',f'/en/property/{sale}',f'/ar/property/{sale}','/ar/invest','/ar/trust','/en/area/sharjah','/en/login']:
        m.goto(B+path); o=m.evaluate('document.documentElement.scrollWidth-innerWidth'); ok(o<=0,f'no sideways scroll on a phone: {path}')
    m.goto(f'{B}/en'); shot(m,'m_home'); m.goto(f'{B}/ar/property/{sale}'); shot(m,'m_prop_ar',True); login(m,'broker','ar'); shot(m,'m_broker_ar'); login(m,'admin','ar'); ok(m.evaluate('document.documentElement.scrollWidth-innerWidth')<=0,'admin fits a phone in Arabic')
    ok(not errs,f'no browser errors {errs[:3]}'); b.close()
print(f'{n-len(bad)}/{n} passed'); sys.exit(1 if bad else 0)
