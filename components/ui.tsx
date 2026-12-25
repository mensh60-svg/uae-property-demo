import Link from 'next/link';
import { Facade } from './Facade';
import { CompareButton } from './client';
import { aed, L, num, pct, tr, type Locale } from '@/lib/i18n';
import type { Row } from '@/lib/db';
export function Badge({ s, l }: { s: string; l: Locale }) { return <span className={`badge b-${s}`}><i aria-hidden="true" />{tr(l)(s)}</span>; }
export function Err({ e, l }: { e?: string; l: Locale }) {
  if (!e) return null; const t = tr(l);
  return <ul className="alert" role="alert">{e.split(',').slice(0, 6).map(k => { let m; try { m = t(k); } catch { m = t('e_invalid'); } return <li key={k}>{m}</li>; })}</ul>;
}
export function Ok({ children }: { children: React.ReactNode }) { return <p className="ok" role="status">{children}</p>; }
export function Field({ label, name, type = 'text', wide, ...p }: { label: string; name: string; type?: string; wide?: boolean } & React.InputHTMLAttributes<HTMLInputElement>) {
  return <label className={wide ? 'field wide' : 'field'}><span>{label}</span><input name={name} type={type} dir={['email', 'tel', 'url'].includes(type) ? 'ltr' : undefined} {...p} /></label>;
}
export function Select({ label, name, value, options, ...p }: { label: string; name: string; value?: string; options: [string, string][] } & Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'value'>) {
  return <label className="field"><span>{label}</span><select name={name} defaultValue={value ?? ''} {...p}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>;
}
export function Media({ x, l, big }: { x: Row; l: Locale; big?: boolean }) {
  return <div className={big ? 'media big' : 'media'}>{x.photo ? <img src={`/api/files/${x.photo}`} alt={L(x, 'title', l)} loading={big ? 'eager' : 'lazy'} /> : <Facade id={x.id} type={x.type} />}</div>;
}
export const priceText = (x: Row, l: Locale) => aed(x.price_aed, l) + (x.purpose === 'rent' ? ` ${tr(l)('year')}` : '');
export function Card({ x, l }: { x: Row; l: Locale }) {
  const t = tr(l);
  return <article className="card">
    <Link href={`/${l}/property/${x.id}`} className="card-link"><div className="card-pic"><Media x={x} l={l} /><span className={`flag f-${x.completion}`}>{t(x.completion)}</span></div>
      <div className="card-body">
        <Badge s={x.trust} l={l} />
        <p className="price">{priceText(x, l)}</p>
        <h3>{L(x, 'title', l)}</h3><p>{L(x, 'community', l)}{l === 'ar' ? '، ' : ', '}{L(x, 'emirate', l)}</p>
        <p className="muted">{x.bedrooms !== null && <>{x.bedrooms === 0 ? t('studio') : `${t('beds')}: ${num(x.bedrooms, l)}`}<b className="dot" /></>}{num(x.size_sqft, l)} {t('sqft')}</p>
        {x.gross_yield && <p className="muted">{t('grossYield')}: <span className="p-est">{pct(x.gross_yield, l)}</span></p>}
      </div></Link>
    <div className="card-foot">{x.sponsored && <span className="tag">{t('sponsored')}</span>}{x.is_demo && <span className="tag">{t('demoTag')}</span>}<CompareButton id={x.id} label={t('compare')} on={t('remove')} /></div>
  </article>;
}
export function Table({ head, rows }: { head: React.ReactNode[]; rows: React.ReactNode[][] }) {
  return <div className="scroll" tabIndex={0}><table><thead><tr>{head.map((h, i) => <th key={i} scope="col">{h}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => j ? <td key={j}>{c}</td> : <th key={j} scope="row">{c}</th>)}</tr>)}</tbody></table></div>;
}
