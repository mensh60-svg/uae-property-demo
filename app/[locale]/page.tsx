import Link from 'next/link';
import { Card, Select } from '@/components/ui';
import { emirates, search, TYPES } from '@/lib/listings';
import { BASE } from '@/lib/static';
import { L, num, tr, type Locale } from '@/lib/i18n';
export default async function Home({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale: l } = await params, t = tr(l);
  const [em, latest, off] = await Promise.all([emirates(), search({ completion: 'ready' }, 6), search({ completion: 'offplan' }, 3)]);
  return <>
    <section className="hero"><Skyline /><div className="wrap"><h1>{t('heroTitle')}</h1><p>{t('heroSub')}</p>
      <form action={`${BASE}/${l}/search`} className="searchbar">
        <Select label={t('purpose')} name="purpose" value="sale" options={[['sale', t('buy')], ['rent', t('rent')]]} />
        <label className="field grow"><span>{t('where')}</span><input name="q" /></label>
        <Select label={t('type')} name="type" options={[['', t('anyType')], ...TYPES.map(x => [x, t(x)] as [string, string])]} />
        <button className="btn gold">{t('search')}</button></form></div></section>
    {latest.total > 0 && <section className="wrap page"><h2>{t('browseEmirate')}</h2><ul className="emirates">{em.map(e => <li key={e.code}><Link href={`/${l}/area/${e.code}`}><b>{L(e, 'name', l)}</b><span>{num(e.n, l)} {t('listings')}</span></Link></li>)}</ul>
      <div className="head"><h2>{t('latest')}</h2><Link href={`/${l}/search`}>{t('seeAll')}</Link></div><div className="grid">{latest.rows.map(x => <Card key={x.id} x={x} l={l} />)}</div></section>}
    <section className="band"><div className="wrap"><div><h2>{t('runNumbers')}</h2><p>{t('runNumbersSub')}</p></div><Link className="btn gold" href={`/${l}/invest`}>{t('openCalc')}</Link></div></section>
    {off.total > 0 && <section className="wrap page"><div className="head"><h2>{t('newProjects')}</h2><Link href={`/${l}/search?completion=offplan`}>{t('seeAll')}</Link></div><div className="grid">{off.rows.map(x => <Card key={x.id} x={x} l={l} />)}</div></section>}</>;
}
/** An invented skyline seen through a repeating arcade. It depicts no real building. */
function Skyline() {
  const b = [[0, 70, 90], [64, 48, 150], [120, 80, 110], [210, 56, 210], [272, 90, 130], [372, 44, 250], [424, 84, 170], [520, 60, 120], [588, 72, 230], [670, 96, 140], [776, 50, 280], [834, 84, 180], [930, 66, 120], [1004, 90, 200], [1104, 96, 140]];
  return <svg className="skyline" viewBox="0 0 1200 340" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    {b.map(([x, w, h], i) => <g key={i}><path d={i % 3 === 1 ? `M${x} 340 V${340 - h} a${w / 2} ${w / 2} 0 0 1 ${w} 0 V340Z` : `M${x} 340 V${340 - h} L${x + w} ${340 - h + (i % 2 ? 24 : 0)} V340Z`} fill={i % 2 ? '#1b3551' : '#234464'} />
      {Array.from({ length: Math.floor(h / 22) }, (_, k) => <rect key={k} x={x + 9} y={340 - h + 30 + k * 22} width={w - 18} height="3" fill={(i * 7 + k * 5) % 9 === 0 ? '#C7A56A' : '#3a5b7a'} />)}</g>)}</svg>;
}
