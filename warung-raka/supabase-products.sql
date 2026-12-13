-- Jalankan sekali di Supabase SQL Editor untuk sinkronisasi daftar produk.
create table if not exists public.user_products (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  price bigint not null check (price > 0),
  created_at timestamptz not null default now()
);
create index if not exists user_products_user_id_idx on public.user_products(user_id);
alter table public.user_products enable row level security;
drop policy if exists "Users can view own products" on public.user_products;
create policy "Users can view own products" on public.user_products for select using (auth.uid() = user_id);
drop policy if exists "Users can insert own products" on public.user_products;
create policy "Users can insert own products" on public.user_products for insert with check (auth.uid() = user_id);
drop policy if exists "Users can update own products" on public.user_products;
create policy "Users can update own products" on public.user_products for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can delete own products" on public.user_products;
create policy "Users can delete own products" on public.user_products for delete using (auth.uid() = user_id);
