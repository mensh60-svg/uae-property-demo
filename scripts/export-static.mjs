// Saves a running static-demo server as plain files for GitHub Pages: node scripts/export-static.mjs <server> <base> <out>
import { cp, mkdir, rm, writeFile } from 'node:fs/promises'; import path from 'node:path';
const [srv, base, out] = process.argv.slice(2);
await rm(out, { recursive: true, force: true }); await mkdir(out, { recursive: true });
const seen = new Set(), queue = ['/en', '/ar'];
while (queue.length) {
  const p = queue.shift(); if (seen.has(p)) continue; seen.add(p);
  const r = await fetch(srv + base + p); if (!r.ok) throw new Error(`${p}: ${r.status}`);
  const h = await r.text(), f = path.join(out, `${p}.html`); await mkdir(path.dirname(f), { recursive: true }); await writeFile(f, h);
  if (p === '/en' || p === '/ar') { await mkdir(path.join(out, p), { recursive: true }); await writeFile(path.join(out, p, 'index.html'), h); }
  for (const [, u] of h.matchAll(/href="([^"]+)"/g)) if (u.startsWith(`${base}/en`) || u.startsWith(`${base}/ar`)) { const q = u.slice(base.length).split(/[?#]/)[0]; if (!seen.has(q)) queue.push(q); }
  for (const l of ['en', 'ar']) if (p === `/${l}`) queue.push(`/${l}/compare`);
  if (p.endsWith('/search')) for (const [, id] of h.matchAll(/\\"id\\":(\d+),\\"agency_id/g)) queue.push(`${p.slice(0, 3)}/property/${id}`);
}
await cp('.next-static/static', path.join(out, '_next/static'), { recursive: true });
await writeFile(path.join(out, '.nojekyll'), ''); await writeFile(path.join(out, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
await writeFile(path.join(out, 'index.html'), `<!doctype html><meta charset="utf-8"><title>Manzil</title><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=${base}/en"><a href="${base}/en">Manzil</a>`);
await writeFile(path.join(out, '404.html'), `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>404</title><body style="font:18px sans-serif;padding:40px"><p>This page does not exist.</p><p dir="rtl">هذه الصفحة غير موجودة.</p><a href="${base}/en">Home</a>`);
console.log(`${seen.size} pages`);
