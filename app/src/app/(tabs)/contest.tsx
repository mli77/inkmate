// Concours de la semaine : compte à rebours, duels, classements
import { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { pick } from '@/lib/i18n';
import { colors } from '@/lib/theme';
import type { Contest, FeedPost, LeaderboardRow, MemberRow } from '@/lib/types';
import { Avatar, Button, Card, TattooImage, ui } from '@/components/ui';

function Countdown({ endsAt }: { endsAt: string }) {
  const { t } = useTranslation();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  let s = Math.max(0, Math.floor((new Date(endsAt).getTime() - now) / 1000));
  const parts: [number, string][] = [];
  for (const [unit, key] of [[86400, 'd'], [3600, 'h'], [60, 'm'], [1, 's']] as const) {
    parts.push([Math.floor(s / unit), key]);
    s %= unit;
  }
  return (
    <View style={[ui.row, { gap: 6, marginTop: 8 }]}>
      {parts.map(([v, k]) => (
        <View key={k} style={styles.cd}>
          <Text style={styles.cdNum}>{String(v).padStart(2, '0')}</Text>
          <Text style={styles.cdLabel}>{t(`contest.${k}`)}</Text>
        </View>
      ))}
    </View>
  );
}

export default function ContestScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { refreshProfile } = useAuth();
  const [contest, setContest] = useState<Contest | null>(null);
  const [pair, setPair] = useState<FeedPost[] | null>(null);
  const [result, setResult] = useState<{ index: number; pct: number } | null>(null);
  const [board, setBoard] = useState<LeaderboardRow[]>([]);
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [loading, setLoading] = useState(false);

  const loadPair = useCallback(async (contestId: string) => {
    const { data } = await supabase.rpc('next_duel', { p_contest: contestId });
    const row = (data as { post_a: string; post_b: string }[] | null)?.[0];
    if (!row) return setPair([]);
    const { data: posts } = await supabase.from('posts_feed').select('*').in('id', [row.post_a, row.post_b]);
    setPair((posts as FeedPost[]) ?? []);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    const { data: cur } = await supabase.from('current_contest').select('*').maybeSingle<Contest>();
    setContest(cur ?? null);
    const [lb, mb] = await Promise.all([
      cur ? supabase.rpc('contest_leaderboard', { p_contest: cur.id, p_limit: 5 }) : Promise.resolve({ data: [] }),
      supabase.rpc('members_leaderboard', { p_limit: 5 }),
    ]);
    setBoard((lb.data as LeaderboardRow[]) ?? []);
    setMembers((mb.data as MemberRow[]) ?? []);
    if (cur) await loadPair(cur.id);
    setLoading(false);
  }, [loadPair]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function vote(index: number) {
    if (!pair || pair.length < 2 || result || !contest) return;
    const winner = pair[index];
    const loser = pair[1 - index];
    const { data, error } = await supabase.rpc('cast_duel_vote', { p_winner: winner.id, p_loser: loser.id });
    if (error) return loadPair(contest.id);
    setResult({ index, pct: Number(data?.winner_pct ?? 50) });
    refreshProfile();
    setTimeout(async () => {
      setResult(null);
      await loadPair(contest.id);
      const { data: lb } = await supabase.rpc('contest_leaderboard', { p_contest: contest.id, p_limit: 5 });
      setBoard((lb as LeaderboardRow[]) ?? []);
    }, 1100);
  }

  if (!contest && !loading) {
    return (
      <View style={[ui.screen, ui.pad]}>
        <Text style={[ui.muted, { textAlign: 'center', marginTop: 40 }]}>{t('contest.none')}</Text>
      </View>
    );
  }

  return (
    <ScrollView style={ui.screen} contentContainerStyle={ui.pad}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.accent} />}>
      <Text style={ui.h1}>🏆 {t('contest.title')}</Text>
      {contest && <Text style={[ui.muted, { marginBottom: 12 }]}>{t('contest.theme', { theme: pick(contest, 'theme') })}</Text>}

      {contest && (
        <Card>
          <Text style={ui.muted}>{t('contest.endsIn')}</Text>
          <Countdown endsAt={contest.ends_at} />
        </Card>
      )}

      <Card>
        <Text style={ui.h2}>⚔️ {t('contest.duel')}</Text>
        <Text style={[ui.muted, { marginBottom: 10 }]}>{t('contest.duelSub')}</Text>
        {pair && pair.length === 2 ? (
          <View style={styles.duel}>
            {pair.map((p, i) => (
              <Pressable key={p.id} style={[styles.duelItem, result?.index === i && styles.win]} onPress={() => vote(i)}>
                <TattooImage path={p.image_path} style={{ aspectRatio: 3 / 4 }} />
                <Text style={styles.who}>@{p.username}</Text>
                {result && (
                  <View style={styles.pct}>
                    <Text style={styles.pctText}>{result.index === i ? result.pct : 100 - result.pct}%</Text>
                  </View>
                )}
              </Pressable>
            ))}
            <View style={styles.vs} pointerEvents="none">
              <Text style={{ color: colors.gold, fontWeight: '900', fontSize: 13 }}>VS</Text>
            </View>
          </View>
        ) : pair ? (
          <Text style={[ui.muted, { textAlign: 'center', paddingVertical: 20 }]}>🏁 {t('contest.duelDone')}</Text>
        ) : null}
      </Card>

      <Card>
        <Text style={ui.h2}>{t('contest.prizes')}</Text>
        <Text style={[ui.muted, { marginTop: 6 }]}>{t('contest.prize1')}   {t('contest.prize2')}   {t('contest.prize3')}</Text>
      </Card>

      <Card>
        <Text style={[ui.h2, { marginBottom: 6 }]}>{t('contest.leaderboard')}</Text>
        {board.map((r) => (
          <Pressable key={r.post_id} style={styles.lbRow} onPress={() => router.push(`/user/${r.user_id}`)}>
            <Text style={styles.rank}>{['🥇', '🥈', '🥉'][r.rank - 1] ?? r.rank}</Text>
            <TattooImage path={r.image_path} style={styles.thumb} />
            <View style={{ flex: 1 }}>
              <Text style={ui.text}>@{r.username}</Text>
              <Text style={ui.muted}>{r.tags.slice(0, 2).join(' ')}</Text>
            </View>
            <Text style={ui.gold}>{t('contest.wins', { count: r.wins })}</Text>
          </Pressable>
        ))}
      </Card>

      <Button title={`📸 ${t('contest.submit')}`} onPress={() => router.push({ pathname: '/new', params: { contest: '1' } })} />

      <Card style={{ marginTop: 12 }}>
        <Text style={[ui.h2, { marginBottom: 6 }]}>{t('contest.members')}</Text>
        {members.map((m) => (
          <View key={m.user_id} style={[styles.lbRow, m.is_me && styles.meRow]}>
            <Text style={styles.rank}>{m.rank}</Text>
            <Avatar name={m.username} url={m.avatar_url} size={36} />
            <View style={{ flex: 1 }}>
              <Text style={ui.text}>{m.is_me ? t('common.you') : `@${m.username}`}</Text>
              <Text style={ui.muted}>{t('common.level')} {m.level}</Text>
            </View>
            <Text style={ui.gold}>{m.xp} XP</Text>
          </View>
        ))}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  cd: { backgroundColor: colors.card2, borderColor: colors.line, borderWidth: 1, borderRadius: 10, paddingVertical: 6, minWidth: 56, alignItems: 'center' },
  cdNum: { color: colors.text, fontSize: 18, fontWeight: '700', fontVariant: ['tabular-nums'] },
  cdLabel: { color: colors.muted, fontSize: 10 },
  duel: { flexDirection: 'row', gap: 8 },
  duelItem: { flex: 1, borderRadius: 16, overflow: 'hidden' },
  win: { borderWidth: 3, borderColor: colors.gold },
  who: { position: 'absolute', left: 8, bottom: 8, color: '#fff', fontSize: 12, fontWeight: '600', backgroundColor: 'rgba(0,0,0,.55)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10, overflow: 'hidden' },
  pct: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,.45)', alignItems: 'center', justifyContent: 'center' },
  pctText: { color: '#fff', fontSize: 32, fontWeight: '900' },
  vs: { position: 'absolute', left: '50%', top: '50%', marginLeft: -21, marginTop: -21, width: 42, height: 42, borderRadius: 21, backgroundColor: colors.bg, borderWidth: 2, borderColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  lbRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line },
  meRow: { backgroundColor: '#2a1d14', borderRadius: 10, paddingHorizontal: 6 },
  rank: { width: 26, textAlign: 'center', color: colors.muted, fontWeight: '800' },
  thumb: { width: 46, height: 46, borderRadius: 10 },
});
