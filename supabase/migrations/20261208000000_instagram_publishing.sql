-- Instagram'a paylaşım (resmî Instagram API). Paylaşım panelden, onaylanmış ("planlandi") içerik için
-- Ana Admin, Admin veya Editör'ün açık tıklamasıyla yapılır; otomatik veya zamanlanmış paylaşım yoktur.
--
-- 1) posts: Instagram gönderi kimliği, bağlantısı, yayın zamanı ve çift paylaşımı önleyen kilit.
--    Bu alanları kullanıcılar doğrudan değiştiremez; yalnızca aşağıdaki fonksiyonlar değiştirir.
-- 2) begin/abort/mark fonksiyonları: yetki ve durum kontrolüyle, RLS ve onay tetikleyicisini aşmadan
--    "yayınlandı" durumunu yalnızca başarılı paylaşımdan sonra verir.
-- 3) Görsel deposu: paylaşım sırasında slaytların geçici JPEG kopyaları "club-images/paylasim/" klasörüne
--    yüklenir; Instagram onları kısa süreli imzalı bağlantıdan çeker, paylaşım sonrası silinir.
--
-- Supabase panelinde SQL Editor'da çalıştırılır; tekrar çalıştırmak güvenlidir.

alter table public.posts add column if not exists instagram_media_id text
  check (instagram_media_id ~ '^[0-9]{1,40}$');
alter table public.posts add column if not exists instagram_permalink text
  check (instagram_permalink ~ '^https://(www\.)?instagram\.com/' and char_length(instagram_permalink) <= 300);
alter table public.posts add column if not exists published_at timestamptz;
alter table public.posts add column if not exists publishing_started_at timestamptz;

-- Instagram alanlarını kullanıcıların doğrudan yazmasını engeller (fonksiyonlar ve sistem işleri muaf).
create or replace function public.guard_post_instagram_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('postgres', 'supabase_admin', 'service_role') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.instagram_media_id := null;
    new.instagram_permalink := null;
    new.published_at := null;
    new.publishing_started_at := null;
    return new;
  end if;
  if (new.instagram_media_id, new.instagram_permalink, new.published_at, new.publishing_started_at)
     is distinct from (old.instagram_media_id, old.instagram_permalink, old.published_at, old.publishing_started_at) then
    raise exception 'Instagram paylaşım bilgileri yalnızca paylaşım sistemi tarafından değiştirilebilir.';
  end if;
  return new;
end;
$$;

drop trigger if exists posts_guard_instagram_fields on public.posts;
create trigger posts_guard_instagram_fields
  before insert or update on public.posts
  for each row execute function public.guard_post_instagram_fields();

-- Ortak kontrol: çağıran aktif Ana Admin, Admin veya Editör olmalı.
create or replace function public.assert_can_publish()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select public.current_user_role()) is null
     or (select public.current_user_role()) not in ('ana_admin', 'admin', 'editor') then
    raise exception 'Instagram''da paylaşmak için yetkin yok.' using errcode = '42501';
  end if;
end;
$$;

-- Paylaşımı başlatır: içerik onaylı olmalı ve başka bir paylaşım sürmüyor olmalı.
-- 10 dakikadan eski kilit yarıda kalmış sayılır. Başarılıysa true döner.
create or replace function public.begin_post_publishing(p_post uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  perform public.assert_can_publish();
  update public.posts
     set publishing_started_at = now()
   where id = p_post
     and status = 'planlandi'
     and (publishing_started_at is null or publishing_started_at < now() - interval '10 minutes')
  returning id into v_id;
  return v_id is not null;
end;
$$;

-- Başarısız paylaşımda kilidi bırakır.
create or replace function public.abort_post_publishing(p_post uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.assert_can_publish();
  update public.posts set publishing_started_at = null where id = p_post and status = 'planlandi';
end;
$$;

-- Instagram'da yayınlanan içeriği kaydeder; yalnızca kilidi alınmış, onaylı içerik için.
create or replace function public.mark_post_published(p_post uuid, p_media_id text, p_permalink text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  perform public.assert_can_publish();
  update public.posts
     set status = 'yayinlandi',
         instagram_media_id = p_media_id,
         instagram_permalink = nullif(p_permalink, ''),
         published_at = now(),
         publish_at = now(),
         publishing_started_at = null
   where id = p_post
     and status = 'planlandi'
     and publishing_started_at is not null
  returning id into v_id;
  return v_id is not null;
end;
$$;

revoke execute on function public.guard_post_instagram_fields() from public, anon, authenticated;
revoke execute on function public.assert_can_publish() from public, anon;
revoke execute on function public.begin_post_publishing(uuid) from public, anon;
revoke execute on function public.abort_post_publishing(uuid) from public, anon;
revoke execute on function public.mark_post_published(uuid, text, text) from public, anon;
grant execute on function public.assert_can_publish() to authenticated;
grant execute on function public.begin_post_publishing(uuid) to authenticated;
grant execute on function public.abort_post_publishing(uuid) to authenticated;
grant execute on function public.mark_post_published(uuid, text, text) to authenticated;

-- Geçici paylaşım görselleri: club-images/paylasim/<içerik-id>/...
drop policy if exists "Paylaşım görseli yükleme" on storage.objects;
create policy "Paylaşım görseli yükleme"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'club-images'
    and (storage.foldername(name))[1] = 'paylasim'
    and (select public.current_user_role()) in ('ana_admin', 'admin', 'editor')
  );

drop policy if exists "Paylaşım görseli silme" on storage.objects;
create policy "Paylaşım görseli silme"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'club-images'
    and (storage.foldername(name))[1] = 'paylasim'
    and (select public.current_user_role()) in ('ana_admin', 'admin', 'editor')
  );

notify pgrst, 'reload schema';
