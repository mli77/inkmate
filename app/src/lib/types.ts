// Types des données renvoyées par Supabase (écrits à la main pour le POC).
// Pour les générer automatiquement depuis la base :
//   npx supabase gen types typescript --local > src/lib/database.types.ts

export type Lang = 'fr' | 'en';

export interface Profile {
  id: string;
  username: string;
  display_name: string;
  bio: string;
  city: string;
  avatar_url: string | null;
  styles: string[];
  is_artist: boolean;
  lang: Lang;
  xp: number;
  streak: number;
  last_daily: string | null;
  meet_mode: boolean;
  created_at: string;
}

export interface FeedPost {
  id: string;
  user_id: string;
  image_path: string;
  caption: string;
  tags: string[];
  contest_id: string | null;
  created_at: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  is_artist: boolean;
  city: string;
  meet_mode: boolean;
  like_count: number;
  comment_count: number;
  liked_by_me: boolean;
}

export interface Contest {
  id: string;
  theme_fr: string;
  theme_en: string;
  starts_at: string;
  ends_at: string;
  closed: boolean;
}

export interface LeaderboardRow {
  post_id: string;
  image_path: string;
  user_id: string;
  username: string;
  avatar_url: string | null;
  tags: string[];
  wins: number;
  rank: number;
}

export interface MemberRow {
  user_id: string;
  username: string;
  avatar_url: string | null;
  xp: number;
  level: number;
  rank: number;
  is_me: boolean;
}

export interface NearbyUser {
  user_id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  bio: string;
  city: string;
  styles: string[];
  is_artist: boolean;
  xp: number;
  distance_m: number;
}

export interface Quest {
  id: string;
  emoji: string;
  label_fr: string;
  label_en: string;
  goal: number;
  xp: number;
  progress: number;
  claimed: boolean;
}

export interface Badge {
  id: string;
  emoji: string;
  name_fr: string;
  name_en: string;
  desc_fr: string;
  desc_en: string;
  sort: number;
}

export interface ConversationRow {
  conversation_id: string;
  other_id: string;
  other_username: string;
  other_avatar_url: string | null;
  last_body: string | null;
  last_sender: string | null;
  last_message_at: string;
}

export interface Message {
  id: number;
  conversation_id: string;
  sender_id: string;
  body: string;
  created_at: string;
}

export interface Comment {
  id: string;
  post_id: string;
  user_id: string;
  body: string;
  created_at: string;
  profiles: { username: string; avatar_url: string | null } | null;
}
