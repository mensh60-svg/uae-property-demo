// DEMO DATA ONLY. Place names are real; every listing, price, agency, developer and permit is invented.
import { randomBytes, scryptSync } from 'node:crypto';
import pg from 'pg';
const pw = process.env.DEMO_PASSWORD;
if (!pw || pw.length < 10) throw new Error('Set DEMO_PASSWORD (10+ characters) before seeding.');
const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
await c.connect();
if ((await c.query('select 1 from emirates limit 1')).rowCount) { console.log('already seeded'); process.exit(0); }
const hash = p => { const s = randomBytes(16); return `${s.toString('hex')}:${scryptSync(p, s, 64).toString('hex')}`; };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = a => a[Math.floor(rnd() * a.length)];
const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

// Escrow is required everywhere until counsel confirms an emirate does not need it: unknown means strict.
const E = [
 ['dubai','Dubai','دبي','Dubai Land Department','دائرة الأراضي والأملاك في دبي','https://dubailand.gov.ae','Trakheesi',true,true,null,'Freehold in designated areas','تملك حر في مناطق محددة'],
 ['abu-dhabi','Abu Dhabi','أبوظبي','Abu Dhabi Real Estate Centre','مركز أبوظبي العقاري','https://www.adrec.gov.ae','Madhmoun',true,true,3,'Ownership in designated investment areas','تملك في المناطق الاستثمارية المحددة'],
 ['sharjah','Sharjah','الشارقة','Sharjah Real Estate Registration Department','دائرة التسجيل العقاري في الشارقة','https://u.ae/en/information-and-services/moving-to-the-uae/expatriates-buying-a-property-in-the-uae/buying-property-in-sharjah',null,false,true,null,'Usufruct of up to 100 years','حق انتفاع حتى 100 عام'],
 ['ajman','Ajman','عجمان','Department of Land and Real Estate Regulation','دائرة الأراضي والتنظيم العقاري','https://ajman.ae','Advertising permission',true,true,null,'Confirm with the authority','يرجى التأكد من الجهة المختصة'],
 ['umm-al-quwain','Umm Al Quwain','أم القيوين','Department of Land and Property','دائرة الأراضي والأملاك','https://u.ae',null,false,true,null,'Freehold in designated zones','تملك حر في مناطق محددة'],
 ['ras-al-khaimah','Ras Al Khaimah','رأس الخيمة','Real Estate Regulatory Administration, RAK Municipality','إدارة التنظيم العقاري، بلدية رأس الخيمة','https://mun.rak.ae','Advertising permission',true,true,null,'Confirm with the authority','يرجى التأكد من الجهة المختصة'],
 ['fujairah','Fujairah','الفجيرة','Fujairah Municipality (to be confirmed)','بلدية الفجيرة (قيد التأكيد)','https://u.ae',null,false,true,null,'Confirm with the authority','يرجى التأكد من الجهة المختصة'],
];
for (const e of E) await c.query('insert into emirates(code,name_en,name_ar,authority_en,authority_ar,authority_url,permit_name,permit_required,escrow_required_offplan,max_brokers_per_property,foreign_tenure_en,foreign_tenure_ar) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)', e);

const C = [
 ['dubai','dubai-marina','Dubai Marina','مرسى دبي',25.080,55.140,1900],['dubai','downtown-dubai','Downtown Dubai','وسط مدينة دبي',25.195,55.274,2400],['dubai','jumeirah-village-circle','Jumeirah Village Circle','قرية جميرا الدائرية',25.060,55.210,1250],['dubai','business-bay','Business Bay','الخليج التجاري',25.185,55.265,1950],['dubai','dubai-hills-estate','Dubai Hills Estate','دبي هيلز استيت',25.110,55.245,2050],
 ['abu-dhabi','yas-island','Yas Island','جزيرة ياس',24.490,54.605,1600],['abu-dhabi','al-reem-island','Al Reem Island','جزيرة الريم',24.497,54.405,1350],['abu-dhabi','saadiyat-island','Saadiyat Island','جزيرة السعديات',24.540,54.435,2300],
 ['sharjah','aljada','Aljada','الجادة',25.310,55.475,950],['sharjah','al-khan','Al Khan','الخان',25.327,55.365,800],
 ['ajman','al-nuaimiya','Al Nuaimiya','النعيمية',25.390,55.455,520],['ajman','al-rashidiya-ajman','Al Rashidiya','الراشدية',25.402,55.447,600],
 ['umm-al-quwain','al-salamah','Al Salamah','السلمة',25.500,55.590,480],['umm-al-quwain','umm-al-quwain-marina','Umm Al Quwain Marina','مرسى أم القيوين',25.555,55.565,620],
 ['ras-al-khaimah','al-marjan-island','Al Marjan Island','جزيرة المرجان',25.670,55.745,1700],['ras-al-khaimah','al-hamra-village','Al Hamra Village','قرية الحمراء',25.695,55.785,980],
 ['fujairah','al-faseel','Al Faseel','الفصيل',25.150,56.350,550],['fujairah','dibba','Dibba','دبا',25.590,56.260,500],
];
const com = [];
for (const x of C) com.push({ id: (await c.query('insert into communities(emirate,slug,name_en,name_ar,lat,lng) values ($1,$2,$3,$4,$5,$6) returning id', x.slice(0,6))).rows[0].id, e: x[0], en: x[2], ar: x[3], ppsf: x[6] });
const ag = [];
for (const [en, ar, lic, e] of [['Demo Agency One','وكالة تجريبية ١','DEMO-1001','dubai'],['Demo Agency Two','وكالة تجريبية ٢','DEMO-1002','abu-dhabi'],['Demo Agency Three','وكالة تجريبية ٣','DEMO-1003','ras-al-khaimah']])
  ag.push((await c.query('insert into agencies(name_en,name_ar,licence_no,emirate,is_demo) values ($1,$2,$3,$4,true) returning id', [en, ar, lic, e])).rows[0].id);
const dv = [];
for (const [en, ar] of [['Demo Developer A','مطور تجريبي أ'],['Demo Developer B','مطور تجريبي ب'],['Demo Developer C','مطور تجريبي ج']])
  dv.push((await c.query('insert into developers(name_en,name_ar,is_demo) values ($1,$2,true) returning id', [en, ar])).rows[0].id);

const u = {};
for (const [k, name, role, a] of [['buyer','Demo Buyer','investor',null],['broker','Demo Broker','broker',ag[0]],['admin','Demo Admin','admin',null]])
  u[k] = (await c.query('insert into users(email,name,password_hash,role,agency_id,consent_at) values ($1,$2,$3,$4,$5,now()) returning id', [`${k}@example.com`, name, hash(pw), role, a])).rows[0].id;

const T = { apartment:['apartment','شقة'], villa:['villa','فيلا'], townhouse:['townhouse','تاون هاوس'], penthouse:['penthouse','بنتهاوس'], office:['office','مكتب'], retail:['shop','محل تجاري'], warehouse:['warehouse','مستودع'], land:['plot','أرض'] };
const adj = [['Corner','بموقع زاوية'],['Garden-facing','بإطلالة على الحديقة'],['Water-facing','بإطلالة مائية'],['Quiet','في موقع هادئ'],['Bright','بإضاءة طبيعية']];
const AR_MIX = ['apartment','apartment','apartment','villa','townhouse','penthouse','office'];
let n = 0;
for (const m of com) {
  const count = m.e === 'dubai' ? 8 : 5;
  for (let i = 0; i < count; i++) {
    n++;
    const type = i === 4 && m.e !== 'dubai' ? pick(['land','warehouse','retail']) : pick(AR_MIX);
    const res = ['apartment','villa','townhouse','penthouse'].includes(type);
    const beds = !res ? null : type === 'apartment' ? Math.floor(rnd()*4) : 3 + Math.floor(rnd()*3);
    const size = Math.round((!res ? 900 + rnd()*5000 : type === 'apartment' ? 430 + beds*430 + rnd()*200 : 1700 + beds*420 + rnd()*500) / 5) * 5;
    const value = Math.round(m.ppsf * (0.85 + rnd()*0.35) * (type === 'land' ? 0.35 : type === 'warehouse' ? 0.5 : 1) * size / 5000) * 5000;
    const rent = type === 'land' ? null : Math.round(value * (0.05 + rnd()*0.03) / 1000) * 1000;
    const off = i % 4 === 1 && type !== 'land'; const purpose = !off && i % 3 === 2 && rent ? 'rent' : 'sale';
    const [ae, aa] = pick(adj);
    const bed = beds === null ? '' : beds === 0 ? 'studio ' : `${beds}-bedroom `;
    const bedAr = beds === null ? '' : beds === 0 ? ' استوديو' : beds === 1 ? ' بغرفة نوم واحدة' : beds === 2 ? ' بغرفتي نوم' : ` بـ${beds} غرف نوم`;
    const tEn = `${ae} ${bed}${beds === 0 ? '' : T[type][0]}`.trim() + ` in ${m.en}`;
    const tAr = `${T[type][1]}${bedAr} ${aa} في ${m.ar}`;
    const tenure = m.e === 'sharjah' ? 'usufruct' : ['dubai','abu-dhabi','umm-al-quwain'].includes(m.e) ? (rnd() > 0.2 ? 'foreign_freehold' : 'uae_gcc') : 'confirm';
    const a = ag[m.e === 'dubai' ? 0 : m.e === 'abu-dhabi' ? 1 : 2];
    const permit = `DEMO-${String(70000 + n)}`; const pExp = day(n % 9 === 0 ? -12 : 40 + Math.floor(rnd()*200));
    const id = (await c.query(`insert into listings(agency_id,created_by,community_id,developer_id,property_ref,status,purpose,completion,type,title_en,title_ar,description_en,description_ar,price_aed,bedrooms,bathrooms,size_sqft,furnished,handover,payment_plan,tenure,service_charge_aed,est_annual_rent_aed,permit_no,permit_expires_on,escrow_ref,sponsored,is_demo,published_at)
      values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,true,now() - make_interval(days => $28)) returning id`,
      [a, a === ag[0] ? u.broker : null, m.id, pick(dv), `DEMO-REF-${n}`, n % 29 === 0 ? 'in_review' : 'live', purpose, off ? 'offplan' : 'ready', type, tEn, tAr,
       'Demonstration listing. The property, price, permit and agency are invented to show how the platform works.', 'إعلان تجريبي. العقار والسعر والتصريح والوكالة بيانات وهمية لتوضيح عمل المنصة.',
       purpose === 'rent' ? rent : value, beds, res ? Math.max(1, beds) + (rnd() > 0.5 ? 1 : 0) : 1, size, res && rnd() > 0.6,
       off ? day(300 + Math.floor(rnd()*900)) : null, off ? pick(['60/40','70/30','80/20']) : null, tenure,
       type === 'land' ? null : Math.round(size * (8 + rnd()*12) / 100) * 100, purpose === 'sale' ? rent : null, permit, pExp, off ? `DEMO-ESC-${n}` : null, n % 17 === 0, Math.floor(rnd()*60)])).rows[0].id;
    // Demo rows never use 'official': nothing here was checked against a government register.
    const st = pick(['documents_reviewed','documents_reviewed','documents_reviewed','seller_provided','pending']);
    for (const f of ['permit','broker_licence','ownership', ...(off ? ['escrow'] : [])])
      await c.query('insert into verifications(listing_id,facet,status,source,checked_by,checked_at,expires_on) values ($1,$2,$3,$4,$5,$6,$7)',
        [id, f, st, st === 'documents_reviewed' ? 'Demo document review' : null, st === 'documents_reviewed' ? u.admin : null, st === 'documents_reviewed' ? new Date() : null, f === 'permit' ? pExp : null]);
  }
}
const l = (await c.query("select id from listings where agency_id=$1 and status='live' order by id limit 5", [ag[0]])).rows;
const stages = ['new','new','contacted','viewing','negotiation'];
for (let i = 0; i < l.length; i++) {
  const id = (await c.query("insert into leads(listing_id,agency_id,name,email,phone,message,budget_aed,source,stage,consent_at) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,now()) returning id",
    [l[i].id, ag[0], `Demo Lead ${i+1}`, `lead${i+1}@example.com`, null, 'Demo inquiry: is this still available?', 1500000 + i*400000, i % 2 ? 'demo-campaign' : null, stages[i]])).rows[0].id;
  await c.query("insert into lead_events(lead_id,kind,body) values ($1,'created','Inquiry received')", [id]);
}
console.log(`seeded ${n} demo listings; accounts buyer@, broker@, admin@example.com`);
await c.end();
