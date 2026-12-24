/** Lead rules, kept pure so both sides of the pilot can check them. */
export const BANDS = ['under_750k', '750k_1500k', '1500k_3m', 'over_3m'] as const;
export const TIMES = ['now', '3_months', '6_months', 'exploring'] as const;
export const FUNDS = ['cash', 'mortgage', 'plan', 'unsure'] as const;
/** Budget 0-2, timing 0-2, funding 0-1. A is 4 or 5, B is 2 or 3, C is less. */
export function grade(x: { budget_band: string; timeline: string; funding: string }): 'A' | 'B' | 'C' {
  const s = ({ under_750k: 0, '750k_1500k': 1 }[x.budget_band] ?? 2) + ({ now: 2, '3_months': 2, '6_months': 1 }[x.timeline] ?? 0) + (x.funding === 'unsure' ? 0 : 1);
  return s >= 4 ? 'A' : s >= 2 ? 'B' : 'C';
}
/** Returns +country form, or null. Local Egyptian and UAE mobiles are recognised; Arabic digits are accepted. */
export function phone(raw: string): string | null {
  let d = raw.replace(/[٠-٩]/g, c => String(c.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, c => String(c.charCodeAt(0) - 0x6f0));
  const plus = /^\s*\+/.test(d); d = d.replace(/\D/g, '');
  if (plus) { /* already international */ } else if (d.startsWith('00')) d = d.slice(2); else if (/^01[0125]\d{8}$/.test(d)) d = `2${d}`; else if (/^05\d{8}$/.test(d)) d = `971${d.slice(1)}`; else if (!/^(20|971|966|965|974|973|968)\d{8,}$/.test(d)) return null;
  return /^[1-9]\d{7,14}$/.test(d) ? `+${d}` : null;
}
export type Company = { licence_no: string | null; campaign_permit_no: string | null; campaign_permit_expires_on: string | null };
/** The public form stays shut until a licensed company and a current advertising permit are on record. */
export const canCollect = (a: Company | undefined, today = new Date().toISOString().slice(0, 10)) => !!a?.licence_no && !!a.campaign_permit_no && !!a.campaign_permit_expires_on && a.campaign_permit_expires_on >= today;
