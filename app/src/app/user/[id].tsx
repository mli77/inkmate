// Profil d'un autre membre : abonnement, brise-glace, blocage/signalement
import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { levelForXp } from '@/lib/level';
import { waveAt } from '@/lib/social';
import { useToast } from '@/lib/toast';
import { colors } from '@/lib/theme';
import type { Profile } from '@/lib/types';
import { Avatar, Button, Icon, Pill, TattooImage, ui } from '@/components/ui';

export default function UserScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { session, refreshProfile } = useAuth();
  const [user, setUser] = useState<Profile | null>(null);
  const [posts, setPosts] = useState<{ id: string; image_path: string; contest_id: string | null }[]>([]);
  const [following, setFollowing] = useState(false);

  const load = useCallback(async () => {
    const [u, p, f] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', id).maybeSingle<Profile>(),
      supabase.from('posts').select('id, image_path, contest_id').eq('user_id', id).order('created_at', { ascending: false }),
      supabase.from('follows').select('followed_id').eq('follower_id', session?.user.id ?? '').eq('followed_id', id).maybeSingle(),
    ]);
    setUser(u.data ?? null);
    setPosts(p.data ?? []);
    setFollowing(!!f.data);
  }, [id, session?.user.id]);

  // Son propre profil s'affiche dans l'onglet Profil
  useEffect(() => {
    if (id === session?.user.id) router.replace('/profile');
  }, [id, session?.user.id, router]);

  useFocusEffect(
    useCallback(() => {
      if (id !== session?.user.id) load();
    }, [id, session?.user.id, load]),
  );

  async function toggleFollow() {
    if (following) await supabase.from('follows').delete().eq('follower_id', session!.user.id).eq('followed_id', id);
    else await supabase.from('follows').insert({ followed_id: id });
    setFollowing(!following);
  }

  async function sendIcebreaker(message: string) {
    try {
      const conv = await waveAt(id, message);
      refreshProfile();
      router.push(`/messages/${conv}`);
    } catch (e) {
      Alert.alert(t('common.error'), (e as Error).message);
    }
  }

  async function openChat() {
    const { data, error } = await supabase.rpc('start_conversation', { p_other: id });
    if (error) return Alert.alert(t('common.error'), error.message);
    refreshProfile();
    router.push(`/messages/${data}`);
  }

  function moreOptions() {
    Alert.alert(user?.username ?? '', undefined, [
      {
        text: t('user.report'),
        onPress: async () => {
          await supabase.from('reports').insert({ target_user_id: id, reason: t('user.reportReason') });
          toast(t('user.reported'));
        },
      },
      {
        text: t('user.block'),
        style: 'destructive',
        onPress: async () => {
          await supabase.from('blocks').insert({ blocked_id: id });
          toast(t('user.blocked'));
          router.back();
        },
      },
      { text: t('common.cancel'), style: 'cancel' },
    ]);
  }

  if (!user) return <View style={ui.screen} />;

  return (
    <ScrollView style={ui.screen} contentContainerStyle={ui.pad}>
      <Stack.Screen
        options={{
          title: `@${user.username}`,
          headerRight: () => (
            <Pressable onPress={moreOptions} hitSlop={10} accessibilityLabel={t('user.more')}>
              <Icon name="more" />
            </Pressable>
          ),
        }}
      />
      <View style={[ui.row, { gap: 14 }]}>
        <Avatar name={user.username} url={user.avatar_url} size={72} ring={user.meet_mode ? 'green' : undefined} />
        <View style={{ flex: 1 }}>
          <Text style={[ui.h1, { marginBottom: 0 }]}>{user.display_name || user.username}</Text>
          <Text style={ui.muted}>@{user.username}{user.is_artist ? ` · ${t('user.artist')}` : ''}</Text>
          {!!user.city && <Text style={ui.muted}>📍 {user.city}</Text>}
        </View>
      </View>
      {!!user.bio && <Text style={[ui.text, { marginTop: 12 }]}>{user.bio}</Text>}
      <View style={styles.pills}>
        {user.styles.map((s) => <Pill key={s}>{s}</Pill>)}
        <Pill>{t('common.level')} {levelForXp(user.xp)}</Pill>
      </View>

      <View style={[ui.row, { marginVertical: 14 }]}>
        <Button title={following ? t('user.following') : t('user.follow')} variant={following ? 'ghost' : 'primary'} onPress={toggleFollow} style={{ flex: 1 }} />
        <Button title={t('user.message')} variant="ghost" onPress={openChat} style={{ flex: 1 }} />
      </View>

      {posts.length > 0 && (
        <View style={styles.grid}>
          {posts.map((p) => (
            <Pressable key={p.id} style={styles.cell} onPress={() => router.push(`/post/${p.id}`)}>
              <TattooImage path={p.image_path} />
              {p.contest_id && <Text style={styles.trophy}>🏆</Text>}
            </Pressable>
          ))}
        </View>
      )}

      <Text style={[ui.h2, { marginBottom: 8 }]}>{t('user.icebreakers')}</Text>
      {[0, 1, 2, 3].map((i) => (
        <Pressable key={i} style={styles.ice} onPress={() => sendIcebreaker(t(`user.ice${i}`))}>
          <Text style={ui.text}>{t(`user.ice${i}`)}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 2, borderRadius: 12, overflow: 'hidden', marginBottom: 16 },
  cell: { width: '33%', aspectRatio: 1 },
  trophy: { position: 'absolute', top: 4, right: 6 },
  ice: { backgroundColor: colors.card2, borderColor: colors.line, borderWidth: 1, borderRadius: 14, padding: 12, marginBottom: 6 },
});
