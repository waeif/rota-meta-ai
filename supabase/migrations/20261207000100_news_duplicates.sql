-- Aynı olay tespiti: farklı kaynaklardan gelen aynı haber, ilk görülen habere bağlanır.
-- Bağlantıyı yalnızca sunucudaki arka plan işi (service role) yazar; kullanıcıların sütun yetkisi değişmez.
-- Haber silinmez; tekrar olan haber listede varsayılan olarak gizlenir ve asıl haberin kartında "N kaynak" olarak görünür.

alter table public.news_items
  add column duplicate_of uuid references public.news_items (id) on delete set null,
  add constraint news_items_not_self_duplicate check (duplicate_of is null or duplicate_of <> id);

create index news_items_duplicate_of_idx on public.news_items (duplicate_of)
  where duplicate_of is not null;
