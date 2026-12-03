-- Haber kaynakları: AI içeriklerine temel olacak haberlerin çekildiği RSS adresleri.
-- Okuma dahil tüm işlemler yalnızca Ana Admin'e açıktır.

create table public.news_sources (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  site_url text not null check (site_url ~ '^https?://' and char_length(site_url) <= 500),
  feed_url text not null unique check (feed_url ~ '^https?://' and char_length(feed_url) <= 500),
  category text not null check (category in ('yapay-zeka', 'yazilim', 'teknoloji', 'ai-araclari', 'sirketler')),
  is_active boolean not null default true,
  last_fetched_at timestamptz,
  last_error text check (char_length(last_error) <= 500),
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.news_sources enable row level security;

revoke all on public.news_sources from anon, authenticated;
grant select, insert, update, delete on public.news_sources to authenticated;

create policy "Yalnızca Ana Admin haber kaynaklarını yönetebilir"
  on public.news_sources for all
  to authenticated
  using ((select public.current_user_role()) = 'ana_admin')
  with check ((select public.current_user_role()) = 'ana_admin');

create trigger news_sources_set_updated_at
  before update on public.news_sources
  for each row execute function public.set_updated_at();

-- Başlangıç kaynakları.
insert into public.news_sources (name, site_url, feed_url, category, created_by)
select s.name, s.site_url, s.feed_url, s.category, p.id
from (
  values
    ('Webrazzi', 'https://webrazzi.com', 'https://webrazzi.com/feed/', 'teknoloji'),
    ('ShiftDelete.Net', 'https://shiftdelete.net', 'https://shiftdelete.net/feed', 'teknoloji'),
    ('TechCrunch — Yapay Zekâ', 'https://techcrunch.com', 'https://techcrunch.com/category/artificial-intelligence/feed/', 'yapay-zeka'),
    ('The Verge — Yapay Zekâ', 'https://www.theverge.com', 'https://www.theverge.com/rss/ai-artificial-intelligence/index.xml', 'yapay-zeka'),
    ('MIT Technology Review — Yapay Zekâ', 'https://www.technologyreview.com', 'https://www.technologyreview.com/topic/artificial-intelligence/feed', 'yapay-zeka')
) as s (name, site_url, feed_url, category)
left join public.profiles p on p.role = 'ana_admin'
on conflict (feed_url) do nothing;
