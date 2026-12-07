-- Uygulama içi bildirimler.
-- Bildirimleri yalnızca tetikleyiciler ve arka plan işi yazar; kullanıcılar ekleyemez veya silemez.
-- Her üye yalnızca kendi bildirimlerini görür ve yalnızca "okundu" bilgisini değiştirebilir.
-- 90 günden eski bildirimler, aynı kişiye yeni bildirim yazılırken temizlenir.
-- Supabase panelinde SQL Editor'da bir kez çalıştırılır.

create table public.notifications (
  id bigint generated always as identity primary key,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  kind text not null check (kind in (
    'post.pending', 'post.approved', 'post.rejected', 'post.published',
    'news.recommended', 'user.role_changed'
  )),
  title text not null check (char_length(title) between 1 and 200),
  body text not null default '' check (char_length(body) <= 500),
  link text check (link ~ '^/[^/\\]' and char_length(link) <= 300),
  actor_name text check (char_length(actor_name) <= 120),
  read_at timestamptz
);

create index notifications_recipient_idx on public.notifications (recipient_id, created_at desc);
create index notifications_unread_idx on public.notifications (recipient_id) where read_at is null;

alter table public.notifications enable row level security;

revoke all on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

create policy "Üyeler yalnızca kendi bildirimlerini görür"
  on public.notifications for select
  to authenticated
  using (recipient_id = (select auth.uid()) and (select public.current_user_role()) is not null);

create policy "Üyeler yalnızca kendi bildirimlerini okundu yapar"
  on public.notifications for update
  to authenticated
  using (recipient_id = (select auth.uid()))
  with check (recipient_id = (select auth.uid()));

-- Ortak yazma fonksiyonu: aktif alıcılara yazar, işlemi yapan kişiyi atlar.
create function public.push_notification(
  p_recipients uuid[],
  p_kind text,
  p_title text,
  p_body text default '',
  p_link text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_actor_name text;
begin
  if v_actor is not null then
    select coalesce(nullif(full_name, ''), email) into v_actor_name from public.profiles where id = v_actor;
  end if;

  insert into public.notifications (recipient_id, kind, title, body, link, actor_name)
  select p.id, p_kind, left(p_title, 200), left(coalesce(p_body, ''), 500), p_link, left(v_actor_name, 120)
  from public.profiles p
  where p.id = any (p_recipients)
    and p.is_active
    and p.id is distinct from v_actor;

  delete from public.notifications
  where recipient_id = any (p_recipients)
    and created_at < now() - interval '90 days';
end;
$$;

revoke execute on function public.push_notification(uuid[], text, text, text, text) from public, anon, authenticated;

-- Onay verebilen yöneticiler (Ana Admin ve Admin).
create function public.notification_reviewers()
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(id), '{}') from public.profiles where is_active and role in ('ana_admin', 'admin')
$$;

revoke execute on function public.notification_reviewers() from public, anon, authenticated;

-- İçerik durum değişiklikleri.
create function public.notify_posts()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_title text := left(new.title, 80);
  v_author uuid[] := case when new.author_id is null then '{}'::uuid[] else array[new.author_id] end;
begin
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then
    return new;
  end if;

  if new.status = 'onay-bekliyor' then
    perform public.push_notification(public.notification_reviewers(), 'post.pending',
      '“' || v_title || '” onay bekliyor', '', '/onay-merkezi');
  elsif tg_op = 'UPDATE' and new.status = 'planlandi' then
    perform public.push_notification(v_author, 'post.approved',
      '“' || v_title || '” onaylandı',
      case when new.publish_at is null then ''
        else 'Yayın: ' || to_char(new.publish_at at time zone 'Europe/Istanbul', 'DD.MM.YYYY HH24:MI') end,
      '/yayin-takvimi');
  elsif tg_op = 'UPDATE' and new.status = 'reddedildi' then
    perform public.push_notification(v_author, 'post.rejected',
      '“' || v_title || '” reddedildi', coalesce(new.review_note, ''), '/onay-merkezi');
  elsif tg_op = 'UPDATE' and new.status = 'yayinlandi' then
    perform public.push_notification(v_author, 'post.published',
      '“' || v_title || '” yayınlandı', '', '/yayin-takvimi');
  end if;
  return new;
end;
$$;

revoke execute on function public.notify_posts() from public, anon, authenticated;

create trigger posts_notify
  after insert or update on public.posts
  for each row execute function public.notify_posts();

-- Rol değişikliği: kişinin kendisine haber verilir.
create function public.notify_role_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.role is distinct from old.role and new.is_active then
    perform public.push_notification(array[new.id], 'user.role_changed',
      'Rolün değişti: ' || case new.role
        when 'ana_admin' then 'Ana Admin'
        when 'admin' then 'Admin'
        when 'editor' then 'Editör'
        else 'Görüntüleyici' end,
      'Yetkilerin bu role göre güncellendi.', '/profil');
  end if;
  return new;
end;
$$;

revoke execute on function public.notify_role_change() from public, anon, authenticated;

create trigger profiles_notify_role
  after update of role on public.profiles
  for each row execute function public.notify_role_change();

-- Arka plan haber puanlaması yeni öneri bulduğunda (yalnızca sunucunun servis anahtarı çağırır).
-- Okunmamış bir öneri bildirimi varsa yenisi açılmaz, sayısı artırılır.
create function public.notify_news_recommended(p_count integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reviewer uuid;
  v_existing bigint;
  v_total integer;
begin
  if p_count is null or p_count < 1 then
    return;
  end if;

  foreach v_reviewer in array public.notification_reviewers() loop
    select id, coalesce(nullif(substring(title from '^(\d+) '), ''), '0')::integer
      into v_existing, v_total
      from public.notifications
      where recipient_id = v_reviewer and kind = 'news.recommended' and read_at is null
      order by created_at desc
      limit 1;

    if v_existing is null then
      perform public.push_notification(array[v_reviewer], 'news.recommended',
        p_count || ' yeni önerilen haber', 'Yapay zekâ kulübe uygun haberler buldu.', '/haberler');
    else
      update public.notifications
        set title = (v_total + p_count) || ' yeni önerilen haber', created_at = now()
        where id = v_existing;
    end if;
    v_existing := null;
  end loop;
end;
$$;

revoke execute on function public.notify_news_recommended(integer) from public, anon, authenticated;
grant execute on function public.notify_news_recommended(integer) to service_role;

notify pgrst, 'reload schema';
