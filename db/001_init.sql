-- Module 1: marketplace, accounts, trust, leads, saved analyses.
create type user_role as enum ('buyer','investor','broker','admin');
create type listing_status as enum ('draft','in_review','live','rejected','archived');
create type verification_status as enum ('official','documents_reviewed','seller_provided','pending','expired');
create type facet as enum ('permit','broker_licence','ownership','escrow');
create type lead_stage as enum ('new','contacted','qualified','viewing','negotiation','won','lost');

-- One row per emirate. Rules are data, so a Dubai rule can never leak into another emirate.
create table emirates (
  code text primary key,
  name_en text not null, name_ar text not null,
  authority_en text not null, authority_ar text not null, authority_url text not null,
  permit_name text,                       -- null = no permit scheme confirmed yet
  permit_required boolean not null,
  escrow_required_offplan boolean not null,
  max_brokers_per_property int,           -- null = no confirmed limit
  foreign_tenure_en text not null, foreign_tenure_ar text not null,
  legal_reviewed_on date                  -- null until counsel signs the row off
);

create table communities (
  id serial primary key,
  emirate text not null references emirates(code),
  slug text not null unique,
  name_en text not null, name_ar text not null,
  lat double precision not null, lng double precision not null
);

create table agencies (
  id serial primary key,
  name_en text not null, name_ar text not null,
  licence_no text, emirate text not null references emirates(code),
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create table developers (
  id serial primary key, name_en text not null, name_ar text not null,
  is_demo boolean not null default false
);

create table users (
  id serial primary key,
  email text not null unique check (email = lower(email)),
  name text not null, phone text,
  password_hash text not null,
  role user_role not null default 'buyer',
  agency_id int references agencies(id),
  consent_at timestamptz not null,
  created_at timestamptz not null default now(),
  check ((role = 'broker') = (agency_id is not null))
);

create table sessions (
  token_hash text primary key,            -- only the hash is stored
  user_id int not null references users(id) on delete cascade,
  expires_at timestamptz not null
);

create table login_attempts (key text not null, at timestamptz not null default now());
create index on login_attempts (key, at);

create table listings (
  id serial primary key,
  agency_id int not null references agencies(id),
  created_by int references users(id),
  community_id int not null references communities(id),
  developer_id int references developers(id),
  property_ref text not null,             -- title deed or unit reference; finds duplicates
  status listing_status not null default 'draft',
  purpose text not null check (purpose in ('sale','rent')),
  completion text not null check (completion in ('ready','offplan')),
  type text not null check (type in ('apartment','villa','townhouse','penthouse','land','office','retail','warehouse')),
  title_en text not null, title_ar text not null,
  description_en text not null default '', description_ar text not null default '',
  price_aed numeric(14,2) not null check (price_aed > 0),   -- yearly rent when purpose = rent
  bedrooms int check (bedrooms between 0 and 20),
  bathrooms int check (bathrooms between 0 and 20),
  size_sqft numeric(10,1) not null check (size_sqft > 0),
  furnished boolean not null default false,
  handover date, payment_plan text,
  tenure text not null check (tenure in ('foreign_freehold','usufruct','uae_gcc','confirm')),
  service_charge_aed numeric(12,2),       -- yearly
  est_annual_rent_aed numeric(12,2),
  permit_no text, permit_expires_on date,
  escrow_ref text,
  sponsored boolean not null default false,
  is_demo boolean not null default false,
  reject_reason text,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  check (completion = 'ready' or handover is not null)
);
create index on listings (status, purpose, price_aed);
create index on listings (community_id);
create index on listings (property_ref);
create index listings_text on listings using gin (to_tsvector('simple', title_en || ' ' || title_ar || ' ' || description_en || ' ' || description_ar));

create table files (
  id uuid primary key default gen_random_uuid(),
  listing_id int not null references listings(id) on delete cascade,
  kind text not null check (kind in ('photo','document')),   -- documents are never public
  mime text not null, bytes int not null, original_name text not null,
  created_at timestamptz not null default now()
);

create table verifications (
  listing_id int not null references listings(id) on delete cascade,
  facet facet not null,
  status verification_status not null default 'pending',
  source text,                            -- where it was checked
  evidence_ref text,                      -- register reference or file id
  checked_by int references users(id), checked_at timestamptz,
  expires_on date,
  primary key (listing_id, facet),
  -- "official" is impossible without a named source, a reference, a person and a time.
  check (status <> 'official' or (source is not null and evidence_ref is not null and checked_by is not null and checked_at is not null)),
  check (status <> 'documents_reviewed' or (checked_by is not null and checked_at is not null))
);

-- A listing is only as trusted as its weakest check. Expiry is computed, never remembered.
create view listing_trust as
select listing_id,
  (array['expired','pending','seller_provided','documents_reviewed','official'])[min(
    case when expires_on < current_date then 1
      else array_position(array['expired','pending','seller_provided','documents_reviewed','official'], status::text) end)] as status
from verifications group by listing_id;

create table favorites (
  user_id int references users(id) on delete cascade,
  listing_id int references listings(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);

create table leads (
  id serial primary key,
  listing_id int not null references listings(id),
  agency_id int not null references agencies(id),
  user_id int references users(id) on delete set null,
  name text not null, email text not null, phone text, message text,
  viewing_at timestamptz,
  budget_aed numeric(14,2),
  source text,                            -- referral or campaign code from ?ref=
  stage lead_stage not null default 'new',
  follow_up_on date,
  consent_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index on leads (agency_id, stage);

create table lead_events (
  id serial primary key,
  lead_id int not null references leads(id) on delete cascade,
  user_id int references users(id), kind text not null, body text,
  at timestamptz not null default now()
);

create table analyses (
  id serial primary key,
  user_id int not null references users(id) on delete cascade,
  listing_id int references listings(id) on delete set null,
  name text not null, inputs jsonb not null,
  created_at timestamptz not null default now()
);

create table complaints (
  id serial primary key,
  listing_id int not null references listings(id) on delete cascade,
  reason text not null, details text, email text,
  status text not null default 'open' check (status in ('open','resolved')),
  created_at timestamptz not null default now()
);

create table audit_log (
  id bigserial primary key,
  user_id int, action text not null, entity text not null, entity_id text not null,
  detail jsonb, at timestamptz not null default now()
);
-- Append-only: history cannot be rewritten through the application.
create function audit_immutable() returns trigger language plpgsql as $$ begin raise exception 'audit_log is append-only'; end $$;
create trigger audit_no_change before update or delete on audit_log for each row execute function audit_immutable();
