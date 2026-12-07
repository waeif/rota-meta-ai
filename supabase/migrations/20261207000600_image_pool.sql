-- Kulüp görsel havuzu: logo, kulüp fotoğrafları gibi tekrar kullanılan görseller.
-- Supabase Storage'da gizli (public olmayan) "club-images" kovası; dosyalar "havuz/" klasöründe.
-- Aktif üyeler görür; Ana Admin, Admin ve Editör yükler; yalnızca Ana Admin ve Admin siler.
-- Dosyalar en fazla 5 MB, yalnızca JPG veya PNG.
-- Supabase panelinde SQL Editor'da çalıştırılır; tekrar çalıştırmak güvenlidir.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('club-images', 'club-images', false, 5242880, array['image/jpeg', 'image/png'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Aktif üyeler kulüp görsellerini görebilir" on storage.objects;
create policy "Aktif üyeler kulüp görsellerini görebilir"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'club-images' and (select public.current_user_role()) is not null);

drop policy if exists "İçerik yetkisi olanlar kulüp görseli yükleyebilir" on storage.objects;
create policy "İçerik yetkisi olanlar kulüp görseli yükleyebilir"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'club-images'
    and (storage.foldername(name))[1] = 'havuz'
    and (select public.current_user_role()) in ('ana_admin', 'admin', 'editor')
  );

drop policy if exists "Ana Admin ve Admin kulüp görsellerini silebilir" on storage.objects;
create policy "Ana Admin ve Admin kulüp görsellerini silebilir"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'club-images' and (select public.current_user_role()) in ('ana_admin', 'admin'));
