-- MoonTradr user activity schema: secure baseline
--
-- This migration deliberately creates no RLS policy. With RLS enabled, Data API
-- access fails closed until the project has an authenticated Privy-to-backend
-- bridge. A wallet_address supplied by a mobile client is not proof that the
-- caller owns that wallet.

create extension if not exists pgcrypto;

create table if not exists public.user_activities (
  id uuid primary key default gen_random_uuid(),
  wallet_address text not null check (char_length(wallet_address) between 32 and 44),
  type text not null check (type in ('buy', 'sell', 'transfer')),
  token_address text not null check (char_length(token_address) between 32 and 44),
  token_symbol text not null check (char_length(token_symbol) between 1 and 32),
  token_logo_uri text,
  amount numeric not null check (amount >= 0),
  price_usd numeric check (price_usd is null or price_usd >= 0),
  value_usd numeric check (value_usd is null or value_usd >= 0),
  tx_signature text,
  created_at timestamptz not null default now(),
  constraint confirmed_trade_requires_signature check (
    type = 'transfer' or nullif(trim(tx_signature), '') is not null
  )
);

create index if not exists user_activities_wallet_created_idx
  on public.user_activities (wallet_address, created_at desc);

create unique index if not exists user_activities_tx_signature_unique_idx
  on public.user_activities (tx_signature)
  where tx_signature is not null and trim(tx_signature) <> '';

alter table public.user_activities enable row level security;
alter table public.user_activities force row level security;

revoke all on table public.user_activities from anon, authenticated;

comment on table public.user_activities is
  'Confirmed MoonTradr wallet activity. Access requires verified server-side identity policies.';

