-- =====================================================================
-- Inkmate — Row Level Security, droits, Storage, Realtime
-- Les politiques visent le rôle « authenticated » : un visiteur non
-- connecté (anon) ne voit rien.
-- =====================================================================

alter table public.profiles       enable row level security;
alter table public.blocks         enable row level security;
alter table public.contests       enable row level security;
alter table public.posts          enable row level security;
alter table public.likes          enable row level security;
alter table public.comments       enable row level security;
alter table public.follows        enable row level security;
alter table public.reports        enable row level security;
alter table public.duel_votes     enable row level security;
alter table public.user_locations enable row level security;  -- aucune politique : accès via RPC uniquement
alter table public.conversations  enable row level security;
alter table public.messages       enable row level security;
alter table public.xp_events      enable row level security;
alter table public.badges         enable row level security;
alter table public.user_badges    enable row level security;
alter table public.quests         enable row level security;
alter table public.quest_claims   enable row level security;

-- ---------- Droits de base (explicites, au cas où l'exposition auto est désactivée)
grant usage on schema public to anon, authenticated, service_role;
grant select on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

-- ---------- PROFILS : lecture pour tous les membres, modification de son propre profil
-- (sauf xp, streak, is_artist… réservés aux fonctions serveur)
create policy "profiles: lecture" on public.profiles
  for select to authenticated using (true);
create policy "profiles: modifier le sien" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

revoke update on public.profiles from anon, authenticated;
grant update (username, display_name, bio, city, avatar_url, styles, lang, meet_mode)
  on public.profiles to authenticated;

-- ---------- BLOCAGES
create policy "blocks: voir les miens" on public.blocks
  for select to authenticated using (blocker_id = auth.uid());
create policy "blocks: bloquer" on public.blocks
  for insert to authenticated with check (blocker_id = auth.uid());
create policy "blocks: débloquer" on public.blocks
  for delete to authenticated using (blocker_id = auth.uid());
grant insert, delete on public.blocks to authenticated;

-- ---------- CONCOURS
create policy "contests: lecture" on public.contests
  for select to authenticated using (true);

-- ---------- PUBLICATIONS
create policy "posts: lecture" on public.posts
  for select to authenticated using (not public.is_blocked(auth.uid(), user_id));
create policy "posts: publier" on public.posts
  for insert to authenticated with check (
    user_id = auth.uid()
    and (
      contest_id is null
      or exists (
        select 1 from public.contests c
        where c.id = contest_id and not c.closed and now() >= c.starts_at and now() < c.ends_at
      )
    )
  );
create policy "posts: modifier les miens" on public.posts
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "posts: supprimer les miens" on public.posts
  for delete to authenticated using (user_id = auth.uid());
grant insert, delete on public.posts to authenticated;
revoke update on public.posts from authenticated;
grant update (caption, tags) on public.posts to authenticated;

-- ---------- LIKES
create policy "likes: lecture" on public.likes
  for select to authenticated using (true);
create policy "likes: liker" on public.likes
  for insert to authenticated with check (user_id = auth.uid());
create policy "likes: déliker" on public.likes
  for delete to authenticated using (user_id = auth.uid());
grant insert, delete on public.likes to authenticated;

-- ---------- COMMENTAIRES
create policy "comments: lecture" on public.comments
  for select to authenticated using (not public.is_blocked(auth.uid(), user_id));
create policy "comments: commenter" on public.comments
  for insert to authenticated with check (user_id = auth.uid());
create policy "comments: supprimer les miens" on public.comments
  for delete to authenticated using (user_id = auth.uid());
grant insert, delete on public.comments to authenticated;

-- ---------- ABONNEMENTS
create policy "follows: lecture" on public.follows
  for select to authenticated using (true);
create policy "follows: suivre" on public.follows
  for insert to authenticated with check (follower_id = auth.uid());
create policy "follows: ne plus suivre" on public.follows
  for delete to authenticated using (follower_id = auth.uid());
grant insert, delete on public.follows to authenticated;

-- ---------- SIGNALEMENTS : on peut signaler, pas relire
create policy "reports: signaler" on public.reports
  for insert to authenticated with check (reporter_id = auth.uid());
grant insert on public.reports to authenticated;
revoke select on public.reports from authenticated;

-- ---------- DUELS : chacun voit ses votes ; le vote passe par cast_duel_vote()
create policy "duel_votes: voir les miens" on public.duel_votes
  for select to authenticated using (voter_id = auth.uid());

-- ---------- POSITIONS : aucune lecture directe
revoke select on public.user_locations from authenticated;

-- ---------- MESSAGERIE
create policy "conversations: les miennes" on public.conversations
  for select to authenticated using (auth.uid() in (user_a, user_b));

create policy "messages: lire mes conversations" on public.messages
  for select to authenticated using (public.is_conversation_member(conversation_id));
create policy "messages: écrire dans mes conversations" on public.messages
  for insert to authenticated with check (
    sender_id = auth.uid()
    and public.is_conversation_member(conversation_id)
    and not exists (
      select 1 from public.conversations c
      where c.id = conversation_id
        and public.is_blocked(c.user_a, c.user_b)
    )
  );
grant insert on public.messages to authenticated;

-- ---------- GAMIFICATION
create policy "xp_events: les miens" on public.xp_events
  for select to authenticated using (user_id = auth.uid());
create policy "badges: lecture" on public.badges
  for select to authenticated using (true);
create policy "user_badges: lecture" on public.user_badges
  for select to authenticated using (true);
create policy "quests: lecture" on public.quests
  for select to authenticated using (true);
create policy "quest_claims: les miens" on public.quest_claims
  for select to authenticated using (user_id = auth.uid());

-- ---------- FONCTIONS : seules celles prévues pour l'app sont appelables
revoke execute on all functions in schema public from public, anon;
revoke execute on function public.award_xp(uuid, text, integer, text) from authenticated;
revoke execute on function public.check_badges(uuid) from authenticated;
revoke execute on function public.close_finished_contests() from authenticated;
revoke execute on function public.handle_new_user() from authenticated;
grant execute on function
  public.is_blocked(uuid, uuid),
  public.is_conversation_member(uuid),
  public.level_for_xp(integer),
  public.safe_tz(text),
  public.claim_daily(text),
  public.get_my_quests(text),
  public.claim_quest(text, text),
  public.next_duel(uuid),
  public.cast_duel_vote(uuid, uuid),
  public.contest_leaderboard(uuid, integer),
  public.members_leaderboard(integer),
  public.update_my_location(double precision, double precision),
  public.nearby_users(integer),
  public.start_conversation(uuid),
  public.my_conversations()
to authenticated;
grant execute on function public.close_finished_contests() to service_role;

-- ---------- STORAGE : bucket public « tattoos », chacun écrit dans son dossier <user_id>/
insert into storage.buckets (id, name, public)
values ('tattoos', 'tattoos', true)
on conflict (id) do nothing;

create policy "tattoos: envoyer dans mon dossier" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'tattoos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "tattoos: supprimer mes fichiers" on storage.objects
  for delete to authenticated
  using (bucket_id = 'tattoos' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- REALTIME : messages en direct (la RLS s'applique aussi au temps réel)
alter publication supabase_realtime add table public.messages;
