-- Kullanıcı yönetimi: Ana Admin, üyelerin rolünü ve aktifliğini panelden değiştirir.
-- Servis anahtarı gerekmez: fonksiyonlar çağıranın Ana Admin olduğunu kendileri doğrular
-- ve denetim kaydına çağıranın adıyla düşer. Ana Admin hesabı hiçbir şekilde değiştirilemez.
-- Supabase panelinde SQL Editor'da bir kez çalıştırılır.

-- Yeni olay türü: panelden üye eklendi.
alter table public.audit_log drop constraint if exists audit_log_action_check;
alter table public.audit_log add constraint audit_log_action_check check (action in (
  'post.created', 'post.submitted', 'post.resubmitted', 'post.approved', 'post.rejected',
  'post.edited', 'post.published', 'post.deleted',
  'news.dismissed', 'news.restored',
  'source.created', 'source.updated', 'source.enabled', 'source.disabled', 'source.deleted',
  'settings.updated',
  'user.created', 'user.role_changed', 'user.activated', 'user.deactivated'
));

-- Ortak kontrol: çağıran aktif Ana Admin mi, hedef değiştirilebilir bir üye mi?
create function public.assert_member_manageable(p_user uuid)
returns public.profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_target public.profiles;
begin
  if (select public.current_user_role()) is distinct from 'ana_admin' then
    raise exception 'Bu işlemi yalnızca Ana Admin yapabilir.' using errcode = '42501';
  end if;
  if p_user = auth.uid() then
    raise exception 'Kendi hesabının rolünü veya durumunu değiştiremezsin.' using errcode = '42501';
  end if;

  select * into v_target from public.profiles where id = p_user for update;
  if not found then
    raise exception 'Kullanıcı bulunamadı.' using errcode = 'P0002';
  end if;
  if v_target.role = 'ana_admin' then
    raise exception 'Ana Admin hesabı panelden değiştirilemez.' using errcode = '42501';
  end if;
  return v_target;
end;
$$;

revoke execute on function public.assert_member_manageable(uuid) from public, anon, authenticated;

create function public.set_member_role(p_user uuid, p_role public.user_role)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_role = 'ana_admin' then
    raise exception 'Ana Admin rolü panelden atanamaz.' using errcode = '42501';
  end if;
  perform public.assert_member_manageable(p_user);
  update public.profiles set role = p_role where id = p_user and role is distinct from p_role;
end;
$$;

create function public.set_member_active(p_user uuid, p_active boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.assert_member_manageable(p_user);
  update public.profiles set is_active = p_active where id = p_user and is_active is distinct from p_active;
end;
$$;

-- Panelden yeni açılan hesabın rolünü verir ve "üye eklendi" kaydını yazar.
-- Yalnızca son 10 dakikada açılmış, hâlâ Görüntüleyici olan ve daha önce kaydı yazılmamış hesaplarda çalışır.
create function public.finalize_new_member(p_user uuid, p_role public.user_role)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_target public.profiles;
begin
  if p_role = 'ana_admin' then
    raise exception 'Ana Admin rolü panelden atanamaz.' using errcode = '42501';
  end if;
  v_target := public.assert_member_manageable(p_user);

  if v_target.created_at < now() - interval '10 minutes'
     or v_target.role <> 'goruntuleyici'
     or exists (select 1 from public.audit_log where action = 'user.created' and entity_id = p_user::text) then
    raise exception 'Bu hesap yeni açılmış bir hesap değil.' using errcode = '42501';
  end if;

  perform public.write_audit('user.created', 'user', p_user::text,
    coalesce(nullif(v_target.full_name, ''), v_target.email) || ' panele eklendi',
    jsonb_build_object('email', v_target.email, 'role', p_role));

  update public.profiles set role = p_role where id = p_user and role is distinct from p_role;
end;
$$;

revoke execute on function public.set_member_role(uuid, public.user_role) from public, anon;
revoke execute on function public.set_member_active(uuid, boolean) from public, anon;
revoke execute on function public.finalize_new_member(uuid, public.user_role) from public, anon;
grant execute on function public.set_member_role(uuid, public.user_role) to authenticated;
grant execute on function public.set_member_active(uuid, boolean) to authenticated;
grant execute on function public.finalize_new_member(uuid, public.user_role) to authenticated;

notify pgrst, 'reload schema';
