-- =====================================================================
-- Inkmate — schéma initial (POC)
-- Profils, publications, likes, commentaires, concours (duels),
-- rencontres de proximité, messagerie, blocages/signalements,
-- gamification (XP, niveaux, séries, défis, badges).
--
-- Principe de sécurité : toutes les tables ont la RLS activée.
-- Les actions qui donnent de l'XP ou touchent à la position passent
-- par des fonctions SECURITY DEFINER contrôlées, jamais par une
-- écriture directe du client.
-- =====================================================================

create extension if not exists postgis with schema extensions;

-- ---------------------------------------------------------------------
-- PROFILS
-- ---------------------------------------------------------------------
create table public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  username      text not null unique check (username ~ '^[a-z0-9._]{3,30}$'),
  display_name  text not null default '' check (char_length(display_name) <= 60),
  bio           text not null default '' check (char_length(bio) <= 300),
  city          text not null default '' check (char_length(city) <= 60),
  avatar_url    text,
  styles        text[] not null default '{}',
  is_artist     boolean not null default false,       -- validé par l'équipe, pas par l'utilisateur
  lang          text not null default 'fr' check (lang in ('fr', 'en')),
  xp            integer not null default 0,           -- modifié uniquement par award_xp()
  streak        integer not null default 0,
  last_daily    date,
  meet_mode     boolean not null default false,       -- visible sur le radar « Autour »
  created_at    timestamptz not null default now()
);

-- Création automatique du profil à l'inscription
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_username text := lower(coalesce(new.raw_user_meta_data ->> 'username', ''));
  v_lang     text := coalesce(new.raw_user_meta_data ->> 'lang', 'fr');
begin
  if v_username !~ '^[a-z0-9._]{3,30}$' or exists (select 1 from public.profiles where username = v_username) then
    v_username := 'user_' || substr(replace(new.id::text, '-', ''), 1, 8);
  end if;
  insert into public.profiles (id, username, display_name, lang)
  values (
    new.id,
    v_username,
    left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 60),
    case when v_lang in ('fr', 'en') then v_lang else 'fr' end
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- BLOCAGES & SIGNALEMENTS (indispensables pour les rencontres)
-- ---------------------------------------------------------------------
create table public.blocks (
  blocker_id  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  blocked_id  uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

-- Vrai si l'un des deux a bloqué l'autre (dans un sens ou dans l'autre)
create function public.is_blocked(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.blocks
    where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a)
  );
$$;

-- ---------------------------------------------------------------------
-- CONCOURS
-- ---------------------------------------------------------------------
create table public.contests (
  id              uuid primary key default gen_random_uuid(),
  theme_fr        text not null,
  theme_en        text not null,
  starts_at       timestamptz not null,
  ends_at         timestamptz not null,
  winner_post_id  uuid,
  closed          boolean not null default false,
  created_at      timestamptz not null default now(),
  check (ends_at > starts_at)
);

create view public.current_contest
with (security_invoker = on) as
  select * from public.contests
  where not closed and now() >= starts_at and now() < ends_at
  order by starts_at desc
  limit 1;

-- ---------------------------------------------------------------------
-- PUBLICATIONS, LIKES, COMMENTAIRES
-- ---------------------------------------------------------------------
create table public.posts (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  -- Chemin dans le bucket Storage « tattoos » (ex. <user_id>/<uuid>.jpg)
  -- ou motif de démo « demo:<motif>:<peau> » (rendu en SVG dans l'app).
  image_path  text not null check (char_length(image_path) <= 300),
  caption     text not null default '' check (char_length(caption) <= 2200),
  tags        text[] not null default '{}',
  contest_id  uuid references public.contests (id) on delete set null,
  created_at  timestamptz not null default now()
);
create index posts_created_at_idx on public.posts (created_at desc);
create index posts_contest_idx on public.posts (contest_id) where contest_id is not null;

alter table public.contests
  add constraint contests_winner_fk foreign key (winner_post_id) references public.posts (id) on delete set null;

create table public.likes (
  post_id     uuid not null references public.posts (id) on delete cascade,
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table public.comments (
  id          uuid primary key default gen_random_uuid(),
  post_id     uuid not null references public.posts (id) on delete cascade,
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body        text not null check (char_length(body) between 1 and 1000),
  created_at  timestamptz not null default now()
);
create index comments_post_idx on public.comments (post_id, created_at);

create table public.follows (
  follower_id  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  followed_id  uuid not null references public.profiles (id) on delete cascade,
  created_at   timestamptz not null default now(),
  primary key (follower_id, followed_id),
  check (follower_id <> followed_id)
);

create table public.reports (
  id              bigint generated always as identity primary key,
  reporter_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  target_user_id  uuid references public.profiles (id) on delete cascade,
  post_id         uuid references public.posts (id) on delete set null,
  reason          text not null check (char_length(reason) between 1 and 500),
  created_at      timestamptz not null default now(),
  check (target_user_id is not null or post_id is not null)
);

-- Fil enrichi : auteur, compteurs, « liké par moi ». Masque les comptes bloqués.
create view public.posts_feed
with (security_invoker = on) as
  select
    p.*,
    pr.username,
    pr.display_name,
    pr.avatar_url,
    pr.is_artist,
    pr.city,
    pr.meet_mode,
    (select count(*) from public.likes l where l.post_id = p.id)::int    as like_count,
    (select count(*) from public.comments c where c.post_id = p.id)::int as comment_count,
    exists (select 1 from public.likes l where l.post_id = p.id and l.user_id = auth.uid()) as liked_by_me
  from public.posts p
  join public.profiles pr on pr.id = p.user_id
  where not public.is_blocked(auth.uid(), p.user_id);

-- ---------------------------------------------------------------------
-- DUELS DU CONCOURS
-- ---------------------------------------------------------------------
create table public.duel_votes (
  id              bigint generated always as identity primary key,
  contest_id      uuid not null references public.contests (id) on delete cascade,
  voter_id        uuid not null references public.profiles (id) on delete cascade,
  winner_post_id  uuid not null references public.posts (id) on delete cascade,
  loser_post_id   uuid not null references public.posts (id) on delete cascade,
  created_at      timestamptz not null default now(),
  check (winner_post_id <> loser_post_id)
);
-- Un seul vote par paire et par votant
create unique index duel_votes_pair_uniq on public.duel_votes
  (voter_id, least(winner_post_id, loser_post_id), greatest(winner_post_id, loser_post_id));
create index duel_votes_winner_idx on public.duel_votes (contest_id, winner_post_id);

-- ---------------------------------------------------------------------
-- RENCONTRES : position approximative
-- ---------------------------------------------------------------------
create table public.user_locations (
  user_id     uuid primary key references public.profiles (id) on delete cascade,
  geog        extensions.geography(Point, 4326) not null,
  updated_at  timestamptz not null default now()
);
create index user_locations_geog_idx on public.user_locations using gist (geog);

-- ---------------------------------------------------------------------
-- MESSAGERIE (conversations à deux)
-- ---------------------------------------------------------------------
create table public.conversations (
  id               uuid primary key default gen_random_uuid(),
  user_a           uuid not null references public.profiles (id) on delete cascade,
  user_b           uuid not null references public.profiles (id) on delete cascade,
  created_at       timestamptz not null default now(),
  last_message_at  timestamptz not null default now(),
  check (user_a < user_b),
  unique (user_a, user_b)
);

create table public.messages (
  id               bigint generated always as identity primary key,
  conversation_id  uuid not null references public.conversations (id) on delete cascade,
  sender_id        uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body             text not null check (char_length(body) between 1 and 2000),
  created_at       timestamptz not null default now()
);
create index messages_conv_idx on public.messages (conversation_id, created_at);

create function public.is_conversation_member(p_conv uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.conversations
    where id = p_conv and auth.uid() in (user_a, user_b)
  );
$$;

create function public.touch_conversation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.conversations set last_message_at = new.created_at where id = new.conversation_id;
  return new;
end;
$$;

create trigger messages_touch_conversation
  after insert on public.messages
  for each row execute function public.touch_conversation();

-- ---------------------------------------------------------------------
-- GAMIFICATION
-- ---------------------------------------------------------------------
-- Journal de tous les gains d'XP. La contrainte d'unicité (user, kind, ref)
-- empêche de gagner deux fois l'XP pour la même action (ex. liker/déliker).
create table public.xp_events (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  kind        text not null,
  amount      integer not null,
  ref         text,
  created_at  timestamptz not null default now()
);
create unique index xp_events_once on public.xp_events (user_id, kind, ref) where ref is not null;
create index xp_events_user_time_idx on public.xp_events (user_id, created_at);

create table public.badges (
  id       text primary key,
  emoji    text not null,
  name_fr  text not null,
  name_en  text not null,
  desc_fr  text not null,
  desc_en  text not null,
  sort     integer not null default 0
);

create table public.user_badges (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  badge_id   text not null references public.badges (id) on delete cascade,
  earned_at  timestamptz not null default now(),
  primary key (user_id, badge_id)
);

create table public.quests (
  id        text primary key,
  kind      text not null,          -- type d'xp_event compté
  goal      integer not null check (goal > 0),
  xp        integer not null check (xp > 0),
  emoji     text not null,
  label_fr  text not null,
  label_en  text not null,
  sort      integer not null default 0
);

create table public.quest_claims (
  user_id     uuid not null references public.profiles (id) on delete cascade,
  quest_id    text not null references public.quests (id) on delete cascade,
  day         date not null,
  claimed_at  timestamptz not null default now(),
  primary key (user_id, quest_id, day)
);

-- Niveau : il faut 50·n·(n-1) XP pour atteindre le niveau n (100, 300, 600, 1000…)
create function public.level_for_xp(p_xp integer)
returns integer
language sql
immutable
as $$
  select greatest(1, floor((1 + sqrt(1 + 0.08 * greatest(p_xp, 0))) / 2)::int);
$$;

create function public.check_badges(p_user uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  c_like int; c_post int; c_vote int; c_wave int; c_comment int;
  v_streak int; v_xp int;
begin
  select
    count(*) filter (where kind = 'like'),
    count(*) filter (where kind = 'post'),
    count(*) filter (where kind = 'vote'),
    count(*) filter (where kind = 'wave'),
    count(*) filter (where kind = 'comment')
  into c_like, c_post, c_vote, c_wave, c_comment
  from public.xp_events where user_id = p_user;

  select streak, xp into v_streak, v_xp from public.profiles where id = p_user;

  insert into public.user_badges (user_id, badge_id)
  select p_user, b from (values
    ('first_like', c_like >= 1),
    ('first_post', c_post >= 1),
    ('voter',      c_vote >= 10),
    ('social',     c_wave >= 1),
    ('commenter',  c_comment >= 5),
    ('streak3',    v_streak >= 3),
    ('lvl3',       public.level_for_xp(v_xp) >= 3)
  ) as t(b, ok)
  where ok
  on conflict do nothing;
end;
$$;

-- Point d'entrée unique pour donner de l'XP. Renvoie l'XP réellement accordée.
create function public.award_xp(p_user uuid, p_kind text, p_amount integer, p_ref text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  n int;
begin
  insert into public.xp_events (user_id, kind, amount, ref)
  values (p_user, p_kind, p_amount, p_ref)
  on conflict do nothing;
  get diagnostics n = row_count;
  if n = 0 then
    return 0;
  end if;
  update public.profiles set xp = xp + p_amount where id = p_user;
  perform public.check_badges(p_user);
  return p_amount;
end;
$$;

-- XP automatique sur les actions sociales
create function public.xp_on_like()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_author uuid;
begin
  select user_id into v_author from public.posts where id = new.post_id;
  if v_author is distinct from new.user_id then
    perform public.award_xp(new.user_id, 'like', 2, new.post_id::text);
    perform public.award_xp(v_author, 'like_received', 1, new.post_id::text || ':' || new.user_id::text);
  end if;
  return new;
end;
$$;
create trigger likes_award_xp after insert on public.likes
  for each row execute function public.xp_on_like();

create function public.xp_on_comment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.award_xp(new.user_id, 'comment', 5, new.id::text);
  return new;
end;
$$;
create trigger comments_award_xp after insert on public.comments
  for each row execute function public.xp_on_comment();

create function public.xp_on_post()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.award_xp(new.user_id, 'post', 20, new.id::text);
  return new;
end;
$$;
create trigger posts_award_xp after insert on public.posts
  for each row execute function public.xp_on_post();

-- Quand le mode rencontre est désactivé, on efface la position
create function public.clear_location_on_meet_off()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.meet_mode and not new.meet_mode then
    delete from public.user_locations where user_id = new.id;
  end if;
  return new;
end;
$$;
create trigger profiles_meet_off after update of meet_mode on public.profiles
  for each row execute function public.clear_location_on_meet_off();
