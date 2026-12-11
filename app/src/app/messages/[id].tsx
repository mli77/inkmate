// Conversation en temps réel (Supabase Realtime)
import { useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { colors } from '@/lib/theme';
import type { Message } from '@/lib/types';
import { Icon, ui } from '@/components/ui';

export default function Chat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const { session } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [other, setOther] = useState<{ id: string; username: string } | null>(null);
  const [text, setText] = useState('');
  const listRef = useRef<FlatList<Message>>(null);
  const me = session?.user.id;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: conv } = await supabase.from('conversations').select('user_a, user_b').eq('id', id).maybeSingle();
      if (conv && !cancelled) {
        const otherId = conv.user_a === me ? conv.user_b : conv.user_a;
        const { data: p } = await supabase.from('profiles').select('id, username').eq('id', otherId).maybeSingle();
        if (p && !cancelled) setOther(p);
      }
      const { data } = await supabase.from('messages').select('*').eq('conversation_id', id).order('created_at');
      if (!cancelled) setMessages((data as Message[]) ?? []);
    })();

    // Nouveaux messages en direct
    const channel = supabase
      .channel(`conversation:${id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${id}` },
        (payload) => {
          const m = payload.new as Message;
          setMessages((list) => (list.some((x) => x.id === m.id) ? list : [...list, m]));
        })
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [id, me]);

  async function send() {
    const body = text.trim();
    if (!body) return;
    setText('');
    const { data } = await supabase.from('messages').insert({ conversation_id: id, body }).select().single<Message>();
    if (data) setMessages((list) => (list.some((x) => x.id === data.id) ? list : [...list, data]));
  }

  return (
    <KeyboardAvoidingView style={ui.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <Stack.Screen
        options={{
          headerTitle: () => (
            <Pressable onPress={() => other && router.push(`/user/${other.id}`)}>
              <Text style={ui.h2}>{other ? `@${other.username}` : ''}</Text>
            </Pressable>
          ),
        }}
      />
      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(m) => String(m.id)}
        contentContainerStyle={{ padding: 14, gap: 6 }}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
        renderItem={({ item }) => (
          <View style={[styles.bubble, item.sender_id === me ? styles.mine : styles.theirs]}>
            <Text style={{ color: colors.text, fontSize: 14 }}>{item.body}</Text>
          </View>
        )}
      />
      <View style={styles.composer}>
        <TextInput style={[ui.input, { flex: 1, borderRadius: 22 }]} placeholder={t('messages.placeholder')}
          placeholderTextColor={colors.muted} value={text} onChangeText={setText} onSubmitEditing={send} maxLength={2000} />
        <Pressable onPress={send} style={styles.send}>
          <Icon name="send" size={20} color="#fff" />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  bubble: { maxWidth: '78%', paddingHorizontal: 13, paddingVertical: 9, borderRadius: 18 },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.accent, borderBottomRightRadius: 5 },
  theirs: { alignSelf: 'flex-start', backgroundColor: colors.card2, borderBottomLeftRadius: 5 },
  composer: { flexDirection: 'row', gap: 8, padding: 10, borderTopWidth: 1, borderTopColor: colors.line, paddingBottom: 28 },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
});
