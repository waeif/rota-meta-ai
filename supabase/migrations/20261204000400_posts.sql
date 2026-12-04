-- Gönderiler: İçerik Stüdyosu'nda hazırlanan ve Onay Merkezi'nden geçen Instagram içerikleri.
-- Onay kuralları veritabanında da korunur: onaysız içerik "planlandı" durumuna geçemez,
-- onaylanmış içeriğin metni değişirse tekrar onaya düşer, "yayınlandı" durumunu kullanıcılar veremez.

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 200),
  caption text not null default '' check (char_length(caption) <= 2200),
  hashtags text[] not null default '{}' check (cardinality(hashtags) <= 30),
  cta text not null default '' check (char_length(cta) <= 300),
  format text not null default 'tekli' check (format in ('tekli', 'carousel')),
  slides jsonb not null default '[]' check (jsonb_typeof(slides) = 'array'),
  status text not null default 'taslak'
    check (status in ('taslak', 'onay-bekliyor', 'planlandi', 'yayinlandi', 'reddedildi')),
  source text not null default 'manuel' check (source in ('ai-haber', 'manuel')),
  news_id uuid references public.news_items (id) on delete set null,
  source_title text check (char_length(source_title) <= 300),
  source_url text check (source_url ~ '^https?://' and char_length(source_url) <= 1000),
  source_name text check (char_length(source_name) <= 120),
  source_summary text check (char_length(source_summary) <= 600),
  publish_at timestamptz,
  review_note text check (char_length(review_note) <= 500),
  author_id uuid default auth.uid() references public.profiles (id) on delete set null,
  author_label text check (char_length(author_label) <= 60),
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint posts_planned_needs_date check (status <> 'planlandi' or publish_at is not null)
);

create index posts_status_idx on public.posts (status, publish_at);
create index posts_created_idx on public.posts (created_at desc);

alter table public.posts enable row level security;

revoke all on public.posts from anon, authenticated;
grant select, insert, update on public.posts to authenticated;

create policy "Aktif üyeler gönderileri görebilir"
  on public.posts for select
  to authenticated
  using ((select public.current_user_role()) is not null);

create policy "İçerik yetkisi olanlar gönderi oluşturabilir"
  on public.posts for insert
  to authenticated
  with check ((select public.current_user_role()) in ('ana_admin', 'admin', 'editor'));

create policy "İçerik yetkisi olanlar gönderileri düzenleyebilir"
  on public.posts for update
  to authenticated
  using ((select public.current_user_role()) in ('ana_admin', 'admin', 'editor'))
  with check ((select public.current_user_role()) in ('ana_admin', 'admin', 'editor'));

create trigger posts_set_updated_at
  before update on public.posts
  for each row execute function public.set_updated_at();

-- Durum geçişlerini ve onay bilgisini korur. Sunucu tarafındaki sistem işleri (service_role) muaftır.
create function public.guard_post_changes()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  content_changed boolean;
begin
  if current_user in ('postgres', 'supabase_admin', 'service_role') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.status not in ('taslak', 'onay-bekliyor') then
      raise exception 'Yeni içerik yalnızca taslak veya onay bekliyor durumunda oluşturulabilir.';
    end if;
    new.author_id := auth.uid();
    new.author_label := null;
    new.reviewed_by := null;
    new.reviewed_at := null;
    return new;
  end if;

  if old.status = 'yayinlandi' then
    raise exception 'Yayınlanmış içerik değiştirilemez.';
  end if;
  if new.status = 'yayinlandi' then
    raise exception 'Yayınlandı durumunu yalnızca yayınlama sistemi verebilir.';
  end if;

  new.author_id := old.author_id;
  new.author_label := old.author_label;
  new.created_at := old.created_at;

  content_changed := (new.title, new.caption, new.hashtags, new.cta, new.format, new.slides)
    is distinct from (old.title, old.caption, old.hashtags, old.cta, old.format, old.slides);

  if new.status is distinct from old.status then
    if new.status in ('planlandi', 'reddedildi') then
      new.reviewed_by := auth.uid();
      new.reviewed_at := now();
    else
      new.reviewed_by := null;
      new.reviewed_at := null;
    end if;
  elsif old.status = 'planlandi' and content_changed then
    new.status := 'onay-bekliyor';
    new.reviewed_by := null;
    new.reviewed_at := null;
  else
    new.reviewed_by := old.reviewed_by;
    new.reviewed_at := old.reviewed_at;
  end if;

  return new;
end;
$$;

create trigger posts_guard_changes
  before insert or update on public.posts
  for each row execute function public.guard_post_changes();
