-- =====================================================================
-- Inkmate — données de démonstration (développement local uniquement)
-- Chargé automatiquement par `supabase db reset`.
-- Comptes de démo : <prénom>@demo.inkmate.app / mot de passe : demo1234
-- Les images « demo:<motif>:<peau> » sont dessinées en SVG par l'app.
-- =====================================================================

-- ---------- Utilisateurs (auth.users → le trigger crée les profils)
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select
  '00000000-0000-0000-0000-000000000000', u.id::uuid, 'authenticated', 'authenticated',
  u.email, extensions.crypt('demo1234', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  jsonb_build_object('username', u.username, 'display_name', u.display_name, 'lang', u.lang),
  now() - interval '30 days', now(), '', '', '', ''
from (values
  ('11111111-1111-1111-1111-111111111111', 'alex@demo.inkmate.app',  'alex.inked',      'Alex Dumont',   'fr'),
  ('22222222-2222-2222-2222-222222222222', 'lea@demo.inkmate.app',   'lea.fineline',    'Léa Marchand',  'fr'),
  ('33333333-3333-3333-3333-333333333333', 'malik@demo.inkmate.app', 'malik.blackwork', 'Malik Benali',  'fr'),
  ('44444444-4444-4444-4444-444444444444', 'chloe@demo.inkmate.app', 'chloe.irezumi',   'Chloé Rivière', 'fr'),
  ('55555555-5555-5555-5555-555555555555', 'sam@demo.inkmate.app',   'samtrad',         'Sam Carter',    'en'),
  ('66666666-6666-6666-6666-666666666666', 'ines@demo.inkmate.app',  'ines.dotwork',    'Inès Moreau',   'fr'),
  ('77777777-7777-7777-7777-777777777777', 'tom@demo.inkmate.app',   'tom.neotrad',     'Tom Girard',    'fr')
) as u(id, email, username, display_name, lang);

-- Identités e-mail (nécessaires à la connexion par mot de passe)
insert into auth.identities (id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id::text, u.id,
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
from auth.users u
where u.email like '%@demo.inkmate.app';

-- ---------- Profils
update public.profiles p set
  bio = v.bio, city = v.city, styles = v.styles, is_artist = v.artist, meet_mode = v.meet
from (values
  ('11111111-1111-1111-1111-111111111111'::uuid, 'Lune, étoiles et géométrie.',              'Paris 11e',      array['#linework','#geometric'], false, false),
  ('22222222-2222-2222-2222-222222222222'::uuid, 'Fleurs, lignes fines et café noir ☕',      'Paris 11e',      array['#fineline','#floral'],    false, true),
  ('33333333-3333-3333-3333-333333333333'::uuid, 'Tatoueur @ Atelier Noir. Flash du jeudi 🖤', 'Paris 10e',     array['#blackwork','#geometric'], true, true),
  ('44444444-4444-4444-4444-444444444444'::uuid, 'Dos complet en cours, 14 séances 😅',      'Paris 3e',       array['#japanese','#irezumi'],   false, true),
  ('55555555-5555-5555-5555-555555555555'::uuid, 'Old school only. 🇬🇧🇫🇷',                   'London → Paris', array['#oldschool'],             false, false),
  ('66666666-6666-6666-6666-666666666666'::uuid, 'Dotwork & mandalas, sur RDV ✨',           'Montreuil',      array['#dotwork','#mandala'],    true, true),
  ('77777777-7777-7777-7777-777777777777'::uuid, 'Couleurs vives ou rien 🎨',                'Vincennes',      array['#neotrad','#color'],      false, true)
) as v(id, bio, city, styles, artist, meet)
where p.id = v.id;

-- ---------- Publications (le concours en cours a été créé par la migration)
insert into public.posts (id, user_id, image_path, caption, tags, contest_id, created_at)
select v.id::uuid, v.uid::uuid, v.img, v.cap, v.tags,
       case when v.contest then (select id from public.current_contest) end,
       now() - (v.h || ' hours')::interval
from (values
  ('a0000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'demo:rose:0',    'Ma première rose, signée @malik.blackwork 🌹', array['#fineline','#floral'],         true,  2),
  ('a0000000-0000-0000-0000-000000000002', '44444444-4444-4444-4444-444444444444', 'demo:wave:1',    'Séance 9/14 : la vague est terminée 🌊',       array['#irezumi','#japanese'],        true,  5),
  ('a0000000-0000-0000-0000-000000000003', '33333333-3333-3333-3333-333333333333', 'demo:geo:2',     'Flash dispo jeudi à l''atelier.',              array['#blackwork','#flash'],         false, 9),
  ('a0000000-0000-0000-0000-000000000004', '66666666-6666-6666-6666-666666666666', 'demo:mandala:4', '6 heures de dotwork, patience récompensée ✨', array['#dotwork','#mandala'],         true,  14),
  ('a0000000-0000-0000-0000-000000000005', '77777777-7777-7777-7777-777777777777', 'demo:snake:0',   'Serpent néo-trad sur le mollet 🐍',            array['#neotrad','#color'],           true,  20),
  ('a0000000-0000-0000-0000-000000000006', '55555555-5555-5555-5555-555555555555', 'demo:swallow:1', 'Old school swallow, a timeless classic.',      array['#oldschool','#traditional'],   true,  26),
  ('a0000000-0000-0000-0000-000000000007', '33333333-3333-3333-3333-333333333333', 'demo:dagger:3',  'Dague + rubis, fraîchement cicatrisée.',       array['#neotrad'],                    true,  31),
  ('a0000000-0000-0000-0000-000000000008', '22222222-2222-2222-2222-222222222222', 'demo:heart:4',   'Pour ma grand-mère 🖤',                        array['#oldschool','#lettering'],     true,  40),
  ('a0000000-0000-0000-0000-000000000009', '11111111-1111-1111-1111-111111111111', 'demo:moon:2',    'Lune & étoiles, mon tout premier 🌙',          array['#linework'],                   false, 120)
) as v(id, uid, img, cap, tags, contest, h);

-- ---------- Likes, commentaires, abonnements
insert into public.likes (post_id, user_id)
select p.id, u.id
from public.posts p
cross join public.profiles u
where u.id <> p.user_id and random() < 0.6;

insert into public.comments (post_id, user_id, body) values
  ('a0000000-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444', 'Les feuilles sont parfaites 😍'),
  ('a0000000-0000-0000-0000-000000000001', '77777777-7777-7777-7777-777777777777', 'Ça a fait mal sur l''avant-bras ?'),
  ('a0000000-0000-0000-0000-000000000002', '33333333-3333-3333-3333-333333333333', 'Énorme travail 🔥'),
  ('a0000000-0000-0000-0000-000000000004', '22222222-2222-2222-2222-222222222222', 'Hypnotique');

insert into public.follows (follower_id, followed_id) values
  ('11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333333'),
  ('22222222-2222-2222-2222-222222222222', '33333333-3333-3333-3333-333333333333');

-- ---------- Votes de duel entre les autres membres (pour remplir le classement)
insert into public.duel_votes (contest_id, voter_id, winner_post_id, loser_post_id)
select p1.contest_id, u.id,
       case when r.x < 0.5 then p1.id else p2.id end,
       case when r.x < 0.5 then p2.id else p1.id end
from public.posts p1
join public.posts p2 on p1.id < p2.id and p1.contest_id = p2.contest_id
cross join public.profiles u
cross join lateral (select random() + 0 * extract(epoch from u.created_at) as x) r
where p1.contest_id is not null
  and u.id not in (p1.user_id, p2.user_id, '11111111-1111-1111-1111-111111111111')
on conflict do nothing;

-- ---------- Positions de démo autour de Paris 11e (membres en mode rencontre)
insert into public.user_locations (user_id, geog)
select v.id::uuid, extensions.st_setsrid(extensions.st_makepoint(v.lng, v.lat), 4326)::extensions.geography
from (values
  ('22222222-2222-2222-2222-222222222222', 48.865, 2.378),
  ('33333333-3333-3333-3333-333333333333', 48.868, 2.371),
  ('44444444-4444-4444-4444-444444444444', 48.862, 2.366),
  ('66666666-6666-6666-6666-666666666666', 48.859, 2.390),
  ('77777777-7777-7777-7777-777777777777', 48.852, 2.401)
) as v(id, lat, lng);

-- ---------- Une conversation existante
insert into public.conversations (id, user_a, user_b)
values ('c0000000-0000-0000-0000-000000000001',
        '11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333333');
insert into public.messages (conversation_id, sender_id, body) values
  ('c0000000-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333',
   'Salut ! Merci pour ton passage à l''atelier 🙏');

-- ---------- XP de départ réaliste pour le classement
update public.profiles set xp = xp + v.bonus
from (values
  ('22222222-2222-2222-2222-222222222222'::uuid, 2100),
  ('33333333-3333-3333-3333-333333333333'::uuid, 3800),
  ('44444444-4444-4444-4444-444444444444'::uuid, 1600),
  ('55555555-5555-5555-5555-555555555555'::uuid, 950),
  ('66666666-6666-6666-6666-666666666666'::uuid, 2700),
  ('77777777-7777-7777-7777-777777777777'::uuid, 1850)
) as v(id, bonus)
where profiles.id = v.id;
