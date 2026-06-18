
create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  kdf_salt text not null,
  verifier_ciphertext text not null,
  verifier_iv text not null,
  kdf_iterations integer not null default 600000,
  created_at timestamptz not null default now()
);

create table public.vault_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  ciphertext text not null,
  iv text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index vault_items_user_id_idx on public.vault_items(user_id);

grant select, insert, update, delete on public.profiles to authenticated;
grant all on public.profiles to service_role;
grant select, insert, update, delete on public.vault_items to authenticated;
grant all on public.vault_items to service_role;

alter table public.profiles enable row level security;
alter table public.vault_items enable row level security;

create policy "Users read own profile" on public.profiles for select to authenticated using (auth.uid() = user_id);
create policy "Users insert own profile" on public.profiles for insert to authenticated with check (auth.uid() = user_id);
create policy "Users update own profile" on public.profiles for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users read own vault" on public.vault_items for select to authenticated using (auth.uid() = user_id);
create policy "Users insert own vault" on public.vault_items for insert to authenticated with check (auth.uid() = user_id);
create policy "Users update own vault" on public.vault_items for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users delete own vault" on public.vault_items for delete to authenticated using (auth.uid() = user_id);

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;

create trigger vault_items_touch before update on public.vault_items
for each row execute function public.touch_updated_at();
