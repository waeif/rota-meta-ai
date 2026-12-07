-- Haberin tam metni: yayıncı RSS beslemesinde tam metni veriyorsa (content:encoded / Atom content)
-- düz metin olarak saklanır. Haber kartlarında gösterilmez; yalnızca yapay zekâ özetine girdi olur.
-- Tam metin vermeyen kaynaklarda boş kalır. Mevcut RLS politikaları bu sütunu da kapsar.
-- Supabase panelinde SQL Editor'da çalıştırılır; tekrar çalıştırmak güvenlidir.

alter table public.news_items
  add column if not exists content text not null default '';

alter table public.news_items drop constraint if exists news_items_content_length;
alter table public.news_items
  add constraint news_items_content_length check (char_length(content) <= 6000);

notify pgrst, 'reload schema';
