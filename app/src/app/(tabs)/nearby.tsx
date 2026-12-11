// Rencontres dans la rue : mode rencontre, radar, liste des personnes proches
import { useCallback, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import * as Location from 'expo-location';
import { useTranslation } from 'react-i18next';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { formatDistance } from '@/lib/i18n';
import { colors } from '@/lib/theme';
import type { NearbyUser } from '@/lib/types';
import { Avatar, Button, Card, ui } from '@/components/ui';
import { waveAt } from '@/lib/social';

const RADAR = 280;

function Radar({ people, onPress }: { people: NearbyUser[]; onPress: (u: NearbyUser) => void }) {
  return (
    <View style={styles.radar}>
      {[0.33, 0.66, 1].map((k) => (
        <View key={k} style={[styles.ring, { width: RADAR * k, height: RADAR * k, borderRadius: (RADAR * k) / 2, marginLeft: (-RADAR * k) / 2, marginTop: (-RADAR * k) / 2 }]} />
      ))}
      {people.map((u, i) => {
        // Angle « décoratif » (on ne connaît que la distance, pas la direction)
        const angle = (i * 137.5 * Math.PI) / 180;
        const r = 20 + Math.min(u.distance_m / 2000, 1) * (RADAR / 2 - 34);
        return (
          <Pressable key={u.user_id} onPress={() => onPress(u)}
            style={{ position: 'absolute', left: RADAR / 2 + r * Math.cos(angle) - 17, top: RADAR / 2 + r * Math.sin(angle) - 17 }}>
            <Avatar name={u.username} url={u.avatar_url} size={34} ring="green" />
          </Pressable>
        );
      })}
      <View style={styles.me} />
    </View>
  );
}

export default function Nearby() {
  const { t } = useTranslation();
  const router = useRouter();
  const { session, profile, refreshProfile } = useAuth();
  const [people, setPeople] = useState<NearbyUser[]>([]);
  const [loading, setLoading] = useState(false);
  const meetMode = profile?.meet_mode ?? false;

  const refresh = useCallback(async () => {
    if (!profile?.meet_mode) return;
    setLoading(true);
    try {
      const perm = await Location.getForegroundPermissionsAsync();
      if (!perm.granted) return;
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      await supabase.rpc('update_my_location', { p_lat: pos.coords.latitude, p_lng: pos.coords.longitude });
      const { data } = await supabase.rpc('nearby_users', { p_radius_m: 2000 });
      setPeople((data as NearbyUser[]) ?? []);
    } finally {
      setLoading(false);
    }
  }, [profile?.meet_mode]);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  async function toggle(on: boolean) {
    if (!session) return;
    if (on) {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) return Alert.alert(t('common.error'), t('nearby.permission'));
    }
    await supabase.from('profiles').update({ meet_mode: on }).eq('id', session.user.id);
    if (!on) setPeople([]);
    await refreshProfile();
  }

  async function wave(u: NearbyUser) {
    try {
      const id = await waveAt(u.user_id, t('user.waveMsg'));
      refreshProfile();
      router.push(`/messages/${id}`);
    } catch (e) {
      Alert.alert(t('common.error'), (e as Error).message);
    }
  }

  return (
    <ScrollView style={ui.screen} contentContainerStyle={ui.pad}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} tintColor={colors.green} />}>
      <Text style={ui.h1}>{t('nearby.title')}</Text>
      <Text style={[ui.muted, { marginBottom: 12 }]}>{t('nearby.sub')}</Text>

      <Card style={ui.row}>
        <View style={{ flex: 1 }}>
          <Text style={ui.h2}>{t('nearby.meetMode')}</Text>
          <Text style={ui.muted}>{meetMode ? t('nearby.on') : t('nearby.off')}</Text>
        </View>
        <Switch value={meetMode} onValueChange={toggle} trackColor={{ true: colors.green, false: colors.line }} />
      </Card>

      {meetMode && (
        <>
          <Radar people={people} onPress={(u) => router.push(`/user/${u.user_id}`)} />
          <Card>
            <Text style={[ui.h2, { marginBottom: 4 }]}>{t('nearby.list')}</Text>
            {people.length === 0 && !loading && <Text style={[ui.muted, { paddingVertical: 10 }]}>{t('nearby.empty')}</Text>}
            {people.map((u) => (
              <Pressable key={u.user_id} style={styles.person} onPress={() => router.push(`/user/${u.user_id}`)}>
                <Avatar name={u.username} url={u.avatar_url} size={44} ring="green" />
                <View style={{ flex: 1 }}>
                  <Text style={ui.text}>{u.username}{u.is_artist ? '  · PRO' : ''}</Text>
                  <Text style={ui.muted} numberOfLines={1}>{[u.styles.join(' '), u.bio].filter(Boolean).join(' · ')}</Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Text style={{ color: colors.green, fontWeight: '700', fontSize: 12 }}>{formatDistance(u.distance_m)}</Text>
                  <Button title={t('nearby.wave')} small onPress={() => wave(u)} />
                </View>
              </Pressable>
            ))}
          </Card>
        </>
      )}

      <View style={styles.safety}>
        <Text style={ui.muted}>🛡️ {t('nearby.safety')}</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  radar: { width: RADAR, height: RADAR, alignSelf: 'center', marginVertical: 10, borderRadius: RADAR / 2, backgroundColor: '#11221a' },
  ring: { position: 'absolute', left: '50%', top: '50%', borderWidth: 1, borderColor: 'rgba(60,207,142,.3)' },
  me: { position: 'absolute', left: RADAR / 2 - 7, top: RADAR / 2 - 7, width: 14, height: 14, borderRadius: 7, backgroundColor: colors.accent },
  person: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line },
  safety: { backgroundColor: colors.card2, borderRadius: 12, padding: 12 },
});
