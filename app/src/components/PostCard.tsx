import { memo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { timeAgo } from '@/lib/i18n';
import { colors } from '@/lib/theme';
import type { FeedPost } from '@/lib/types';
import { Avatar, Icon, TattooImage } from './ui';

export const PostCard = memo(function PostCard({ post }: { post: FeedPost }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { session, refreshProfile } = useAuth();
  const [liked, setLiked] = useState(post.liked_by_me);
  const [likes, setLikes] = useState(post.like_count);
  const lastTap = useRef(0);

  async function toggleLike(forceOn = false) {
    if (!session) return;
    const next = forceOn ? true : !liked;
    if (next === liked) return;
    setLiked(next);
    setLikes((n) => n + (next ? 1 : -1));
    const res = next
      ? await supabase.from('likes').insert({ post_id: post.id })
      : await supabase.from('likes').delete().eq('post_id', post.id).eq('user_id', session.user.id);
    if (res.error) {
      setLiked(!next);
      setLikes((n) => n + (next ? -1 : 1));
    } else if (next) {
      refreshProfile();
    }
  }

  // Double-tap sur la photo = j'aime
  function onImagePress() {
    const now = Date.now();
    if (now - lastTap.current < 300) toggleLike(true);
    lastTap.current = now;
  }

  const openUser = () => router.push(`/user/${post.user_id}`);

  return (
    <View style={styles.post}>
      <View style={styles.header}>
        <Pressable onPress={openUser}>
          <Avatar name={post.username} url={post.avatar_url} size={36} ring={post.meet_mode ? 'green' : undefined} />
        </Pressable>
        <Pressable onPress={openUser} style={{ flex: 1 }}>
          <Text style={styles.username}>
            {post.username}
            {post.is_artist ? <Text style={styles.pro}>  PRO</Text> : null}
          </Text>
          {post.city ? <Text style={styles.city}>{post.city}</Text> : null}
        </Pressable>
        {post.contest_id ? <Text style={styles.contestTag}>🏆 {t('feed.inContest')}</Text> : null}
      </View>

      <Pressable onPress={onImagePress}>
        <TattooImage path={post.image_path} />
      </Pressable>

      <View style={styles.actions}>
        <Pressable onPress={() => toggleLike()} hitSlop={8}>
          <Icon name="heart" filled={liked} color={liked ? colors.accent : colors.text} />
        </Pressable>
        <Pressable onPress={() => router.push(`/post/${post.id}`)} hitSlop={8}>
          <Icon name="comment" />
        </Pressable>
        {post.contest_id && post.user_id !== session?.user.id ? (
          <Pressable onPress={() => router.push('/contest')} style={styles.voteBtn}>
            <Icon name="star" size={16} color={colors.gold} />
            <Text style={styles.voteText}>{t('feed.vote')}</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.body}>
        <Text style={styles.bold}>{t('feed.likes', { count: likes })}</Text>
        <Text style={styles.caption}>
          <Text style={styles.bold}>{post.username} </Text>
          {post.caption} <Text style={{ color: colors.blue }}>{post.tags.join(' ')}</Text>
        </Text>
        {post.comment_count > 0 ? (
          <Pressable onPress={() => router.push(`/post/${post.id}`)}>
            <Text style={styles.muted}>{t('feed.seeComments', { count: post.comment_count })}</Text>
          </Pressable>
        ) : null}
        <Text style={[styles.muted, { fontSize: 11 }]}>{timeAgo(post.created_at)}</Text>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  post: { borderBottomWidth: 1, borderBottomColor: colors.line, paddingBottom: 10 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 10 },
  username: { color: colors.text, fontWeight: '700', fontSize: 14 },
  pro: { color: colors.blue, fontSize: 10, fontWeight: '800' },
  city: { color: colors.muted, fontSize: 12 },
  contestTag: { color: colors.gold, backgroundColor: '#3a2a10', fontSize: 11, fontWeight: '600', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 4, overflow: 'hidden' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 14, paddingTop: 10 },
  voteBtn: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.card2, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6 },
  voteText: { color: colors.text, fontWeight: '600', fontSize: 13 },
  body: { paddingHorizontal: 14, paddingTop: 6, gap: 3 },
  bold: { color: colors.text, fontWeight: '700', fontSize: 14 },
  caption: { color: colors.text, fontSize: 14, lineHeight: 20 },
  muted: { color: colors.muted, fontSize: 13 },
});
