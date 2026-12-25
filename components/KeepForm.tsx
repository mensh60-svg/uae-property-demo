'use client';
import { startTransition, useActionState, useState } from 'react';
/** Phone photos are often 5 to 12 MB. They are resized here, so uploads are quick and never rejected for size. */
async function shrink(f: File): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/.test(f.type) || f.size < 900_000) return f;
  try {
    const b = await createImageBitmap(f, { imageOrientation: 'from-image' }), k = Math.min(1, 2000 / Math.max(b.width, b.height)), c = document.createElement('canvas');
    c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext('2d')!.drawImage(b, 0, 0, c.width, c.height);
    const o = await new Promise<Blob | null>(r => c.toBlob(r, 'image/jpeg', .85)); return o && o.size < f.size ? new File([o], f.name.replace(/\.\w+$/, '.jpg'), { type: 'image/jpeg' }) : f;
  } catch { return f; }
}
/** Submits without resetting the form, so a refused listing keeps everything that was typed. */
export function KeepForm({ action, text, blocked, submit, children }: { action: (prev: string, f: FormData) => Promise<string>; text: Record<string, string>; blocked: string; submit: string; children: React.ReactNode }) {
  const [e, run, busy] = useActionState(action, ''), [prep, setPrep] = useState(false);
  return <form className="form2" onSubmit={async ev => {
    ev.preventDefault(); const f = new FormData(ev.currentTarget), ph = f.getAll('photos').filter((x): x is File => x instanceof File && x.size > 0);
    setPrep(true); f.delete('photos'); for (const x of ph) f.append('photos', await shrink(x)); setPrep(false); startTransition(() => run(f));
  }}>
    {children}
    {e && <div className="alert full" role="alert">{!e.startsWith('e_') && <b>{blocked}</b>}<ul>{e.split(',').map(k => <li key={k}>{text[k] ?? text.e_invalid}</li>)}</ul></div>}
    <button className="btn" disabled={busy || prep}>{busy || prep ? text.saving : submit}</button></form>;
}
