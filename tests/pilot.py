"""Real-mode run on an empty database: python3 tests/pilot.py <base_url> [shots]"""
import os, sys, re
from datetime import date, timedelta
from playwright.sync_api import sync_playwright
B=sys.argv[1]; S=sys.argv[2] if len(sys.argv)>2 else None; bad=[]; errs=[]
def ok(c,m): print(('PASS ' if c else 'FAIL ')+m); c or bad.append(m)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROME') or None)
    def page(w=1280,h=900): c=b.new_context(viewport={'width':w,'height':h}); g=c.new_page(); g.on('pageerror',lambda e:errs.append(str(e))); return g
    def login(g,e,pw,l='ar'): g.goto(f'{B}/{l}/login'); g.fill('[name=email]',e); g.fill('[name=password]',pw); g.click('main form button'); g.wait_for_url(re.compile('dashboard|e='))
    def shot(g,n,full=True): S and g.screenshot(path=f'{S}/{n}.png',full_page=full)
    def apply(g,q,ph,name='عميل تجربة',budget='over_3m',time='now',fund='cash',l='ar'):
        g.goto(f'{B}/{l}/start?{q}')
        for n,v in (('goal','invest'),('budget',budget),('timeline',time),('funding',fund)): g.check(f'[name={n}][value="{v}"]',force=True)
        g.fill('[name=name]',name); g.fill('[name=phone]',ph); g.check('[name=consent]'); g.click('form#form button'); g.wait_for_url(re.compile('ok=1|e='))
    m=page(390,844); m.goto(f'{B}/ar'); ok('وهمية' not in m.inner_text('body') and m.locator('.card').count()==0,'real mode has no demo banner or listings')
    m.goto(f'{B}/ar/start'); ok(m.locator('form#form').count()==0,'page is shut before a licence and permit exist')
    a=page(); login(a,os.environ['ADMIN_EMAIL'],os.environ['ADMIN_PASSWORD'])
    f=a.locator('form:has([name=licence_no])'); f.locator('[name=name_en]').fill('Test Brokerage'); f.locator('[name=name_ar]').fill('شركة اختبار'); f.locator('[name=licence_no]').fill('TEST-1'); f.locator('[name=whatsapp]').fill('0501234567'); f.locator('button').click(); a.wait_for_timeout(1200)
    m.reload(); ok(m.locator('form#form').count()==0,'licence without a permit keeps it shut')
    a.reload(); f=a.locator('form:has([name=licence_no])'); f.locator('[name=permit_no]').fill('PERMIT-1'); f.locator('[name=permit_expires_on]').fill(str(date.today()+timedelta(30))); f.locator('button').click(); a.wait_for_timeout(1200); a.reload(); ok('ref=facebook-1' in a.inner_text('main'),'it opens and shows the campaign link')
    a.click('text=فتح حساب وسيط'); f=a.locator('form:has([name=agency])'); f.locator('[name=name]').fill('وسيط تجربة'); f.locator('[name=email]').fill('broker@test.example'); f.locator('[name=password]').fill('broker-pass-123'); f.locator('button').click(); a.wait_for_timeout(1200)
    m.goto(f'{B}/ar/start?ref=facebook-1'); shot(m,'start'); ok(m.evaluate('document.documentElement.scrollWidth-innerWidth')<=0,'fits a phone'); ok('TEST-1' in m.inner_text('main') and 'PERMIT-1' in m.inner_text('main'),'licence and permit are shown')
    apply(m,'ref=facebook-1&utm_campaign=jan','123'); ok('e=e_phone' in m.url and 'ref=facebook-1' in m.url,'bad phone refused, campaign kept')
    apply(m,'ref=facebook-1&utm_campaign=jan','01012345678'); ok('ok=1' in m.url and m.locator('a[href="https://wa.me/971501234567"]').count()==1,'client registers and gets the WhatsApp link'); shot(m,'done')
    n=page(390,844); apply(n,'ref=google-1','+20 101 234 5678'); apply(n,'ref=google-1','0509998888','Second',budget='under_750k',time='exploring',fund='unsure',l='en')
    k=page(390,844); login(k,'broker@test.example','broker-pass-123'); ok(k.locator('.lead').count()==2,'same phone twice stays one client'); L=k.locator('.lead:has-text("عميل تجربة")'); L.locator('summary').click(); ok('facebook-1' in L.inner_text() and L.locator('.gA').count()==1,'first campaign keeps the credit, graded A'); ok(L.locator('a[href="https://wa.me/201012345678"]').count()==1,'broker opens WhatsApp in one tap'); shot(k,'broker_m',False)
    L.locator('[name=stage]').select_option('won'); L.locator('form button').click(); k.wait_for_url('**e=needDeal'); ok(True,'a win needs the deal value')
    L=k.locator('.lead:has-text("عميل تجربة")'); L.locator('summary').click(); L.locator('[name=stage]').select_option('won'); L.locator('[name=deal_value]').fill('3200000'); L.locator('form button').click(); k.wait_for_timeout(1200)
    a.reload(); r=a.locator('form:has([name=fee])'); r.locator('[name=fee]').fill('15000'); r.locator('button').click(); a.wait_for_timeout(1200); a.reload(); row=a.locator('tr:has-text("facebook-1")').inner_text(); ok('15,000' in row,'fee is recorded against the campaign'); shot(a,'admin_p')
    k.reload(); ok('15000' in k.locator('.lead:has-text("عميل تجربة")').inner_html(),'broker sees the same fee')
    a.locator('tr:has-text("Second") summary').click(); a.locator('tr:has-text("Second") form button').last.click(); a.wait_for_timeout(1200); a.reload(); k.reload(); ok('Second' not in a.inner_text('main') and '971509998888' not in k.content() and 'google-1' in a.inner_text('main'),'erasing removes the person, keeps the count')
    ok(m.goto(f'{B}/ar/privacy').status==200,'privacy page'); m.goto(f'{B}/ar'); ok('على الخارطة' not in m.locator('header').inner_html(),'empty property pages are not linked'); ok(not errs,f'no browser errors {errs[:2]}'); b.close()
print(len(bad),'failed'); sys.exit(bool(bad))
