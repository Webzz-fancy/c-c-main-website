-- Apply before deploying the consultation-brief checkout. Nullable preserves
-- existing records and the separate private test checkout; server validates
-- new live submissions. Existing server-only permissions and RLS remain.
alter table public.strategy_bookings
  add column if not exists business_name text,
  add column if not exists business_overview text,
  add column if not exists consultation_focus text;
