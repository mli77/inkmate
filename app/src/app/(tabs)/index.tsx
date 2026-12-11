// Fil d'actualité
import { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { supabase } from '@/lib/supabase';
import { pick } from '@/lib/i18n';
import { colors } from '@/lib/theme';
import type { Contest, FeedPost } from '@/lib/types';
import { PostCard } from '@/components/PostCard';
import { ui } from '@/components/ui';

export default function Feed() {
  const { t } = useTranslation();
  const router = useRouter();
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [contest, setContest] = useState<Contest | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const [feed, cur] = await Promise.all([
      supabase.from('posts_feed').select('*').order('created_at', { ascending: false }).limit(50),
      supabase.from('current_contest').select('*').maybeSingle<Contest>(),
    ]);
    setPosts((feed.data as FeedPost[]) ?? []);
    setContest(cur.data ?? null);
    setLoading(false);
  }, []);

  // Recharge le fil à chaque retour sur l'onglet (ex. après une publication)
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <FlatList
      style={ui.screen}
      data={posts}
      keyExtractor={(p) => p.id}
      renderItem={({ item }) => <PostCard post={item} />}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.accent} />}
      ListHeaderComponent={
        contest ? (
          <Pressable style={styles.banner} onPress={() => router.push('/contest')}>
            <Text style={{ fontSize: 30 }}>🏆</Text>
            <View style={{ flex: 1 }}>
              <Text style={ui.h2}>{t('feed.bannerTitle')}</Text>
              <Text style={ui.muted}>{t('feed.bannerSub', { theme: pick(contest, 'theme') })}</Text>
            </View>
            <Text style={styles.go}>{t('feed.bannerGo')}</Text>
          </Pressable>
        ) : undefined
      }
      ListEmptyComponent={!loading ? <Text style={[ui.muted, { textAlign: 'center', padding: 40 }]}>{t('feed.empty')}</Text> : undefined}
    />
  );
}

const styles = StyleSheet.create({
  banner: {
    margin: 14, borderRadius: 18, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: '#2a1418', borderWidth: 1, borderColor: '#4a2a2a',
  },
  go: { backgroundColor: colors.gold, color: '#1a1414', fontWeight: '700', fontSize: 12, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 7, overflow: 'hidden' },
});
