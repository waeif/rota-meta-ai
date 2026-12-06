-- Denetim kaydı: kim, ne zaman, neyi yaptı.
-- Kayıtları yalnızca aşağıdaki tetikleyiciler yazar; kullanıcılar ekleyemez, değiştiremez, silemez.
-- Yalnızca Ana Admin ve Admin okuyabilir. Arka plan işleri (haber çekme, AI puanlama) kaydedilmez;
-- oturumsuz yapılan bir değişiklik kaydedilirse yapan kişi "Sistem" olarak görünür.
-- Supabase panelinde SQL Editor'da bir kez çalıştırılır.

create table public.audit_log (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  actor_id uuid references public.profiles (id) on delete set null,
  actor_name text not null default 'Sistem' check (char_length(actor_name) <= 120),
  action text not null check (action in (
    'post.created', 'post.submitted', 'post.resubmitted', 'post.approved', 'post.rejected',
    'post.edited', 'post.published', 'post.deleted',
    'news.dismissed', 'news.restored',
    'source.created', 'source.updated', 'source.enabled', 'source.disabled', 'source.deleted',
    'settings.updated',
    'user.role_changed', 'user.activated', 'user.deactivated'
  )),
  entity_type text not null check (entity_type in ('post', 'news', 'source', 'settings', 'user')),
  entity_id text,
  summary text not null check (char_length(summary) <= 300),
  details jsonb not null default '{}' check (jsonb_typeof(details) = 'object')
);

create index audit_log_created_at_idx on public.audit_log (created_at desc);
create index audit_log_action_idx on public.audit_log (action, created_at desc);
create index audit_log_actor_idx on public.audit_log (actor_id, created_at desc);

alter table public.audit_log enable row level security;

revoke all on public.audit_log from anon, authenticated;
grant select on public.audit_log to authenticated;

create policy "Yalnızca Ana Admin ve Admin denetim kaydını görebilir"
  on public.audit_log for select
  to authenticated
  using ((select public.current_user_role()) in ('ana_admin', 'admin'));

-- Ortak yazma fonksiyonu. Yapan kişi her zaman oturumdan (auth.uid()) alınır.
create function public.write_audit(
  p_action text,
  p_entity_type text,
  p_entity_id text,
  p_summary text,
  p_details jsonb default '{}'
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_name text;
begin
  if v_actor is not null then
    select coalesce(nullif(full_name, ''), email) into v_name from public.profiles where id = v_actor;
  end if;

  insert into public.audit_log (actor_id, actor_name, action, entity_type, entity_id, summary, details)
  values (
    v_actor,
    left(coalesce(v_name, 'Sistem'), 120),
    p_action,
    p_entity_type,
    p_entity_id,
    left(p_summary, 300),
    coalesce(p_details, '{}')
  );
end;
$$;

revoke execute on function public.write_audit(text, text, text, text, jsonb) from public, anon, authenticated;

-- İçerikler
create function public.audit_posts()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_title text;
  v_action text;
  v_summary text;
  v_details jsonb := '{}';
  v_changed text[] := '{}';
begin
  if tg_op = 'DELETE' then
    v_title := left(old.title, 80);
    perform public.write_audit('post.deleted', 'post', old.id::text,
      '“' || v_title || '” içeriği silindi', jsonb_build_object('status', old.status));
    return old;
  end if;

  v_title := left(new.title, 80);

  if tg_op = 'INSERT' then
    if new.status = 'onay-bekliyor' then
      v_action := 'post.submitted';
      v_summary := '“' || v_title || '” içeriği oluşturulup onaya gönderildi';
    else
      v_action := 'post.created';
      v_summary := '“' || v_title || '” taslağı oluşturuldu';
    end if;
    perform public.write_audit(v_action, 'post', new.id::text, v_summary,
      jsonb_build_object('status', new.status, 'source', new.source));
    return new;
  end if;

  -- UPDATE
  if new.status is distinct from old.status then
    v_details := jsonb_build_object('from', old.status, 'to', new.status);
    case new.status
      when 'planlandi' then
        v_action := 'post.approved';
        v_summary := '“' || v_title || '” içeriği onaylandı';
        v_details := v_details || jsonb_build_object('publish_at', new.publish_at);
      when 'reddedildi' then
        v_action := 'post.rejected';
        v_summary := '“' || v_title || '” içeriği reddedildi';
        v_details := v_details || jsonb_build_object('note', new.review_note);
      when 'onay-bekliyor' then
        if old.status = 'taslak' then
          v_action := 'post.submitted';
          v_summary := '“' || v_title || '” içeriği onaya gönderildi';
        else
          v_action := 'post.resubmitted';
          v_summary := '“' || v_title || '” içeriği tekrar onaya alındı';
        end if;
      when 'yayinlandi' then
        v_action := 'post.published';
        v_summary := '“' || v_title || '” içeriği yayınlandı';
      else
        -- Taslağa dönüş gibi diğer geçişler düzenleme olarak kaydedilir.
        v_action := 'post.edited';
        v_summary := '“' || v_title || '” içeriğinin durumu değişti';
    end case;
    perform public.write_audit(v_action, 'post', new.id::text, v_summary, v_details);
    return new;
  end if;

  -- Taslak kayıtları gürültü olmasın diye kaydedilmez; onay sürecindeki düzenlemeler kaydedilir.
  if new.status = 'taslak' then
    return new;
  end if;

  if new.title is distinct from old.title then v_changed := array_append(v_changed, 'başlık'); end if;
  if new.caption is distinct from old.caption then v_changed := array_append(v_changed, 'açıklama'); end if;
  if new.hashtags is distinct from old.hashtags then v_changed := array_append(v_changed, 'hashtag'); end if;
  if new.cta is distinct from old.cta then v_changed := array_append(v_changed, 'çağrı'); end if;
  if new.slides is distinct from old.slides then v_changed := array_append(v_changed, 'tasarım'); end if;
  if new.publish_at is distinct from old.publish_at then v_changed := array_append(v_changed, 'yayın zamanı'); end if;

  if cardinality(v_changed) > 0 then
    v_details := jsonb_build_object('fields', to_jsonb(v_changed), 'status', new.status);
    if new.publish_at is distinct from old.publish_at then
      v_details := v_details || jsonb_build_object('publish_at_from', old.publish_at, 'publish_at_to', new.publish_at);
    end if;
    perform public.write_audit('post.edited', 'post', new.id::text,
      '“' || v_title || '” içeriği düzenlendi (' || array_to_string(v_changed, ', ') || ')', v_details);
  end if;
  return new;
end;
$$;

revoke execute on function public.audit_posts() from public, anon, authenticated;

create trigger posts_audit
  after insert or update or delete on public.posts
  for each row execute function public.audit_posts();

-- Haberler: yalnızca gizleme ve geri alma (AI puanlama ve çekme kaydedilmez).
create function public.audit_news_items()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.dismissed_at is not null and old.dismissed_at is null then
    perform public.write_audit('news.dismissed', 'news', new.id::text,
      '“' || left(new.title, 80) || '” haberi gizlendi', jsonb_build_object('source', new.source_name));
  elsif new.dismissed_at is null and old.dismissed_at is not null then
    perform public.write_audit('news.restored', 'news', new.id::text,
      '“' || left(new.title, 80) || '” haberi geri alındı', jsonb_build_object('source', new.source_name));
  end if;
  return new;
end;
$$;

revoke execute on function public.audit_news_items() from public, anon, authenticated;

create trigger news_items_audit
  after update of dismissed_at on public.news_items
  for each row execute function public.audit_news_items();

-- Haber kaynakları (son çekme zamanı ve hata alanları kaydedilmez).
create function public.audit_news_sources()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_changed text[] := '{}';
begin
  if tg_op = 'INSERT' then
    perform public.write_audit('source.created', 'source', new.id::text,
      '“' || new.name || '” kaynağı eklendi', jsonb_build_object('feed_url', new.feed_url, 'category', new.category));
    return new;
  elsif tg_op = 'DELETE' then
    perform public.write_audit('source.deleted', 'source', old.id::text,
      '“' || old.name || '” kaynağı silindi', jsonb_build_object('feed_url', old.feed_url));
    return old;
  end if;

  if new.is_active is distinct from old.is_active then
    perform public.write_audit(
      case when new.is_active then 'source.enabled' else 'source.disabled' end,
      'source', new.id::text,
      '“' || new.name || '” kaynağı ' || case when new.is_active then 'açıldı' else 'kapatıldı' end,
      '{}');
  end if;

  if new.name is distinct from old.name then v_changed := array_append(v_changed, 'ad'); end if;
  if new.site_url is distinct from old.site_url then v_changed := array_append(v_changed, 'site'); end if;
  if new.feed_url is distinct from old.feed_url then v_changed := array_append(v_changed, 'RSS adresi'); end if;
  if new.category is distinct from old.category then v_changed := array_append(v_changed, 'kategori'); end if;

  if cardinality(v_changed) > 0 then
    perform public.write_audit('source.updated', 'source', new.id::text,
      '“' || new.name || '” kaynağı düzenlendi (' || array_to_string(v_changed, ', ') || ')',
      jsonb_build_object('fields', to_jsonb(v_changed)));
  end if;
  return new;
end;
$$;

revoke execute on function public.audit_news_sources() from public, anon, authenticated;

create trigger news_sources_audit
  after insert or update or delete on public.news_sources
  for each row execute function public.audit_news_sources();

-- Kulüp ayarları: uzun metinlerin tamamı yazılmaz, yalnızca değiştiği ve yeni uzunluğu yazılır.
create function public.audit_club_settings()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_changed text[] := '{}';
  v_details jsonb := '{}';
begin
  if new.ai_voice is distinct from old.ai_voice then
    v_changed := array_append(v_changed, 'üslup talimatları');
    v_details := v_details || jsonb_build_object('ai_voice_length', char_length(new.ai_voice));
  end if;
  if new.ai_evaluation_guide is distinct from old.ai_evaluation_guide then
    v_changed := array_append(v_changed, 'değerlendirme ölçütü');
    v_details := v_details || jsonb_build_object('ai_evaluation_guide_length', char_length(new.ai_evaluation_guide));
  end if;
  if new.recommended_score is distinct from old.recommended_score then
    v_changed := array_append(v_changed, 'öneri eşiği');
    v_details := v_details || jsonb_build_object('recommended_score', jsonb_build_array(old.recommended_score, new.recommended_score));
  end if;
  if new.auto_evaluate is distinct from old.auto_evaluate then
    v_changed := array_append(v_changed, 'otomatik puanlama');
    v_details := v_details || jsonb_build_object('auto_evaluate', jsonb_build_array(old.auto_evaluate, new.auto_evaluate));
  end if;
  if new.default_hashtags is distinct from old.default_hashtags then
    v_changed := array_append(v_changed, 'varsayılan hashtag''ler');
    v_details := v_details || jsonb_build_object('default_hashtags', jsonb_build_array(to_jsonb(old.default_hashtags), to_jsonb(new.default_hashtags)));
  end if;

  if cardinality(v_changed) > 0 then
    perform public.write_audit('settings.updated', 'settings', '1',
      'Ayarlar değiştirildi (' || array_to_string(v_changed, ', ') || ')', v_details);
  end if;
  return new;
end;
$$;

revoke execute on function public.audit_club_settings() from public, anon, authenticated;

create trigger club_settings_audit
  after update on public.club_settings
  for each row execute function public.audit_club_settings();

-- Kullanıcılar: rol ve aktiflik değişiklikleri (ad değişiklikleri kaydedilmez).
create function public.audit_profiles()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := coalesce(nullif(new.full_name, ''), new.email);
begin
  if new.role is distinct from old.role then
    perform public.write_audit('user.role_changed', 'user', new.id::text,
      v_name || ' kullanıcısının rolü değişti',
      jsonb_build_object('from', old.role, 'to', new.role));
  end if;
  if new.is_active is distinct from old.is_active then
    perform public.write_audit(
      case when new.is_active then 'user.activated' else 'user.deactivated' end,
      'user', new.id::text,
      v_name || ' kullanıcısı ' || case when new.is_active then 'aktif edildi' else 'pasif edildi' end,
      '{}');
  end if;
  return new;
end;
$$;

revoke execute on function public.audit_profiles() from public, anon, authenticated;

create trigger profiles_audit
  after update of role, is_active on public.profiles
  for each row execute function public.audit_profiles();

notify pgrst, 'reload schema';
