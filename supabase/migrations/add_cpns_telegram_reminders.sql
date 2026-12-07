-- Migration: CPNS 2026 Study Reminders & Telegram Notification Settings
-- Enables server-side scheduled Telegram study reminders via Supabase Edge Function + pg_cron.

create table if not exists public.cpns_study_reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  telegram_chat_id text not null,
  enabled boolean not null default true,
  timezone text not null default 'Asia/Jakarta',
  schedules jsonb not null default '[]'::jsonb,
  progress_snapshot jsonb not null default '{}'::jsonb,
  last_sent_keys jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  unique(user_id)
);

alter table public.cpns_study_reminders enable row level security;

create policy "Users can view their own CPNS study reminders"
  on public.cpns_study_reminders
  for select
  using (auth.uid() = user_id);

create policy "Users can insert their own CPNS study reminders"
  on public.cpns_study_reminders
  for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own CPNS study reminders"
  on public.cpns_study_reminders
  for update
  using (auth.uid() = user_id);

create policy "Users can delete their own CPNS study reminders"
  on public.cpns_study_reminders
  for delete
  using (auth.uid() = user_id);

create index if not exists idx_cpns_study_reminders_enabled
  on public.cpns_study_reminders (enabled)
  where enabled = true;
