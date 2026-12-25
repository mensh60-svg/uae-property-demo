'use server';
import { randomUUID } from 'node:crypto';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { audit, one, q, tx } from './db';
import { checkPassword, currentUser, endSession, hashPassword, limited, requireUser, startSession } from './auth';
import { clean } from './finance';
import { publicationBlockers, type EmirateRule } from './rules';
import { drop, MAX, sniff, store } from './files';
import { isLocale, type Locale } from './i18n';
import { TENURES, TYPES } from './listings';
import { BANDS, FUNDS, TIMES, canCollect, grade, phone as toPhone } from './leads';
import { notifyBroker } from './notify';

const s = (f: FormData, k: string, max = 200) => String(f.get(k) ?? '').trim().slice(0, max);
const orNull = (v: string) => v || null;
const id = (f: FormData, k: string) => { const n = Number(f.get(k)); return Number.isInteger(n) && n > 0 && n < 2 ** 31 ? n : 0; };
const isDate = (v: string) => /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v));
const loc = (f: FormData): Locale => { const l = s(f, 'locale'); return isLocale(l) ? l : 'en'; };
const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const ip = async () => ((await headers()).get('x-forwarded-for') ?? 'local').split(',')[0].trim();

export async function login(f: FormData) {
  const l = loc(f), email = s(f, 'email').toLowerCase(), pw = String(f.get('password') ?? '').slice(0, 200);
  if (await limited(`login:${email}`, 8) || await limited(`login-ip:${await ip()}`, 40)) redirect(`/${l}/login?e=e_limited`);
  const u = await one('select id,password_hash from users where email=$1', [email]);
  // Hash even when the email is unknown, so timing does not reveal which emails exist.
  const ok = u ? await checkPassword(pw, u.password_hash) : (await hashPassword(pw), false);
  if (!u || !ok) redirect(`/${l}/login?e=e_credentials`);
  await startSession(u.id); redirect(`/${l}/dashboard`);
}
export async function register(f: FormData) {
  const l = loc(f), email = s(f, 'email').toLowerCase(), name = s(f, 'name', 100), pw = String(f.get('password') ?? '');
  const role = s(f, 'role') === 'investor' ? 'investor' : 'buyer'; // never trust a broader role from the form
  if (!emailOk(email) || !name || pw.length < 10 || pw.length > 200 || !f.get('consent')) redirect(`/${l}/register?e=e_invalid`);
  if (await limited(`register:${await ip()}`, 20)) redirect(`/${l}/register?e=e_limited`);
  const u = await one('insert into users(email,name,password_hash,role,consent_at) values ($1,$2,$3,$4,now()) on conflict do nothing returning id', [email, name, await hashPassword(pw), role]);
  if (!u) redirect(`/${l}/register?e=e_taken`);
  await startSession(u.id); redirect(`/${l}/dashboard`);
}
export async function logout(f: FormData) { await endSession(); redirect(`/${loc(f)}`); }

export async function toggleFavorite(f: FormData) {
  const l = loc(f), u = await requireUser(l), lid = id(f, 'listing');
  if (!(await q('delete from favorites where user_id=$1 and listing_id=$2 returning 1', [u.id, lid])).length)
    await q("insert into favorites(user_id,listing_id) select $1,id from listings where id=$2 and status='live'", [u.id, lid]);
  revalidatePath(`/${l}`, 'layout');
}
export async function inquire(f: FormData) {
  const l = loc(f), lid = id(f, 'listing'), u = await currentUser();
  const name = s(f, 'name', 100), email = s(f, 'email').toLowerCase(), at = s(f, 'viewing');
  const back = `/${l}/property/${lid}`;
  if (!name || !emailOk(email) || !f.get('consent') || (at && !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(at))) redirect(`${back}?e=e_invalid#contact`);
  if (await limited(`lead:${await ip()}`, 15)) redirect(`${back}?e=e_limited#contact`);
  const x = await one("select agency_id from listings where id=$1 and status='live'", [lid]); if (!x) redirect(`/${l}/search`);
  await tx(async c => {
    const r = await c.query('insert into leads(listing_id,agency_id,user_id,name,email,phone,message,viewing_at,source,consent_at) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,now()) returning id',
      [lid, x.agency_id, u?.id ?? null, name, email, orNull(s(f, 'phone', 30)), orNull(s(f, 'message', 2000)), at ? `${at}:00+04:00` : null, orNull(s(f, 'ref', 40).replace(/[^\w-]/g, ''))]);
    await c.query("insert into lead_events(lead_id,kind,body) values ($1,'created','Inquiry received')", [r.rows[0].id]);
  });
  redirect(`${back}?ok=sent#contact`);
}
export async function reportListing(f: FormData) {
  const l = loc(f), lid = id(f, 'listing'), reason = s(f, 'reason');
  if (!['r_price', 'r_gone', 'r_fake', 'r_other'].includes(reason)) redirect(`/${l}/property/${lid}?e=e_invalid#report`);
  if (await limited(`report:${await ip()}`, 10)) redirect(`/${l}/property/${lid}?e=e_limited#report`);
  await q("insert into complaints(listing_id,reason,details) select id,$2,$3 from listings where id=$1 and status='live'", [lid, reason, orNull(s(f, 'details', 1000))]);
  redirect(`/${l}/property/${lid}?ok=reported#report`);
}
export async function saveAnalysis(f: FormData) {
  const l = loc(f), u = await requireUser(l);
  let raw: Record<string, unknown> = {}; try { raw = JSON.parse(s(f, 'inputs', 4000)); } catch { /* falls back to defaults */ }
  await q('insert into analyses(user_id,name,inputs) values ($1,$2,$3)', [u.id, s(f, 'name', 80) || 'Analysis', JSON.stringify(clean(raw ?? {}))]);
  redirect(`/${l}/dashboard`);
}
export async function deleteAnalysis(f: FormData) { const l = loc(f), u = await requireUser(l); await q('delete from analyses where id=$1 and user_id=$2', [id(f, 'id'), u.id]); revalidatePath(`/${l}/dashboard`); }

export async function startLead(f: FormData) {
  const l = loc(f), name = s(f, 'name', 100), tel = toPhone(s(f, 'phone', 40)), email = s(f, 'email').toLowerCase(), code = (k: string) => orNull(s(f, k, 60).replace(/[^\w-]/g, ''));
  const a = { goal: s(f, 'goal'), budget_band: s(f, 'budget'), timeline: s(f, 'timeline'), funding: s(f, 'funding') }, src = code('ref'), camp = code('campaign');
  // Keep the campaign in the address so a corrected form is still credited to it.
  const back = (e: string): never => redirect(`/${l}/start?${new URLSearchParams({ ...(src ? { ref: src } : {}), ...(camp ? { utm_campaign: camp } : {}), e })}#form`);
  if (f.get('website')) redirect(`/${l}/start?ok=1`); // hidden field: only bots fill it
  if (!tel) back('e_phone');
  if (!name || !f.get('consent') || (email && !emailOk(email)) || !['live', 'invest'].includes(a.goal) || !(BANDS as readonly string[]).includes(a.budget_band) || !(TIMES as readonly string[]).includes(a.timeline) || !(FUNDS as readonly string[]).includes(a.funding)) back('e_invalid');
  if (await limited(`lead:${await ip()}`, 15)) back('e_limited');
  const co = await one('select * from agencies where is_pilot'); if (!co || !canCollect(co as any)) back('startClosed');
  const g = grade(a);
  const lead = await tx(async c => {
    await c.query('select pg_advisory_xact_lock(hashtext($1))', [tel]); // two quick taps make one client
    const old = (await c.query("select id from leads where agency_id=$1 and phone=$2 and stage not in ('won','lost') and created_at > now() - interval '90 days' order by id limit 1", [co!.id, tel])).rows[0];
    if (old) { // the first campaign keeps the credit
      await c.query("insert into lead_events(lead_id,kind,body) values ($1,'again',$2)", [old.id, src]); return old.id as number;
    }
    const r = await c.query('insert into leads(agency_id,name,email,phone,message,source,campaign,goal,budget_band,timeline,funding,grade,consent_at) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,now()) returning id',
      [co!.id, name, orNull(email), tel, orNull(s(f, 'message', 1000)), src, camp, a.goal, a.budget_band, a.timeline, a.funding, g]);
    await c.query("insert into lead_events(lead_id,kind,body) values ($1,'created','Inquiry received')", [r.rows[0].id]); return r.rows[0].id as number;
  });
  await notifyBroker(lead, g); redirect(`/${l}/start?ok=1`);
}
export async function saveCompany(f: FormData) {
  const l = loc(f), u = await requireUser(l, ['admin']), en = s(f, 'name_en', 120), ar = s(f, 'name_ar', 120), wa = s(f, 'whatsapp', 40), tel = wa ? toPhone(wa) : null, exp = s(f, 'permit_expires_on');
  if (!en || !ar || (exp && !isDate(exp))) redirect(`/${l}/dashboard?e=e_invalid`);
  if (wa && !tel) redirect(`/${l}/dashboard?e=e_phone`);
  const v = [en, ar, orNull(s(f, 'licence_no', 60)), tel, orNull(s(f, 'permit_no', 60)), orNull(exp)];
  await tx(async c => {
    const r = await c.query('update agencies set name_en=$1,name_ar=$2,licence_no=$3,whatsapp=$4,campaign_permit_no=$5,campaign_permit_expires_on=$6 where is_pilot returning id', v);
    const aid = r.rows[0]?.id ?? (await c.query("insert into agencies(name_en,name_ar,licence_no,whatsapp,campaign_permit_no,campaign_permit_expires_on,emirate,is_pilot) values ($1,$2,$3,$4,$5,$6,'dubai',true) returning id", v)).rows[0].id;
    await audit(u.id, 'company.save', 'agency', aid, { licence: v[2], permit: v[4], expires: v[5] }, c);
  });
  revalidatePath(`/${l}`, 'layout');
}
export async function saveFee(f: FormData) {
  const l = loc(f), u = await requireUser(l, ['admin']), lead = id(f, 'lead'), fee = s(f, 'fee'), paid = s(f, 'paid_on'), n = fee === '' ? null : Number(fee);
  if ((n !== null && !(n >= 0 && n < 1e9)) || (paid && !isDate(paid))) redirect(`/${l}/dashboard?e=e_invalid`);
  await tx(async c => {
    if (!(await c.query("update leads set fee_due_aed=$2, fee_paid_on=$3 where id=$1 and stage='won' returning 1", [lead, n, orNull(paid)])).rowCount) return;
    await c.query("insert into lead_events(lead_id,user_id,kind,body) values ($1,$2,'fee',$3)", [lead, u.id, `${n ?? 0}${paid ? ` / ${paid}` : ''}`]); // visible to the broker too
    await audit(u.id, 'lead.fee', 'lead', lead, { fee: n, paid: orNull(paid) }, c);
  });
  revalidatePath(`/${l}/dashboard`);
}
/** Removes who the person is but keeps the anonymous result, so campaign totals stay true. */
export async function eraseLead(f: FormData) {
  const l = loc(f), u = await requireUser(l, ['admin']), lead = id(f, 'lead');
  await tx(async c => {
    await c.query("update leads set name='-', email=null, phone=null, message=null, user_id=null where id=$1", [lead]);
    await c.query("delete from lead_events where lead_id=$1 and kind='note'", [lead]); await audit(u.id, 'lead.erase', 'lead', lead, null, c);
  });
  revalidatePath(`/${l}/dashboard`);
}

const STAGES = ['new', 'contacted', 'qualified', 'viewing', 'negotiation', 'won', 'lost'];
export async function updateLead(f: FormData) {
  const l = loc(f), u = await requireUser(l, ['broker']), stage = s(f, 'stage'), due = s(f, 'follow_up'), note = s(f, 'note', 1000), lead = id(f, 'lead'), dealRaw = s(f, 'deal_value'), deal = dealRaw === '' ? null : Number(dealRaw);
  if (!STAGES.includes(stage) || (due && !isDate(due)) || (deal !== null && !(deal >= 0 && deal < 1e11))) redirect(`/${l}/dashboard?e=e_invalid`);
  if (stage === 'won' && !deal) redirect(`/${l}/dashboard?e=needDeal`);
  await tx(async c => {
    // The agency filter is the access control: a broker cannot touch another agency's lead.
    const old = (await c.query('select stage from leads where id=$1 and agency_id=$2 for update', [lead, u.agency_id])).rows[0]; if (!old) return;
    await c.query("update leads set stage=$2::lead_stage, follow_up_on=$3, deal_value_aed=$4, first_contact_at=case when $2 <> 'new' then coalesce(first_contact_at, now()) else first_contact_at end where id=$1", [lead, stage, orNull(due), deal]);
    if (old.stage !== stage) await c.query("insert into lead_events(lead_id,user_id,kind,body) values ($1,$2,'stage',$3)", [lead, u.id, `${old.stage} → ${stage}`]);
    if (note) await c.query("insert into lead_events(lead_id,user_id,kind,body) values ($1,$2,'note',$3)", [lead, u.id, note]);
  });
  revalidatePath(`/${l}/dashboard`);
}
async function blockersFor(x: { id?: number; community_id: number; agency_id: number; property_ref: string; permit_no: string | null; permit_expires_on: string | null; escrow_ref: string | null; completion: string }) {
  const rule = await one('select e.* from communities c join emirates e on e.code=c.emirate where c.id=$1', [x.community_id]) as EmirateRule | undefined;
  if (!rule) return null;
  const o = (await one(`select count(distinct l.agency_id) filter (where l.agency_id<>$3)::int others, coalesce(bool_or(l.agency_id=$3),false) mine
    from listings l join communities c on c.id=l.community_id where c.emirate=$1 and lower(l.property_ref)=lower($2) and l.status in ('live','in_review') and l.id<>$4`, [rule.code, x.property_ref, x.agency_id, x.id ?? 0]))!;
  return publicationBlockers(rule, { ...x, otherAgenciesOnProperty: o.others, duplicateInAgency: o.mine });
}
/** Adds a listing, or edits the one named in the form. An administrator publishes directly; a broker's new listing is reviewed. */
export async function saveListing(_prev: string, f: FormData): Promise<string> {
  const l = loc(f), u = await requireUser(l, ['broker', 'admin']), admin = u.role === 'admin', lid = id(f, 'listing');
  const old = lid ? await one('select * from listings where id=$1 and ($2::int is null or agency_id=$2)', [lid, admin ? null : u.agency_id]) : undefined;
  if (f.get('listing') && !old) return 'e_invalid';
  const agency = old?.agency_id ?? (admin ? (await one('select id from agencies where is_pilot'))?.id : u.agency_id); if (!agency) return 'needCompany';
  const n = (k: string) => { const v = s(f, k); return v === '' ? null : Number(v); };
  const v = { community: id(f, 'community'), purpose: s(f, 'purpose'), completion: s(f, 'completion'), type: s(f, 'type'), ten: s(f, 'title_en', 140), tar: s(f, 'title_ar', 140), ref: s(f, 'property_ref', 80), price: n('price'), size: n('size'), beds: n('beds'), baths: n('baths'), handover: s(f, 'handover'), tenure: s(f, 'tenure'), sc: n('service_charge'), rent: n('est_rent'), permit: s(f, 'permit_no', 60), pexp: s(f, 'permit_expires_on'), escrow: s(f, 'escrow_ref', 60), dev: s(f, 'developer', 120) };
  const nums = [v.price, v.size, v.beds, v.baths, v.sc, v.rent].every(x => x === null || (Number.isFinite(x) && x >= 0 && x < 1e9));
  if (!v.community || !['sale', 'rent'].includes(v.purpose) || !['ready', 'offplan'].includes(v.completion) || !(TYPES as readonly string[]).includes(v.type) || !(TENURES as readonly string[]).includes(v.tenure) || !v.ten || !v.tar || !v.ref || !v.price || !v.size || !nums
    || [v.beds, v.baths].some(x => x !== null && (!Number.isInteger(x) || x > 20)) || (v.handover && !isDate(v.handover)) || (v.pexp && !isDate(v.pexp))) return 'e_invalid';
  if (v.completion === 'offplan' && !v.handover) return 'e_handover';
  const cand = { community_id: v.community, agency_id: agency, property_ref: v.ref, permit_no: orNull(v.permit), permit_expires_on: orNull(v.pexp), escrow_ref: orNull(v.escrow), completion: v.completion };
  const blockers = await blockersFor({ ...cand, id: old?.id }); if (!blockers) return 'e_invalid';
  if (blockers.length) return blockers.join(',');
  const files: { uid: string; kind: 'photo' | 'document'; mime: string; name: string; b: Uint8Array }[] = [];
  for (const kind of ['photo', 'document'] as const) for (const x of f.getAll(`${kind}s`).slice(0, 20)) {
    if (!(x instanceof File) || !x.size) continue;
    const b = new Uint8Array(await x.arrayBuffer()), mime = sniff(b);
    if (!mime || b.length > MAX[kind] || (kind === 'photo' && mime === 'application/pdf')) return 'e_file';
    files.push({ uid: randomUUID(), kind, mime, name: x.name.slice(0, 120), b });
  }
  // Changing what was verified cancels the verification, so an old check never vouches for new facts.
  const legal = !old || Object.entries({ ...cand, tenure: v.tenure }).some(([k, x]) => k !== 'agency_id' && (old[k] ?? null) !== x);
  const status = !old ? (admin ? 'live' : 'in_review') : !admin && (old.status === 'rejected' || (old.status === 'live' && legal)) ? 'in_review' : admin && ['in_review', 'rejected'].includes(old.status) ? 'live' : old.status;
  const gone: string[] = [];
  await tx(async c => {
    let dev: number | null = null;
    if (v.dev) dev = (await c.query('select id from developers where lower(name_en)=lower($1) or lower(name_ar)=lower($1) limit 1', [v.dev])).rows[0]?.id ?? (await c.query('insert into developers(name_en,name_ar) values ($1,$1) returning id', [v.dev])).rows[0].id;
    const cols = { community_id: v.community, developer_id: dev, property_ref: v.ref, status, purpose: v.purpose, completion: v.completion, type: v.type, title_en: v.ten, title_ar: v.tar, description_en: s(f, 'desc_en', 6000), description_ar: s(f, 'desc_ar', 6000), price_aed: v.price, bedrooms: v.beds, bathrooms: v.baths, size_sqft: v.size, furnished: !!f.get('furnished'), handover: orNull(v.handover), payment_plan: orNull(s(f, 'payment_plan', 300)), tenure: v.tenure, service_charge_aed: v.sc, est_annual_rent_aed: v.purpose === 'sale' ? v.rent : null, permit_no: cand.permit_no, permit_expires_on: cand.permit_expires_on, escrow_ref: cand.escrow_ref, reject_reason: status === 'rejected' ? old?.reject_reason : null };
    const k = Object.keys(cols), a: unknown[] = Object.values(cols); let x = old?.id as number;
    if (old) await c.query(`update listings set ${k.map((c2, i) => `${c2}=$${i + 1}`).join(',')} where id=$${k.length + 1}`, [...a, x]);
    else x = (await c.query(`insert into listings(${k.join(',')},agency_id,created_by) values (${k.map((_, i) => `$${i + 1}`).join(',')},$${k.length + 1},$${k.length + 2}) returning id`, [...a, agency, u.id])).rows[0].id;
    if (status === 'live') await c.query('update listings set published_at=coalesce(published_at,now()) where id=$1', [x]);
    if (legal) {
      await c.query('delete from verifications where listing_id=$1', [x]);
      for (const facet of ['permit', 'broker_licence', 'ownership', ...(v.completion === 'offplan' ? ['escrow'] : [])]) await c.query("insert into verifications(listing_id,facet,status,expires_on) values ($1,$2,'seller_provided',$3)", [x, facet, facet === 'permit' ? cand.permit_expires_on : null]);
    }
    const uuid = (z: unknown) => /^[0-9a-f-]{36}$/.test(String(z)), rm = f.getAll('remove').map(String).filter(uuid), cover = String(f.get('cover') ?? '');
    if (rm.length) gone.push(...(await c.query("delete from files where listing_id=$1 and kind='photo' and id=any($2::uuid[]) returning id", [x, rm])).rows.map(r => r.id as string));
    if (uuid(cover)) await c.query("update files set sort=case when id=$2::uuid then 0 else greatest(sort,1) end where listing_id=$1 and kind='photo'", [x, cover]);
    let at = (await c.query('select coalesce(max(sort),0)::int m from files where listing_id=$1', [x])).rows[0].m as number;
    for (const y of files) { await store(y.uid, y.b); await c.query('insert into files(id,listing_id,kind,mime,bytes,original_name,sort) values ($1,$2,$3,$4,$5,$6,$7)', [y.uid, x, y.kind, y.mime, y.b.length, y.name, ++at]); }
    await audit(u.id, old ? 'listing.edit' : 'listing.add', 'listing', x, old ? { price: [old.price_aed, v.price], legal } : null, c);
  });
  for (const g of gone) await drop(g);
  revalidatePath(`/${l}`, 'layout'); redirect(`/${l}/dashboard/listings?ok=${status === 'in_review' ? 'submitted' : 'saved'}`);
}
/** Sold and hidden listings leave the site at once and keep their inquiries and history. */
export async function setListingState(f: FormData) {
  const l = loc(f), u = await requireUser(l, ['broker', 'admin']), lid = id(f, 'listing'), to = s(f, 'to'), tab = s(f, 'tab', 20).replace(/\W/g, ''), back = `/${l}/dashboard/listings?s=${tab}`;
  const x = await one('select * from listings where id=$1 and ($2::int is null or agency_id=$2)', [lid, u.role === 'admin' ? null : u.agency_id]);
  if (!x || !['sold', 'hidden', 'live'].includes(to)) redirect(back);
  if (to === 'live') {
    if (!['hidden', 'sold', 'archived'].includes(x.status)) redirect(back);
    const b = await blockersFor(x as any); if (!b || b.length) redirect(`${back}&e=${b?.join(',') || 'e_invalid'}`); // an expired permit cannot come back
  } else if (!['live', 'in_review'].includes(x.status)) redirect(back);
  const next = to === 'live' && !x.published_at && u.role !== 'admin' ? 'in_review' : to;
  await tx(async c => { await c.query("update listings set status=$2::listing_status, published_at=case when $2='live' then coalesce(published_at,now()) else published_at end where id=$1", [lid, next]); await audit(u.id, `listing.${next}`, 'listing', lid, null, c); });
  revalidatePath(`/${l}`, 'layout'); redirect(back);
}
export async function setCheck(f: FormData) {
  const l = loc(f), u = await requireUser(l, ['admin']), lid = id(f, 'listing'), facet = s(f, 'facet'), status = s(f, 'status'), src = s(f, 'source'), ref = s(f, 'evidence');
  if (!['permit', 'broker_licence', 'ownership', 'escrow'].includes(facet) || !['official', 'documents_reviewed', 'seller_provided', 'pending'].includes(status) || (status === 'official' && (!src || !ref))) redirect(`/${l}/dashboard?e=officialNote`);
  await tx(async c => {
    await c.query('update verifications set status=$3::verification_status, source=$4, evidence_ref=$5, checked_by=$6, checked_at=now() where listing_id=$1 and facet=$2::facet', [lid, facet, status, orNull(src), orNull(ref), u.id]);
    await audit(u.id, 'verification.set', 'listing', lid, { facet, status, src, ref }, c);
  });
  revalidatePath(`/${l}`, 'layout');
}
export async function moderate(f: FormData) {
  const l = loc(f), u = await requireUser(l, ['admin']), lid = id(f, 'listing'), ok = s(f, 'decision') === 'approve', why = s(f, 'why', 300);
  const x = await one("select * from listings where id=$1 and status='in_review'", [lid]); if (!x) redirect(`/${l}/dashboard`);
  if (ok) { const b = await blockersFor(x as any); if (!b || b.length) redirect(`/${l}/dashboard?e=${b?.join(',') ?? 'e_invalid'}`); }
  else if (!why) redirect(`/${l}/dashboard?e=rejectWhy`);
  await tx(async c => {
    await c.query(`update listings set status=$2::listing_status, reject_reason=$3, published_at=case when $4 then now() end where id=$1`, [lid, ok ? 'live' : 'rejected', ok ? null : why, ok]);
    await audit(u.id, ok ? 'listing.approve' : 'listing.reject', 'listing', lid, why ? { why } : null, c);
  });
  revalidatePath(`/${l}`, 'layout');
}
export async function resolveComplaint(f: FormData) {
  const l = loc(f), u = await requireUser(l, ['admin']), cid = id(f, 'id');
  await q("update complaints set status='resolved' where id=$1", [cid]); await audit(u.id, 'complaint.resolve', 'complaint', cid); revalidatePath(`/${l}/dashboard`);
}
export async function createBroker(f: FormData) {
  const l = loc(f), u = await requireUser(l, ['admin']), email = s(f, 'email').toLowerCase(), name = s(f, 'name', 100), pw = String(f.get('password') ?? ''), a = id(f, 'agency');
  if (!emailOk(email) || !name || pw.length < 10 || !a) redirect(`/${l}/dashboard?e=e_invalid`);
  const r = await one("insert into users(email,name,password_hash,role,agency_id,consent_at) values ($1,$2,$3,'broker',$4,now()) on conflict do nothing returning id", [email, name, await hashPassword(pw), a]);
  if (!r) redirect(`/${l}/dashboard?e=e_taken`);
  await audit(u.id, 'user.create_broker', 'user', r.id); revalidatePath(`/${l}/dashboard`);
}
