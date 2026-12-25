'use client';
import { useRef, useState } from 'react';
/** Swipe, thumbnails, arrow keys and a full-screen view. Slides are ready-made nodes, so photos and drawings both work. */
export function Gallery({ slides, labels }: { slides: React.ReactNode[]; labels: { prev: string; next: string; open: string; close: string; photo: string } }) {
  const [i, setI] = useState(0), track = useRef<HTMLDivElement>(null), box = useRef<HTMLDialogElement>(null), n = slides.length;
  const go = (k: number) => { const j = (k + n) % n; setI(j); track.current?.children[j]?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'start' }); };
  const keys = (e: React.KeyboardEvent) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d && n > 1) { e.preventDefault(); go(i + (document.documentElement.dir === 'rtl' ? -d : d)); } };
  const seen = () => { const t = track.current; if (t) setI(Math.min(n - 1, Math.round(Math.abs(t.scrollLeft) / t.clientWidth))); };
  return <div className="gallery" onKeyDown={keys}>
    <div className="g-main"><div className="g-track" ref={track} onScroll={seen} tabIndex={0} role="group" aria-label={`${labels.photo} ${i + 1} / ${n}`}>{slides.map((s, k) => <div key={k} className="g-slide">{s}</div>)}</div>
      {n > 1 && <><button type="button" className="g-nav g-prev" onClick={() => go(i - 1)} aria-label={labels.prev}>‹</button><button type="button" className="g-nav g-next" onClick={() => go(i + 1)} aria-label={labels.next}>›</button><span className="g-count" dir="ltr">{i + 1} / {n}</span></>}
      <button type="button" className="g-open" onClick={() => box.current?.showModal()}>{labels.open}</button></div>
    {n > 1 && <div className="g-thumbs">{slides.map((s, k) => <button key={k} type="button" aria-label={`${labels.photo} ${k + 1}`} aria-current={k === i ? 'true' : undefined} onClick={() => go(k)}>{s}</button>)}</div>}
    <dialog ref={box} className="g-full" onClick={e => e.target === box.current && box.current?.close()}><div>{slides[i]}</div><button type="button" className="btn" onClick={() => box.current?.close()}>{labels.close}</button></dialog></div>;
}
export function FilterBox({ label, children }: { label: string; children: React.ReactNode }) {
  const [open, set] = useState(false);
  return <div className={open ? 'fbox open' : 'fbox'}><button type="button" className="btn ghost" aria-expanded={open} onClick={() => set(!open)}>{label}</button>{children}</div>;
}
