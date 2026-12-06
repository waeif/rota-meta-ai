-- Kulüp ayarları: yapay zekâ üslubu, haber değerlendirme ölçütü, öneri eşiği ve varsayılan hashtag'ler.
-- Tek satırlık tablodur (id = 1). Aktif üyeler okur; yalnızca Ana Admin ve Admin günceller.
-- Satır eklenemez veya silinemez; güncelleyen kişi ve zaman veritabanında otomatik yazılır.

create table public.club_settings (
  id smallint primary key default 1 check (id = 1),
  ai_voice text not null default '' check (char_length(ai_voice) <= 2000),
  ai_evaluation_guide text not null default '' check (char_length(ai_evaluation_guide) <= 1500),
  recommended_score smallint not null default 7 check (recommended_score between 1 and 10),
  auto_evaluate boolean not null default true,
  default_hashtags text[] not null default '{"#rotametakariyer"}' check (cardinality(default_hashtags) <= 30),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null
);

insert into public.club_settings (id) values (1);

create function public.touch_club_settings()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.id := 1;
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end;
$$;

create trigger club_settings_touch
  before update on public.club_settings
  for each row execute function public.touch_club_settings();

alter table public.club_settings enable row level security;

revoke all on public.club_settings from anon, authenticated;
grant select on public.club_settings to authenticated;
grant update (ai_voice, ai_evaluation_guide, recommended_score, auto_evaluate, default_hashtags)
  on public.club_settings to authenticated;

create policy "Aktif üyeler kulüp ayarlarını görebilir"
  on public.club_settings for select
  to authenticated
  using ((select public.current_user_role()) is not null);

create policy "Ana Admin ve Admin kulüp ayarlarını değiştirebilir"
  on public.club_settings for update
  to authenticated
  using ((select public.current_user_role()) in ('ana_admin', 'admin'))
  with check ((select public.current_user_role()) in ('ana_admin', 'admin'));
