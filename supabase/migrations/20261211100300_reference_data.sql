-- =====================================================================
-- Inkmate — données de référence (badges, défis, premier concours)
-- Ces données sont nécessaires en production, contrairement à seed.sql.
-- =====================================================================

insert into public.badges (id, emoji, name_fr, name_en, desc_fr, desc_en, sort) values
  ('first_like', '❤️', 'Premier like',  'First like',  'Aimer une publication',          'Like a post',              1),
  ('first_post', '📸', 'Première encre', 'First ink',   'Publier un tatouage',            'Post a tattoo',            2),
  ('voter',      '⭐', 'Juré·e',         'Juror',       'Voter 10 fois au concours',      'Vote 10 times in contests', 3),
  ('social',     '👋', 'Brise-glace',    'Icebreaker',  'Aborder quelqu''un',             'Approach someone',         4),
  ('commenter',  '💬', 'Bavard·e',       'Chatterbox',  'Écrire 5 commentaires',          'Write 5 comments',         5),
  ('streak3',    '🔥', 'En feu',         'On fire',     'Revenir 3 jours d''affilée',     'Come back 3 days in a row', 6),
  ('lvl3',       '🏅', 'Encré·e',        'Inked',       'Atteindre le niveau 3',          'Reach level 3',            7),
  ('champion',   '🏆', 'Champion·ne',    'Champion',    'Gagner un concours',             'Win a contest',            8);

insert into public.quests (id, kind, goal, xp, emoji, label_fr, label_en, sort) values
  ('like3',    'like',    3, 10, '❤️', 'Aimer 3 tatouages',          'Like 3 tattoos',               1),
  ('vote5',    'vote',    5, 15, '⭐', 'Voter 5 fois au concours',   'Vote 5 times in the contest',  2),
  ('comment1', 'comment', 1, 10, '💬', 'Laisser un commentaire',     'Leave a comment',              3),
  ('wave1',    'wave',    1, 20, '👋', 'Aborder une personne',       'Approach someone',             4),
  ('post1',    'post',    1, 25, '📸', 'Publier un tatouage',        'Post a tattoo',                5);

-- Premier concours : de maintenant jusqu'au dimanche suivant 20 h (Paris)
select public.close_finished_contests();
