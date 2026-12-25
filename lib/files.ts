import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
const DIR = path.resolve(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR ?? './uploads');
export const MAX = { photo: 5e6, document: 10e6 };
/** Type comes from the file's bytes, never from its name or the browser's claim. */
export function sniff(b: Uint8Array): string | null {
  const h = Buffer.from(b.subarray(0, 12));
  if (h.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image/jpeg';
  if (h.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (h.subarray(0, 4).toString('latin1') === 'RIFF' && h.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
  if (h.subarray(0, 5).toString('latin1') === '%PDF-') return 'application/pdf';
  return null;
}
export async function store(id: string, b: Uint8Array) { await mkdir(DIR, { recursive: true }); await writeFile(path.join(DIR, id), b, { mode: 0o600 }); }
export const drop = (id: string) => rm(path.join(DIR, id), { force: true });
export const load = (id: string) => readFile(path.join(DIR, id));
