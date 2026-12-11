// Boutons d'en-tête : série + niveau (ouvre les défis) et messages
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/lib/auth';
import { levelForXp } from '@/lib/level';
import { colors } from '@/lib/theme';
import { Icon } from './ui';

export function HeaderActions() {
  const router = useRouter();
  const { t } = useTranslation();
  const { profile } = useAuth();
  return (
    <View style={styles.row}>
      <Pressable onPress={() => router.push('/quests')} style={styles.chip}>
        <Text style={styles.chipText}>
          🔥 {profile?.streak ?? 0}  ·  ⭐ {t('common.lvl')} {levelForXp(profile?.xp ?? 0)}
        </Text>
      </Pressable>
      <Pressable onPress={() => router.push('/messages')} hitSlop={8}>
        <Icon name="chat" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, marginRight: 14 },
  chip: { backgroundColor: colors.card2, borderColor: colors.line, borderWidth: 1, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 5 },
  chipText: { color: colors.text, fontSize: 12, fontWeight: '600' },
});
