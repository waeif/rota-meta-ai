-- Haberlerin yapay zekâ değerlendirmesi: kulüp için uygunluk, 1-10 puan, konu ve kısa gerekçe.
-- Bu alanları yalnızca sunucudaki arka plan işi (service role) yazar. Kullanıcıların güncelleme
-- yetkisi sütun bazında yalnızca dismissed_at / dismissed_by ile sınırlı kalır; yeni sütunlar okunabilir ama yazılamaz.
-- Mevcut haberler silinmez veya değişmez; değerlendirilmemiş haberlerde alanlar boş kalır.

alter table public.news_items
  add column ai_score smallint check (ai_score between 1 and 10),
  add column ai_relevant boolean,
  add column ai_topic text check (
    ai_topic in ('kariyer', 'yazilim', 'yapay-zeka', 'girisimcilik', 'firsat', 'genel-teknoloji', 'diger')
  ),
  add column ai_reason text check (char_length(ai_reason) <= 300),
  add column ai_evaluated_at timestamptz,
  add column ai_attempts smallint not null default 0 check (ai_attempts between 0 and 10);

-- Değerlendirme kuyruğu: henüz puanlanmamış, silinmemiş haberler.
create index news_items_ai_pending_idx on public.news_items (fetched_at desc)
  where ai_evaluated_at is null and dismissed_at is null;

-- "Önerilenler" ve puana göre sıralama.
create index news_items_ai_score_idx on public.news_items (ai_score desc)
  where dismissed_at is null and ai_score is not null;
