// Défis du jour (modal)
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { deviceTimeZone, pick } from '@/lib/i18n';
import { levelProgress } from '@/lib/level';
import { colors } from '@/lib/theme';
import type { Quest } from '@/lib/types';
import { Button, Card, ProgressBar, ui } from '@/components/ui';

export default function Quests() {
  const { t } = useTranslation();
  const { profile, refreshProfile } = useAuth();
  const [quests, setQuests] = useState<Quest[]>([]);

  const load = useCallback(async () => {
    const { data } = await supabase.rpc('get_my_quests', { p_tz: deviceTimeZone() });
    setQuests((data as Quest[]) ?? []);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function claim(id: string) {
    await supabase.rpc('claim_quest', { p_quest: id, p_tz: deviceTimeZone() });
    await Promise.all([load(), refreshProfile()]);
  }

  const lp = levelProgress(profile?.xp ?? 0);
  const streak = profile?.streak ?? 0;
  const dayInWeek = ((streak - 1) % 7 + 7) % 7 + 1;

  return (
    <ScrollView style={ui.screen} contentContainerStyle={ui.pad}>
      <Text style={[ui.muted, { marginBottom: 12 }]}>{t('quests.sub')}</Text>

      <Card>
        <View style={[ui.row, { justifyContent: 'space-between' }]}>
          <Text style={ui.h2}>{t('common.level')} {lp.level}</Text>
          <Text style={ui.gold}>{lp.current}/{lp.needed} XP</Text>
        </View>
        <ProgressBar ratio={lp.ratio} />
        <Text style={[ui.h2, { marginTop: 8 }]}>{t('profile.streak', { count: streak })}</Text>
        <View style={styles.week}>
          {Array.from({ length: 7 }, (_, i) => i + 1).map((d) => (
            <View key={d} style={[styles.day, streak > 0 && d <= dayInWeek && styles.dayDone]}>
              <Text style={{ fontSize: 15 }}>{streak > 0 && d <= dayInWeek ? '🔥' : d === 7 ? '🎁' : ''}</Text>
            </View>
          ))}
        </View>
      </Card>

      {quests.map((q) => {
        const done = q.progress >= q.goal;
        return (
          <View key={q.id} style={styles.quest}>
            <Text style={{ fontSize: 24, width: 36, textAlign: 'center' }}>{q.emoji}</Text>
            <View style={{ flex: 1 }}>
              <Text style={ui.text}>{pick(q, 'label')}</Text>
              <ProgressBar ratio={q.progress / q.goal} height={6} />
              <Text style={ui.muted}>{q.progress}/{q.goal}</Text>
            </View>
            {q.claimed ? (
              <Text style={ui.muted}>{t('quests.claimed')}</Text>
            ) : done ? (
              <Button small title={t('quests.claim', { xp: q.xp })} onPress={() => claim(q.id)} />
            ) : (
              <Text style={ui.gold}>+{q.xp} XP</Text>
            )}
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  week: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
  day: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.card2, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  dayDone: { backgroundColor: colors.gold, borderColor: colors.gold },
  quest: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line },
});
