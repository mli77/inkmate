-- =====================================================================
-- Inkmate — fonctions appelées par l'app (supabase.rpc(...))
-- =====================================================================

-- Fuseau horaire sûr (repli sur Europe/Paris si inconnu)
create function public.safe_tz(p_tz text)
returns text
language sql
stable
as $$
  select case
    when exists (select 1 from pg_timezone_names where name = p_tz) then p_tz
    else 'Europe/Paris'
  end;
$$;

-- ---------------------------------------------------------------------
-- Récompense quotidienne + série de jours
-- ---------------------------------------------------------------------
create function public.claim_daily(p_tz text default 'Europe/Paris')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid    uuid := auth.uid();
  v_today  date := (now() at time zone public.safe_tz(p_tz))::date;
  v_last   date;
  v_streak int;
  v_amount int;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  select last_daily, streak into v_last, v_streak
  from public.profiles where id = v_uid for update;

  if v_last = v_today then
    return jsonb_build_object('already', true, 'streak', v_streak, 'awarded', 0);
  end if;

  v_streak := case when v_last = v_today - 1 then v_streak + 1 else 1 end;
  update public.profiles set streak = v_streak, last_daily = v_today where id = v_uid;

  v_amount := 10 + 5 * least(v_streak, 7);
  perform public.award_xp(v_uid, 'daily', v_amount, v_today::text);

  return jsonb_build_object('already', false, 'streak', v_streak, 'awarded', v_amount);
end;
$$;

-- ---------------------------------------------------------------------
-- Défis du jour
-- ---------------------------------------------------------------------
create function public.get_my_quests(p_tz text default 'Europe/Paris')
returns table (
  id text, emoji text, label_fr text, label_en text,
  goal int, xp int, progress int, claimed boolean
)
language sql
stable
security definer
set search_path = public
as $$
  with today as (
    select (now() at time zone public.safe_tz(p_tz))::date as d
  )
  select
    q.id, q.emoji, q.label_fr, q.label_en, q.goal, q.xp,
    least(q.goal, (
      select count(*)::int from public.xp_events e, today
      where e.user_id = auth.uid()
        and e.kind = q.kind
        and (e.created_at at time zone public.safe_tz(p_tz))::date = today.d
    )) as progress,
    exists (
      select 1 from public.quest_claims c, today
      where c.user_id = auth.uid() and c.quest_id = q.id and c.day = today.d
    ) as claimed
  from public.quests q
  order by q.sort;
$$;

create function public.claim_quest(p_quest text, p_tz text default 'Europe/Paris')
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid   uuid := auth.uid();
  v_today date := (now() at time zone public.safe_tz(p_tz))::date;
  v_q     public.quests;
  v_prog  int;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  select * into v_q from public.quests where id = p_quest;
  if not found then
    raise exception 'unknown_quest';
  end if;

  select count(*) into v_prog from public.xp_events
  where user_id = v_uid and kind = v_q.kind
    and (created_at at time zone public.safe_tz(p_tz))::date = v_today;

  if v_prog < v_q.goal then
    raise exception 'quest_not_completed';
  end if;

  insert into public.quest_claims (user_id, quest_id, day)
  values (v_uid, p_quest, v_today)
  on conflict do nothing;
  if not found then
    return 0;
  end if;

  return public.award_xp(v_uid, 'quest', v_q.xp, p_quest || ':' || v_today::text);
end;
$$;

-- ---------------------------------------------------------------------
-- Concours : duels
-- ---------------------------------------------------------------------
-- Tire au hasard une paire de tatouages du concours que l'utilisateur
-- n'a pas encore départagée (et dont il n'est pas l'auteur).
create function public.next_duel(p_contest uuid)
returns table (post_a uuid, post_b uuid)
language sql
volatile
security definer
set search_path = public
as $$
  select a.id, b.id
  from public.posts a
  join public.posts b on a.id < b.id
  where a.contest_id = p_contest
    and b.contest_id = p_contest
    and a.user_id <> auth.uid()
    and b.user_id <> auth.uid()
    and not public.is_blocked(auth.uid(), a.user_id)
    and not public.is_blocked(auth.uid(), b.user_id)
    and not exists (
      select 1 from public.duel_votes v
      where v.voter_id = auth.uid()
        and least(v.winner_post_id, v.loser_post_id) = a.id
        and greatest(v.winner_post_id, v.loser_post_id) = b.id
    )
  order by random()
  limit 1;
$$;

create function public.cast_duel_vote(p_winner uuid, p_loser uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid     uuid := auth.uid();
  v_contest uuid;
  v_id      bigint;
  v_awarded int;
  w int; l int;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  select c.id into v_contest
  from public.posts pw
  join public.posts pl on pl.id = p_loser
  join public.contests c on c.id = pw.contest_id
  where pw.id = p_winner
    and pl.contest_id = pw.contest_id
    and pw.user_id <> v_uid and pl.user_id <> v_uid
    and not c.closed and now() >= c.starts_at and now() < c.ends_at;

  if v_contest is null then
    raise exception 'invalid_duel';
  end if;

  insert into public.duel_votes (contest_id, voter_id, winner_post_id, loser_post_id)
  values (v_contest, v_uid, p_winner, p_loser)
  on conflict do nothing
  returning id into v_id;

  if v_id is null then
    raise exception 'already_voted';
  end if;

  v_awarded := public.award_xp(v_uid, 'vote', 3, v_id::text);

  select count(*) filter (where winner_post_id = p_winner),
         count(*) filter (where winner_post_id = p_loser)
  into w, l
  from public.duel_votes where contest_id = v_contest;

  return jsonb_build_object(
    'awarded', v_awarded,
    'winner_pct', round(100.0 * w / greatest(w + l, 1))
  );
end;
$$;

-- Classement d'un concours (nombre de duels gagnés)
create function public.contest_leaderboard(p_contest uuid, p_limit int default 10)
returns table (
  post_id uuid, image_path text, user_id uuid, username text,
  avatar_url text, tags text[], wins int, rank int
)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.image_path, p.user_id, pr.username, pr.avatar_url, p.tags,
         coalesce(v.wins, 0)::int,
         (rank() over (order by coalesce(v.wins, 0) desc, p.created_at))::int
  from public.posts p
  join public.profiles pr on pr.id = p.user_id
  left join (
    select winner_post_id, count(*) as wins
    from public.duel_votes where contest_id = p_contest
    group by winner_post_id
  ) v on v.winner_post_id = p.id
  where p.contest_id = p_contest
    and not public.is_blocked(auth.uid(), p.user_id)
  order by 7 desc, p.created_at
  limit least(p_limit, 50);
$$;

-- Classement des membres par XP (top + ma position)
create function public.members_leaderboard(p_limit int default 10)
returns table (user_id uuid, username text, avatar_url text, xp int, level int, rank int, is_me boolean)
language sql
stable
security definer
set search_path = public
as $$
  with ranked as (
    select id, username, avatar_url, xp, public.level_for_xp(xp) as level,
           (rank() over (order by xp desc, created_at))::int as rank
    from public.profiles
  )
  select id, username, avatar_url, xp, level, rank, id = auth.uid()
  from ranked
  where rank <= least(p_limit, 50) or id = auth.uid()
  order by rank;
$$;

-- Clôture des concours terminés + ouverture du suivant.
-- Appelée par l'Edge Function « close-contest » (service_role), via un cron.
create function public.close_finished_contests()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  c        record;
  r        record;
  v_closed int := 0;
  v_themes text[][] := array[
    ['Encre d''hiver', 'Winter Ink'],
    ['Floral & botanique', 'Floral & Botanical'],
    ['Old school', 'Old School'],
    ['Lignes fines', 'Fine Line'],
    ['Animaux', 'Animals'],
    ['Géométrique', 'Geometric']
  ];
  v_i      int;
  v_next   timestamptz;
begin
  for c in
    select * from public.contests where not closed and ends_at <= now() for update
  loop
    for r in
      select * from public.contest_leaderboard(c.id, 3) where wins > 0
    loop
      if r.rank = 1 then
        update public.contests set winner_post_id = r.post_id where id = c.id;
        insert into public.user_badges (user_id, badge_id) values (r.user_id, 'champion')
        on conflict do nothing;
      end if;
      perform public.award_xp(
        r.user_id, 'contest_rank',
        case r.rank when 1 then 1000 when 2 then 500 else 250 end,
        c.id::text
      );
    end loop;
    update public.contests set closed = true where id = c.id;
    v_closed := v_closed + 1;
  end loop;

  -- Ouvre le concours suivant s'il n'y en a aucun en cours ou à venir
  if not exists (select 1 from public.contests where not closed and ends_at > now()) then
    select count(*) into v_i from public.contests;
    v_i := (v_i % array_length(v_themes, 1)) + 1;
    -- Fin : dimanche suivant à 20 h (heure de Paris)
    v_next := (date_trunc('week', now() at time zone 'Europe/Paris') + interval '6 days 20 hours')
              at time zone 'Europe/Paris';
    if v_next <= now() + interval '1 day' then
      v_next := v_next + interval '7 days';
    end if;
    insert into public.contests (theme_fr, theme_en, starts_at, ends_at)
    values (v_themes[v_i][1], v_themes[v_i][2], now(), v_next);
  end if;

  return jsonb_build_object('closed', v_closed);
end;
$$;

-- ---------------------------------------------------------------------
-- Rencontres de proximité
-- ---------------------------------------------------------------------
-- Enregistre la position, arrondie à ~100 m. Exige le mode rencontre actif.
create function public.update_my_location(p_lat double precision, p_lng double precision)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  if not (select meet_mode from public.profiles where id = v_uid) then
    raise exception 'meet_mode_off';
  end if;
  if p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'invalid_coordinates';
  end if;

  insert into public.user_locations (user_id, geog, updated_at)
  values (
    v_uid,
    st_setsrid(st_makepoint(round(p_lng::numeric, 3)::float8, round(p_lat::numeric, 3)::float8), 4326)::geography,
    now()
  )
  on conflict (user_id) do update set geog = excluded.geog, updated_at = excluded.updated_at;
end;
$$;

-- Personnes proches, en mode rencontre, actives ces 2 dernières heures.
-- La distance est arrondie à 50 m et la position exacte n'est jamais renvoyée.
create function public.nearby_users(p_radius_m integer default 2000)
returns table (
  user_id uuid, username text, display_name text, avatar_url text,
  bio text, city text, styles text[], is_artist boolean, xp int, distance_m int
)
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  v_uid uuid := auth.uid();
  v_me  geography;
begin
  select l.geog into v_me from public.user_locations l
  where l.user_id = v_uid and l.updated_at > now() - interval '2 hours';
  if v_me is null then
    return;
  end if;

  return query
  select pr.id, pr.username, pr.display_name, pr.avatar_url, pr.bio, pr.city,
         pr.styles, pr.is_artist, pr.xp,
         greatest(50, (round(st_distance(ul.geog, v_me) / 50) * 50))::int
  from public.user_locations ul
  join public.profiles pr on pr.id = ul.user_id
  where ul.user_id <> v_uid
    and pr.meet_mode
    and ul.updated_at > now() - interval '2 hours'
    and st_dwithin(ul.geog, v_me, least(p_radius_m, 10000))
    and not public.is_blocked(v_uid, pr.id)
  order by st_distance(ul.geog, v_me)
  limit 50;
end;
$$;

-- ---------------------------------------------------------------------
-- Messagerie
-- ---------------------------------------------------------------------
-- Ouvre (ou retrouve) la conversation avec quelqu'un.
-- Premier contact avec une personne = « Aborder » : +10 XP (une fois par personne).
create function public.start_conversation(p_other uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_a   uuid;
  v_b   uuid;
  v_id  uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  if p_other = v_uid then
    raise exception 'cannot_message_self';
  end if;
  if not exists (select 1 from public.profiles where id = p_other) then
    raise exception 'unknown_user';
  end if;
  if public.is_blocked(v_uid, p_other) then
    raise exception 'blocked';
  end if;

  v_a := least(v_uid, p_other);
  v_b := greatest(v_uid, p_other);

  select id into v_id from public.conversations where user_a = v_a and user_b = v_b;
  if v_id is null then
    insert into public.conversations (user_a, user_b) values (v_a, v_b)
    on conflict (user_a, user_b) do nothing
    returning id into v_id;
    if v_id is null then
      select id into v_id from public.conversations where user_a = v_a and user_b = v_b;
    else
      perform public.award_xp(v_uid, 'wave', 10, p_other::text);
    end if;
  end if;
  return v_id;
end;
$$;

-- Liste de mes conversations avec le dernier message
create function public.my_conversations()
returns table (
  conversation_id uuid, other_id uuid, other_username text, other_avatar_url text,
  last_body text, last_sender uuid, last_message_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select c.id, o.id, o.username, o.avatar_url, m.body, m.sender_id, c.last_message_at
  from public.conversations c
  join public.profiles o
    on o.id = case when c.user_a = auth.uid() then c.user_b else c.user_a end
  left join lateral (
    select body, sender_id from public.messages
    where conversation_id = c.id order by created_at desc limit 1
  ) m on true
  where auth.uid() in (c.user_a, c.user_b)
    and not public.is_blocked(auth.uid(), o.id)
  order by c.last_message_at desc;
$$;
