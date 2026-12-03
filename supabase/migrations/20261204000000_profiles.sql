-- Aşama 2: Kullanıcı profilleri ve roller
-- Supabase panelinde SQL Editor'da bir kez çalıştırılır.

create type public.user_role as enum ('ana_admin', 'admin', 'editor', 'goruntuleyici');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null default '' check (char_length(full_name) <= 100),
  role public.user_role not null default 'goruntuleyici',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Sistemde en fazla bir Ana Admin olabilir.
create unique index profiles_single_ana_admin on public.profiles (role) where role = 'ana_admin';

-- Erişim: varsayılan olarak hiçbir şeye izin yok, izinler tek tek veriliyor.
alter table public.profiles enable row level security;

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
-- Kullanıcılar yalnızca ad alanını güncelleyebilir; rol ve durum değişiklikleri sunucu tarafında yapılır.
grant update (full_name) on public.profiles to authenticated;

-- Oturumdaki kullanıcının rolü; kullanıcı pasifse null döner.
create function public.current_user_role()
returns public.user_role
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.profiles where id = (select auth.uid()) and is_active
$$;

revoke execute on function public.current_user_role() from public, anon;
grant execute on function public.current_user_role() to authenticated;

create policy "Aktif üyeler profilleri görebilir"
  on public.profiles for select
  to authenticated
  using (id = (select auth.uid()) or (select public.current_user_role()) is not null);

create policy "Aktif üyeler kendi profilini güncelleyebilir"
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()) and is_active)
  with check (id = (select auth.uid()));

-- updated_at alanını otomatik günceller.
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Ana Admin koruması: rolü, durumu ve kaydı yalnızca Supabase panelinden (postgres) değiştirilebilir.
-- Uygulama sunucusu (service_role) dahil hiçbir istemci Ana Admin atayamaz veya değiştiremez.
create function public.protect_ana_admin()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('postgres', 'supabase_admin') then
    return coalesce(new, old);
  end if;

  if tg_op = 'INSERT' and new.role = 'ana_admin' then
    raise exception 'Ana Admin rolü panelden atanamaz.';
  elsif tg_op = 'UPDATE' then
    if old.role = 'ana_admin' and (new.role <> 'ana_admin' or not new.is_active) then
      raise exception 'Ana Admin hesabının rolü veya durumu değiştirilemez.';
    elsif new.role = 'ana_admin' and old.role <> 'ana_admin' then
      raise exception 'Ana Admin rolü panelden atanamaz.';
    end if;
  elsif tg_op = 'DELETE' and old.role = 'ana_admin' then
    raise exception 'Ana Admin hesabı silinemez.';
  end if;

  return coalesce(new, old);
end;
$$;

create trigger profiles_protect_ana_admin
  before insert or update or delete on public.profiles
  for each row execute function public.protect_ana_admin();

-- Yeni kullanıcı oluşturulduğunda profilini açar.
-- Rol yalnızca sunucunun belirleyebildiği app_metadata'dan okunur; Ana Admin hiçbir zaman buradan atanmaz.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_role text := new.raw_app_meta_data ->> 'role';
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    coalesce(new.email, ''),
    left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 100),
    case
      when requested_role in ('admin', 'editor', 'goruntuleyici') then requested_role::public.user_role
      else 'goruntuleyici'
    end
  );
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Mevcut kullanıcılar için profil aç.
insert into public.profiles (id, email, full_name)
select id, coalesce(email, ''), left(coalesce(raw_user_meta_data ->> 'full_name', ''), 100)
from auth.users
on conflict (id) do nothing;

-- Ana Admin'i belirle.
update public.profiles
set role = 'ana_admin', full_name = case when full_name = '' then 'Celal Ayberk Çeltikci' else full_name end
where email = 'celtikcicelalayberk@gmail.com';
