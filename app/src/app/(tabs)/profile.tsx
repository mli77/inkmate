// Mon profil : niveau, série, badges, mes tatouages, réglages
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { currentLang, pick } from '@/lib/i18n';
import { levelProgress } from '@/lib/level';
import { useToast } from '@/lib/toast';
import { colors } from '@/lib/theme';
import type { Badge } from '@/lib/types';
import { Avatar, Button, Card, ProgressBar, TattooImage, ui } from '@/components/ui';

export default function ProfileScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { session, profile, refreshProfile, setLang } = useAuth();
  const [posts, setPosts] = useState<{ id: string; image_path: string; contest_id: string | null }[]>([]);
  const [badges, setBadges] = useState<Badge[]>([]);
  const [earned, setEarned] = useState<Set<string>>(new Set());
  const [counts, setCounts] = useState({ followers: 0, votes: 0 });

  const load = useCallback(async () => {
    const uid = session?.user.id;
    if (!uid) return;
    const [p, b, ub, f, v] = await Promise.all([
      supabase.from('posts').select('id, image_path, contest_id').eq('user_id', uid).order('created_at', { ascending: false }),
      supabase.from('badges').select('*').order('sort'),
      supabase.from('user_badges').select('badge_id').eq('user_id', uid),
      supabase.from('follows').select('*', { count: 'exact', head: true }).eq('followed_id', uid),
      supabase.from('duel_votes').select('*', { count: 'exact', head: true }).eq('voter_id', uid),
    ]);
    setPosts(p.data ?? []);
    setBadges((b.data as Badge[]) ?? []);
    setEarned(new Set((ub.data ?? []).map((x) => x.badge_id as string)));
    setCounts({ followers: f.count ?? 0, votes: v.count ?? 0 });
    refreshProfile();
  }, [session?.user.id, refreshProfile]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  if (!profile) return <View style={ui.screen} />;
  const lp = levelProgress(profile.xp);
  const titles = t('levels', { returnObjects: true }) as string[];

  async function toggleMeet(on: boolean) {
    await supabase.from('profiles').update({ meet_mode: on }).eq('id', profile!.id);
    refreshProfile();
  }

  return (
    <ScrollView style={ui.screen}>
      <View style={styles.top}>
        <Avatar name={profile.username} url={profile.avatar_url} size={82} ring={profile.meet_mode ? 'green' : 'red'} />
        <View style={styles.stats}>
          {[[posts.length, t('profile.posts')], [counts.followers, t('profile.followers')], [counts.votes, t('profile.votes')]].map(([n, l]) => (
            <View key={String(l)} style={{ alignItems: 'center' }}>
              <Text style={styles.statNum}>{n}</Text>
              <Text style={ui.muted}>{l}</Text>
            </View>
          ))}
        </View>
      </View>
      <View style={{ paddingHorizontal: 14, marginBottom: 10 }}>
        <Text style={ui.h2}>{profile.display_name || profile.username} <Text style={ui.muted}>@{profile.username}</Text></Text>
        {!!profile.bio && <Text style={ui.text}>{profile.bio}</Text>}
        <Text style={ui.muted}>{[profile.city, profile.styles.join(' ')].filter(Boolean).join(' · ')}</Text>
      </View>

      <View style={ui.pad}>
        <Pressable onPress={() => router.push('/quests')}>
          <Card>
            <View style={[ui.row, { justifyContent: 'space-between' }]}>
              <Text style={ui.h2}>{t('common.level')} {lp.level} · {titles[Math.min(lp.level - 1, titles.length - 1)]}</Text>
              <Text style={ui.gold}>{profile.xp} XP</Text>
            </View>
            <ProgressBar ratio={lp.ratio} />
            <View style={[ui.row, { justifyContent: 'space-between' }]}>
              <Text style={ui.muted}>{t('profile.nextLevel', { n: lp.toNext, l: lp.level + 1 })}</Text>
              <Text style={ui.text}>{t('profile.streak', { count: profile.streak })}</Text>
            </View>
          </Card>
        </Pressable>

        <Card>
          <Text style={[ui.h2, { marginBottom: 10 }]}>{t('profile.badges')}</Text>
          <View style={styles.badges}>
            {badges.map((b) => (
              <Pressable key={b.id} style={[styles.badge, !earned.has(b.id) && { opacity: 0.3 }]}
                onPress={() => toast(`${b.emoji} ${pick(b, 'name')} — ${pick(b, 'desc')}`)}>
                <Text style={{ fontSize: 26 }}>{b.emoji}</Text>
                <Text style={styles.badgeText} numberOfLines={2}>{pick(b, 'name')}</Text>
              </Pressable>
            ))}
          </View>
        </Card>

        <Text style={[ui.h2, { marginVertical: 6 }]}>{t('profile.myInk')}</Text>
      </View>

      <View style={styles.grid}>
        {posts.map((p) => (
          <Pressable key={p.id} style={styles.cell} onPress={() => router.push(`/post/${p.id}`)}>
            <TattooImage path={p.image_path} />
            {p.contest_id && <Text style={styles.trophy}>🏆</Text>}
          </Pressable>
        ))}
      </View>

      <View style={ui.pad}>
        <Card>
          <Text style={[ui.h2, { marginBottom: 10 }]}>{t('profile.settings')}</Text>
          <View style={[ui.row, { justifyContent: 'space-between', marginBottom: 10 }]}>
            <Text style={ui.text}>{t('profile.language')}</Text>
            <Button small variant="ghost" title={t('profile.switchLang')} onPress={() => setLang(currentLang() === 'fr' ? 'en' : 'fr')} />
          </View>
          <View style={[ui.row, { justifyContent: 'space-between', marginBottom: 14 }]}>
            <Text style={ui.text}>{t('nearby.meetMode')}</Text>
            <Switch value={profile.meet_mode} onValueChange={toggleMeet} trackColor={{ true: colors.green, false: colors.line }} />
          </View>
          <Button variant="ghost" title={t('profile.signOut')} onPress={() => supabase.auth.signOut()} />
        </Card>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 14 },
  stats: { flex: 1, flexDirection: 'row', justifyContent: 'space-around' },
  statNum: { color: colors.text, fontSize: 17, fontWeight: '700' },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  badge: { width: '22.8%', alignItems: 'center', backgroundColor: colors.card2, borderColor: colors.line, borderWidth: 1, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 2 },
  badgeText: { color: colors.text, fontSize: 10.5, textAlign: 'center', marginTop: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 2 },
  cell: { width: '33%', aspectRatio: 1 },
  trophy: { position: 'absolute', top: 4, right: 6 },
});
