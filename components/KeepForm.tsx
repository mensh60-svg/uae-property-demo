'use client';
import { startTransition, useActionState } from 'react';
/** Submits without resetting the form, so a blocked listing keeps everything the broker typed. */
export function KeepForm({ action, text, blocked, children }: { action: (prev: string, f: FormData) => Promise<string>; text: Record<string, string>; blocked: string; children: React.ReactNode }) {
  const [e, run, busy] = useActionState(action, '');
  return <form className="form2" onSubmit={ev => { ev.preventDefault(); const f = new FormData(ev.currentTarget); startTransition(() => run(f)); }}>
    {children}
    {e && <div className="alert full" role="alert">{!e.startsWith('e_') && <b>{blocked}</b>}<ul>{e.split(',').map(k => <li key={k}>{text[k] ?? text.e_invalid}</li>)}</ul></div>}
    <button className="btn" disabled={busy}>{text.submitReview}</button></form>;
}
