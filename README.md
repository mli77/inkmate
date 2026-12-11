# Inkmate

Application mobile communautaire pour les passionné·e·s de tatouages : fil façon Instagram, concours du plus beau tatouage (duels), rencontres de proximité « dans la rue », messagerie et gamification (XP, niveaux, séries, défis, badges). Bilingue français / anglais.

> Statut : **POC** (preuve de concept). « Inkmate » est un nom de code provisoire.

## Contenu du repo

```
inkmate/
├── app/          Application React Native (Expo SDK 58, Expo Router, TypeScript)
├── supabase/     Backend : migrations SQL, données de démo, Edge Functions
└── maquette/     Maquette HTML d'origine (référence visuelle, ouvrir index.html)
```

## Architecture

| Besoin | Brique |
|---|---|
| Comptes, connexion | Supabase Auth (e-mail + mot de passe pour le POC) |
| Photos de tatouages | Supabase Storage, bucket public `tattoos` (chacun écrit dans `<user_id>/`) |
| Fil, likes, commentaires, abonnements | Tables Postgres + Row Level Security, vue `posts_feed` |
| Concours (duels) | `next_duel()`, `cast_duel_vote()`, `contest_leaderboard()` |
| Clôture hebdo du concours | Edge Function `close-contest` → `close_finished_contests()` |
| Radar de proximité | PostGIS : `update_my_location()` (position arrondie à ~100 m), `nearby_users()` (distance arrondie à 50 m) |
| Messagerie | Tables `conversations` / `messages` + Supabase Realtime |
| Gamification | Journal `xp_events` + `award_xp()`, `claim_daily()`, `get_my_quests()`, `claim_quest()`, badges |
| Sécurité | Blocages (`blocks`), signalements (`reports`) |

**Principes de sécurité**
- RLS activée sur toutes les tables ; un visiteur non connecté ne voit rien.
- L'XP, la série, le statut « tatoueur » ne sont **pas modifiables par le client** : seules des fonctions serveur (`SECURITY DEFINER`) les mettent à jour. Un même geste ne rapporte de l'XP qu'une fois (liker/déliker ne fait pas gagner d'XP en boucle).
- La position exacte n'est jamais lisible : pas d'accès direct à `user_locations`, seulement des distances arrondies via `nearby_users()`. Elle est effacée dès que le mode rencontre est désactivé, et ignorée après 2 h sans mise à jour.
- Les personnes bloquées disparaissent du fil, du radar, des duels et de la messagerie, dans les deux sens.

## Démarrer en local

### Prérequis
- Node.js 20+ et npm
- Docker Desktop (pour faire tourner Supabase en local)
- L'app **Expo Go** sur ton téléphone, ou un émulateur Android / simulateur iOS

### 1. Backend Supabase local
```bash
npx supabase start        # lance Postgres, Auth, Storage, Realtime… dans Docker
npx supabase db reset     # applique les migrations + supabase/seed.sql
```
La commande `start` affiche l'URL de l'API (`http://127.0.0.1:54321`), la clé **publishable**, et l'URL du Studio (interface d'admin, `http://127.0.0.1:54323`).

### 2. Application
```bash
cd app
cp .env.example .env      # puis colle l'URL et la clé publishable
npm install
npx expo start            # scanne le QR code avec Expo Go
```
Sur un téléphone physique, remplace `127.0.0.1` par l'adresse IP locale de ton ordinateur dans `app/.env`.

**Comptes de démo** (créés par `seed.sql`) : `alex@demo.inkmate.app`, `lea@…`, `malik@…`, `chloe@…`, `sam@…`, `ines@…`, `tom@…` — mot de passe `demo1234`. Les membres de démo en mode rencontre sont placés autour de Paris 11e.

> Expo Go suffit pour toutes les bibliothèques utilisées (localisation, photos, SVG, SQLite). Une *development build* (`npx eas-cli build --profile development`) ne sera nécessaire que si on ajoute un module natif hors Expo Go.

## Mettre en ligne (projet Supabase hébergé)

1. Crée un projet sur [supabase.com](https://supabase.com) en **région européenne**.
2. Relie le repo et pousse le schéma :
   ```bash
   npx supabase login
   npx supabase link --project-ref <ref-du-projet>
   npx supabase db push                     # applique supabase/migrations/
   npx supabase functions deploy close-contest
   npx supabase secrets set CRON_SECRET=<une-longue-valeur-aléatoire>
   ```
   `seed.sql` n'est **pas** appliqué en ligne (données de démo locales uniquement).
3. Dans `app/.env`, mets l'URL et la clé publishable du projet (Dashboard → Project Settings → API).

### Cron de clôture des concours
Le concours en cours se termine le dimanche à 20 h (heure de Paris). Programme un appel horaire à l'Edge Function, par exemple avec les extensions `pg_cron` + `pg_net` (Dashboard → Integrations → Cron) :
```sql
select cron.schedule('close-contest', '5 * * * *', $$
  select net.http_post(
    url := 'https://<ref-du-projet>.supabase.co/functions/v1/close-contest',
    headers := jsonb_build_object('Authorization', 'Bearer <CRON_SECRET>')
  );
$$);
```

## Commandes utiles

| Commande | Rôle |
|---|---|
| `npx supabase migration new <nom>` | Nouvelle migration SQL |
| `npx supabase db reset` | Recrée la base locale (migrations + seed) |
| `npx supabase gen types typescript --local > app/src/lib/database.types.ts` | Types TypeScript générés depuis le schéma |
| `cd app && npm run typecheck` | Vérification TypeScript |
| `cd app && npx eslint src` | Lint |
| `cd app && npx eas-cli build --profile preview` | Build de test à partager (Android/iOS) |

## Pistes pour la suite du POC
- Connexion Apple / Google et lien magique
- Édition du profil (bio, avatar, styles) et profils « tatoueur » vérifiés
- Notifications push (nouveau message, duel gagné, fin de concours)
- « Croisés récemment » (nécessite un historique de positions : à concevoir avec soin côté RGPD)
- Modération : file des signalements, filtrage des images
- Pagination du fil et mise en cache
