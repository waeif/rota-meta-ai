-- Yeni kullanıcı her zaman Görüntüleyici olarak açılır.
-- Supabase Auth, app_metadata'yı kullanıcı kaydı oluşturulduktan sonra yazdığı için rol burada okunamaz;
-- davet edilen kullanıcının rolü davet işleminde sunucu tarafından ayrıca atanır.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    coalesce(new.email, ''),
    left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 100)
  );
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
