"""Listing manager on a real-mode server with an empty catalogue: python3 tests/listings.py <base_url> [shots]"""
import io, os, sys, re, urllib.parse
from datetime import date, timedelta
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
B=sys.argv[1]; S=sys.argv[2] if len(sys.argv)>2 else None; bad=[]; errs=[]
def ok(c,m): print(('PASS ' if c else 'FAIL ')+m); c or bad.append(m)
def pic(c,big=False):
    im=Image.effect_noise((4000,3000),70).convert('RGB') if big else Image.new('RGB',(1200,800),c)
    d=ImageDraw.Draw(im); [d.rectangle([x*im.width//6+20,im.height//3+x%3*60,(x+1)*im.width//6-20,im.height],fill=(30+x*20,60+x*12,90)) for x in range(6)]; o=io.BytesIO(); im.save(o,'JPEG',quality=96 if big else 85); return o.getvalue()
F=lambda n,b:{'name':n,'mimeType':'image/jpeg','buffer':b}
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROME') or None)
    def page(w=1280,h=900): c=b.new_context(viewport={'width':w,'height':h}); g=c.new_page(); g.on('pageerror',lambda e:errs.append(str(e))); return g
    def login(g,e,pw): g.goto(f'{B}/en/login'); g.fill('[name=email]',e); g.fill('[name=password]',pw); g.click('main form button'); g.wait_for_url('**/dashboard')
    shot=lambda g,n,full=True: S and g.screenshot(path=f'{S}/{n}.png',full_page=full)
    v=page(); api=lambda q='': v.request.get(f'{B}/api/v1/listings?{q}').json(); base=api()['total']
    a=page(); login(a,os.environ['ADMIN_EMAIL'],os.environ['ADMIN_PASSWORD'])
    def fill(g,d,photos=()):
        for k,x in d.items():
            el=g.locator(f'form.form2 [name={k}]')
            el.select_option(label=x) if k=='community' else el.select_option(x) if k in('completion','type','purpose','tenure') else el.fill(str(x))
        if photos: g.set_input_files('[name=photos]',list(photos))
    save=lambda g:(g.click('form.form2 > button'),g.wait_for_selector('.form2 .alert, .manage-find ~ *, .ok',timeout=60000))
    exp=str(date.today()+timedelta(200)); D={'title_en':'Sea-view apartment','title_ar':'شقة بإطلالة بحرية','community':'Palm Jumeirah','completion':'offplan','price':3250000,'size':1450,'beds':2,'baths':3,'desc_en':'First line.\nSecond line.','desc_ar':'وصف العقار.','developer':'Test Developer','payment_plan':'10% on booking, 50% during construction, 40% on handover','handover':'2028-09-30','property_ref':'PJ-1','permit_no':'P-1','permit_expires_on':exp,'escrow_ref':'E-1'}
    a.goto(f'{B}/en/dashboard/new'); big=pic((0,0,0),True); fill(a,D,[F('one.jpg',pic((120,170,200))),F('phone.jpg',big),F('three.jpg',pic((210,170,120)))]); save(a)
    ok('ok=saved' in a.url,f'administrator adds a listing with a {len(big)//10**6} MB phone photo'); shot(a,'l_manage')
    lid=a.locator('.manage li a.btn').first.get_attribute('href').split('/')[-1]
    a.goto(f'{B}/en/dashboard/new'); fill(a,{**D,'title_en':'Garden villa','title_ar':'فيلا بحديقة','community':'Dubai Hills Estate','completion':'ready','type':'villa','price':7800000,'size':3900,'beds':4,'property_ref':'DH-1','permit_no':'P-2'},[F('v.jpg',pic((150,190,150)))]); save(a)
    ok(api()['total']==base+2,'both are live without touching code')
    one=lambda q:[x['title']['en'] for x in api(q)['items']]
    ok('Sea-view apartment' in one('community=palm-jumeirah') and 'Garden villa' not in one('community=palm-jumeirah'),'filter by location'); ok(one('min=5000000&max=8000000&beds=4&community=dubai-hills-estate')==['Garden villa'],'filter by price range and bedrooms'); ok('Garden villa' not in one('completion=offplan') and 'Sea-view apartment' in one('completion=offplan'),'filter by status'); ok(one('q=palm')==['Sea-view apartment'],'search by text')
    v.goto(f'{B}/en/search'); c=v.locator('.card:has-text("Sea-view")').inner_text(); ok(all(x in c for x in ['AED 3,250,000','Palm Jumeirah','2','1,450','Off-plan']),'card shows price, location, bedrooms, size and status'); shot(v,'l_grid')
    v.goto(f'{B}/en/property/{lid}'); t=v.inner_text('main'); ok('Test Developer' in t and '50% during construction' in t and 'Second line.' in t,'detail page shows developer, payment plan and description'); ok(v.locator('.g-thumbs button').count()==3,'gallery has three photos'); v.click('.g-next'); v.wait_for_timeout(900); ok(v.inner_text('.g-count').startswith('2'),'gallery moves'); v.click('.g-open'); ok(v.locator('dialog[open] img').is_visible(),'photo opens full screen'); v.keyboard.press('Escape'); shot(v,'l_detail')
    w=v.get_attribute('a.wa','href'); q=urllib.parse.parse_qs(urllib.parse.urlparse(w).query)['text'][0]; ok(w.startswith('https://wa.me/971') and 'Sea-view apartment' in q and q.endswith(f'/en/property/{lid}'),'WhatsApp opens the broker with the title and link'); print('   ',q.replace('\n',' | '))
    src=v.locator('.g-track img').nth(1).get_attribute('src'); r=v.request.get(B+src); ok(len(r.body())<4e6,f'phone photo stored at {len(r.body())//1000} KB')
    ed=f'{B}/en/dashboard/edit/{lid}'; a.goto(ed); shot(a,'l_edit'); ok(a.input_value('[name=developer]')=='Test Developer' and a.input_value('[name=price]')=='3250000','edit form is filled in')
    a.fill('[name=price]','3100000'); a.locator('[name=cover]').nth(2).check(); a.locator('[name=remove]').nth(0).check(); save(a); v.reload(); ok('3,100,000' in v.inner_text('main') and v.locator('.g-thumbs button').count()==2,'price edited and a photo removed, still live')
    a.goto(ed); r=a.locator('.checkrow').first; r.locator('[name=status]').select_option('official'); r.locator('[name=source]').fill('Trakheesi'); r.locator('[name=evidence]').fill('P-1'); r.locator('button').click(); a.wait_for_timeout(1500); v.reload(); ok('Verified at an official source' in v.inner_text('.checks'),'a permit check can be recorded on a live listing')
    a.goto(f'{B}/en/dashboard/listings'); row=lambda:a.locator('.manage li:has-text("Sea-view")')
    row().locator('button[value=sold]').click(); a.wait_for_timeout(1500); ok(v.request.get(f'{B}/en/property/{lid}').status==404 and 'Sea-view apartment' not in one(''),'sold listing leaves the site'); ok(v.request.get(B+src).status==404,'its photos are private too')
    a.goto(f'{B}/en/dashboard/listings?s=sold'); row().locator('button[value=live]').click(); a.wait_for_timeout(1500); ok('Sea-view apartment' in one(''),'and can be shown again'); a.goto(f'{B}/en/dashboard/listings'); row().locator('button[value=hidden]').click(); a.wait_for_timeout(1500); ok('Sea-view apartment' not in one(''),'hide works')
    a.goto(ed); a.fill('[name=permit_expires_on]','2020-01-01'); save(a); ok('expired' in a.inner_text('.form2 .alert'),'an expired permit is refused')
    k=page(390,844); k.goto(f'{B}/en/dashboard/listings'); ok('/login' in k.url,'visitors cannot open the manager'); login(k,'broker@test.example','broker-pass-123'); k.goto(f'{B}/en/dashboard/listings'); ok(k.locator('.manage li').count()==2,'the broker sees the company listings'); shot(k,'l_m_manage',False)
    vid=[x['id'] for x in api('community=dubai-hills-estate')['items'] if x['title']['en']=='Garden villa'][0]; k.goto(f'{B}/en/dashboard/edit/{vid}'); k.fill('[name=price]','7700000'); save(k); ok(api('min=7700000&max=7700000')['total']==1,'broker changes a price without a new review'); k.goto(f'{B}/en/dashboard/edit/{vid}'); k.fill('[name=permit_no]','P-NEW'); save(k); ok('ok=submitted' in k.url and api('community=dubai-hills-estate')['total']==0,'a changed permit goes back to review')
    for path in ['/en/dashboard/new',f'/ar/dashboard/edit/{vid}','/ar/dashboard/listings','/ar/search']: k.goto(B+path); ok(k.evaluate('document.documentElement.scrollWidth-innerWidth')<=0,f'fits a phone: {path}')
    a.goto(f'{B}/en/dashboard/listings'); row().locator('button[value=live]').click(); a.wait_for_timeout(1200); m=page(390,844); m.goto(f'{B}/ar/property/{lid}'); m.wait_for_timeout(600); shot(m,'l_m_detail',False); m.goto(f'{B}/ar/search'); shot(m,'l_m_grid',False)
    ok(not errs,f'no browser errors {errs[:2]}'); b.close()
print(len(bad),'failed'); sys.exit(bool(bad))
