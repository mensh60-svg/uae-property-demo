-- Pilot: a marketer brings clients, one licensed brokerage closes.
alter table agencies
  add column is_pilot boolean not null default false,
  add column whatsapp text check (whatsapp ~ '^\+[0-9]{8,15}$'),
  add column campaign_permit_no text, add column campaign_permit_expires_on date;
create unique index one_pilot_agency on agencies (is_pilot) where is_pilot;
alter table leads
  alter column listing_id drop not null,
  alter column email drop not null,
  add column goal text check (goal in ('live','invest')),
  add column budget_band text check (budget_band in ('under_750k','750k_1500k','1500k_3m','over_3m')),
  add column timeline text check (timeline in ('now','3_months','6_months','exploring')),
  add column funding text check (funding in ('cash','mortgage','plan','unsure')),
  add column grade text check (grade in ('A','B','C')),
  add column campaign text,
  add column first_contact_at timestamptz,
  add column deal_value_aed numeric(14,2) check (deal_value_aed >= 0),
  add column fee_due_aed numeric(12,2) check (fee_due_aed >= 0),
  add column fee_paid_on date;
create index on leads (agency_id, phone);
