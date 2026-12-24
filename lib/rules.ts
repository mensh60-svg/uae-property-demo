/** Publication gate. Pure so it can be tested and shown to brokers before they submit. */
export type EmirateRule = { code: string; permit_name: string | null; permit_required: boolean; escrow_required_offplan: boolean; max_brokers_per_property: number | null };
export type Candidate = { permit_no: string | null; permit_expires_on: string | null; escrow_ref: string | null; completion: string; otherAgenciesOnProperty: number; duplicateInAgency: boolean };
export type Blocker = 'permit_missing' | 'permit_expired' | 'escrow_missing' | 'broker_cap' | 'duplicate';
export function publicationBlockers(r: EmirateRule, c: Candidate, today = new Date().toISOString().slice(0, 10)): Blocker[] {
  const b: Blocker[] = [];
  if (r.permit_required && !c.permit_no) b.push('permit_missing');
  if (r.permit_required && c.permit_no && (!c.permit_expires_on || c.permit_expires_on < today)) b.push('permit_expired');
  if (r.escrow_required_offplan && c.completion === 'offplan' && !c.escrow_ref) b.push('escrow_missing');
  if (r.max_brokers_per_property !== null && c.otherAgenciesOnProperty >= r.max_brokers_per_property) b.push('broker_cap');
  if (c.duplicateInAgency) b.push('duplicate');
  return b;
}
