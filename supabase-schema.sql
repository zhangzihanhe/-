create extension if not exists pgcrypto;

create table if not exists public.cards (
  id uuid primary key default gen_random_uuid(),
  english text not null,
  note text default '',
  image_path text not null,
  library_type text not null default 'english',
  date_key date not null default current_date,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.cards
add column if not exists library_type text not null default 'english';

alter table public.cards enable row level security;

drop policy if exists "authenticated users can read cards" on public.cards;
drop policy if exists "authenticated users can insert cards" on public.cards;
drop policy if exists "authenticated users can update cards" on public.cards;
drop policy if exists "authenticated users can delete cards" on public.cards;

create policy "authenticated users can read cards"
on public.cards for select
to authenticated
using (true);

create policy "authenticated users can insert cards"
on public.cards for insert
to authenticated
with check (true);

create policy "authenticated users can update cards"
on public.cards for update
to authenticated
using (true)
with check (true);

create policy "authenticated users can delete cards"
on public.cards for delete
to authenticated
using (true);

insert into storage.buckets (id, name, public)
values ('card-images', 'card-images', true)
on conflict (id) do update set public = true;

drop policy if exists "authenticated users can upload card images" on storage.objects;
drop policy if exists "authenticated users can update card images" on storage.objects;
drop policy if exists "authenticated users can delete card images" on storage.objects;
drop policy if exists "public can view card images" on storage.objects;

create policy "public can view card images"
on storage.objects for select
to public
using (bucket_id = 'card-images');

create policy "authenticated users can upload card images"
on storage.objects for insert
to authenticated
with check (bucket_id = 'card-images');

create policy "authenticated users can update card images"
on storage.objects for update
to authenticated
using (bucket_id = 'card-images')
with check (bucket_id = 'card-images');

create policy "authenticated users can delete card images"
on storage.objects for delete
to authenticated
using (bucket_id = 'card-images');
