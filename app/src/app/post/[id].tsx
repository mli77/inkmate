// Publication + commentaires
import { useCallback, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { colors } from '@/lib/theme';
import type { Comment, FeedPost } from '@/lib/types';
import { PostCard } from '@/components/PostCard';
import { Avatar, Icon, ui } from '@/components/ui';

export default function PostScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const { refreshProfile } = useAuth();
  const [post, setPost] = useState<FeedPost | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [text, setText] = useState('');

  const load = useCallback(async () => {
    const [p, c] = await Promise.all([
      supabase.from('posts_feed').select('*').eq('id', id).maybeSingle<FeedPost>(),
      supabase.from('comments').select('*, profiles(username, avatar_url)').eq('post_id', id).order('created_at'),
    ]);
    setPost(p.data ?? null);
    setComments((c.data as Comment[]) ?? []);
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function send() {
    const body = text.trim();
    if (!body) return;
    setText('');
    const { error } = await supabase.from('comments').insert({ post_id: id, body });
    if (!error) {
      await load();
      refreshProfile();
    }
  }

  return (
    <KeyboardAvoidingView style={ui.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <FlatList
        data={comments}
        keyExtractor={(c) => c.id}
        ListHeaderComponent={post ? <PostCard post={post} /> : undefined}
        ListEmptyComponent={<Text style={[ui.muted, { padding: 16 }]}>{t('comments.empty')}</Text>}
        renderItem={({ item }) => (
          <View style={styles.comment}>
            <Avatar name={item.profiles?.username ?? '?'} url={item.profiles?.avatar_url} size={30} />
            <Text style={[ui.text, { flex: 1 }]}>
              <Text style={{ fontWeight: '700' }}>{item.profiles?.username} </Text>
              {item.body}
            </Text>
          </View>
        )}
      />
      <View style={styles.composer}>
        <TextInput style={[ui.input, { flex: 1, borderRadius: 22 }]} placeholder={t('comments.placeholder')}
          placeholderTextColor={colors.muted} value={text} onChangeText={setText} onSubmitEditing={send} maxLength={1000} />
        <Pressable onPress={send} style={styles.send}>
          <Icon name="send" size={20} color="#fff" />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  comment: { flexDirection: 'row', gap: 10, paddingHorizontal: 14, paddingVertical: 8 },
  composer: { flexDirection: 'row', gap: 8, padding: 10, borderTopWidth: 1, borderTopColor: colors.line, paddingBottom: 28 },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
});
