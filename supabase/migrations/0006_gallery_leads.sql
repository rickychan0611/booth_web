-- Guests who unlocked an event gallery with their email (lead capture).
create table if not exists gallery_leads (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  email text not null,
  marketing_opt_in boolean not null default false,
  created_at timestamptz not null default now(),
  unique (event_id, email)
);

create index if not exists gallery_leads_email_idx on gallery_leads (email);

-- Devices that have unlocked galleries. The httpOnly cookie holds the token;
-- a known token unlocks every event gallery on that device.
create table if not exists gallery_unlock_devices (
  token uuid primary key default gen_random_uuid(),
  email text not null,
  created_at timestamptz not null default now()
);

-- Only the server (service role) reads or writes these tables.
alter table gallery_leads enable row level security;
alter table gallery_unlock_devices enable row level security;
