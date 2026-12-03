-- Haber merkezi: kaynaklardan otomatik çekilen haberler.
-- Haberleri yalnızca sunucudaki çekme işi ekler. Silinen haber kalıcı olarak gizlenir
-- (dismissed_at) ve aynı bağlantı tekrar çekildiğinde geri gelmez.

create table public.news_items (
  id uuid primary key default gen_random_uuid(),
  source_id uuid references public.news_sources (id) on delete set null,
  source_name text not null,
  category text not null check (category in ('yapay-zeka', 'yazilim', 'teknoloji', 'ai-araclari', 'sirketler')),
  title text not null check (char_length(title) between 1 and 300),
  link text not null unique check (link ~ '^https?://' and char_length(link) <= 1000),
  summary text not null default '' check (char_length(summary) <= 600),
  published_at timestamptz,
  fetched_at timestamptz not null default now(),
  dismissed_at timestamptz,
  dismissed_by uuid references public.profiles (id) on delete set null
);

create index news_items_visible_idx on public.news_items (coalesce(published_at, fetched_at) desc)
  where dismissed_at is null;

alter table public.news_items enable row level security;

revoke all on public.news_items from anon, authenticated;
grant select on public.news_items to authenticated;
-- Ana Admin haberi yalnızca gizleyebilir; başlık, bağlantı gibi alanlar değiştirilemez.
grant update (dismissed_at, dismissed_by) on public.news_items to authenticated;

create policy "Aktif üyeler haberleri görebilir"
  on public.news_items for select
  to authenticated
  using (
    (select public.current_user_role()) = 'ana_admin'
    or ((select public.current_user_role()) is not null and dismissed_at is null)
  );

create policy "Yalnızca Ana Admin haber silebilir"
  on public.news_items for update
  to authenticated
  using ((select public.current_user_role()) = 'ana_admin')
  with check ((select public.current_user_role()) = 'ana_admin');
