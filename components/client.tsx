'use client';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { BASE } from '@/lib/static';
const KEY = 'mz-compare', EV = 'mz-compare';
const read = () => { try { return localStorage.getItem(KEY) ?? ''; } catch { return ''; } };
const sub = (f: () => void) => { addEventListener(EV, f); addEventListener('storage', f); return () => { removeEventListener(EV, f); removeEventListener('storage', f); }; };
const useIds = () => useSyncExternalStore(sub, read, () => '').split(',').filter(Boolean).map(Number);
const write = (ids: number[]) => { try { localStorage.setItem(KEY, ids.join(',')); } catch { /* private mode */ } dispatchEvent(new Event(EV)); };
export function CompareButton({ id, label, on }: { id: number; label: string; on: string }) {
  const ids = useIds(), has = ids.includes(id);
  return <button type="button" className="link" aria-pressed={has} disabled={!has && ids.length >= 4} onClick={() => write(has ? ids.filter(i => i !== id) : [...ids, id])}>{has ? on : label}</button>;
}
export function CompareBar({ locale, label }: { locale: string; label: string }) {
  const ids = useIds(), path = usePathname();
  return ids.length && !path.endsWith('/compare') ? <Link className="btn gold compare-bar" href={`/${locale}/compare?ids=${ids.join(',')}`}>{label} ({ids.length})</Link> : null;
}
export function LangLink({ to, label }: { to: string; label: string }) {
  const path = usePathname(), q = useSearchParams().toString();
  return <a href={`${BASE}/${to}${path.slice(3)}${q ? `?${q}` : ''}`} lang={to} hrefLang={to}>{label}</a>;
}
/** Keeps ?ref=CODE for the visit so an inquiry made later is credited to whoever sent the visitor. */
export function RefField() {
  const q = useSearchParams(), [v, set] = useState(''), [c, setC] = useState('');
  useEffect(() => { try { const r = q.get('ref'); if (r) sessionStorage.setItem('mz-ref', r); set(sessionStorage.getItem('mz-ref') ?? ''); const u = q.get('utm_campaign'); if (u) sessionStorage.setItem('mz-camp', u); setC(sessionStorage.getItem('mz-camp') ?? ''); } catch { /* optional */ } }, [q]);
  return <><input type="hidden" name="ref" value={v} readOnly /><input type="hidden" name="campaign" value={c} readOnly /></>;
}
export type Pin = { lat: number; lng: number; n: number; title: string; href: string };
export function MapView({ pins, label }: { pins: Pin[]; label: string }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let map: import('leaflet').Map | undefined, dead = false;
    import('leaflet').then(({ default: Lf }) => {
      if (dead || !el.current) return;
      map = Lf.map(el.current, { scrollWheelZoom: false });
      Lf.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap contributors' }).addTo(map);
      for (const p of pins) {
        const a = document.createElement('a'); a.href = p.href; a.textContent = `${p.title} (${p.n})`;
        Lf.marker([p.lat, p.lng], { title: p.title, alt: p.title, icon: Lf.divIcon({ className: 'pin', html: String(p.n), iconSize: [34, 34] }) }).bindPopup(a).addTo(map);
      }
      if (pins.length) map.fitBounds(pins.map(p => [p.lat, p.lng] as [number, number]), { padding: [40, 40], maxZoom: 12 }); else map.setView([24.9, 55.3], 7);
    });
    return () => { dead = true; map?.remove(); };
  }, [pins]);
  return <div ref={el} className="map" role="region" aria-label={label} dir="ltr" />;
}
