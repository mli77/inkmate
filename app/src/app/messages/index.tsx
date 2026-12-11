// Liste des conversations
import { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { colors } from '@/lib/theme';
import type { ConversationRow } from '@/lib/types';
import { Avatar, ui } from '@/components/ui';

export default function Messages() {
  const { t } = useTranslation();
  const router = useRouter();
  const { session } = useAuth();
  const [rows, setRows] = useState<ConversationRow[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase.rpc('my_conversations');
    setRows((data as ConversationRow[]) ?? []);
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <FlatList
      style={ui.screen}
      data={rows}
      keyExtractor={(r) => r.conversation_id}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.accent} />}
      ListEmptyComponent={!loading ? <Text style={[ui.muted, { textAlign: 'center', padding: 40 }]}>{t('messages.empty')}</Text> : undefined}
      renderItem={({ item }) => (
        <Pressable style={styles.row} onPress={() => router.push(`/messages/${item.conversation_id}`)}>
          <Avatar name={item.other_username} url={item.other_avatar_url} size={52} />
          <View style={{ flex: 1 }}>
            <Text style={ui.h2}>{item.other_username}</Text>
            <Text style={ui.muted} numberOfLines={1}>
              {item.last_sender === session?.user.id ? `${t('common.you')} : ` : ''}
              {item.last_body ?? ''}
            </Text>
          </View>
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10 },
});
