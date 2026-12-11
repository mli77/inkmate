// Nouvelle publication : photo (galerie / appareil) ou motif de démo
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useTranslation } from 'react-i18next';
import { supabase, TATTOO_BUCKET } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { pick } from '@/lib/i18n';
import { useToast } from '@/lib/toast';
import { colors } from '@/lib/theme';
import type { Contest } from '@/lib/types';
import { Button, TattooImage, ui } from '@/components/ui';
import { DEMO_DESIGNS } from '@/components/demoArt';

export default function NewPost() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const params = useLocalSearchParams<{ contest?: string }>();
  const { session, refreshProfile } = useAuth();
  const [asset, setAsset] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [demo, setDemo] = useState<string | null>(null);
  const [caption, setCaption] = useState('');
  const [tags, setTags] = useState('');
  const [contest, setContest] = useState<Contest | null>(null);
  // null = suivre le paramètre ?contest=1 (bouton « Inscrire mon tatouage »)
  const [enterChoice, setEnter] = useState<boolean | null>(null);
  const enter = enterChoice ?? params.contest === '1';
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.from('current_contest').select('*').maybeSingle<Contest>().then(({ data }) => setContest(data ?? null));
  }, []);

  async function pickImage(fromCamera: boolean) {
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8 };
    if (fromCamera) {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return;
    }
    const res = fromCamera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (!res.canceled && res.assets[0]) {
      setAsset(res.assets[0]);
      setDemo(null);
    }
  }

  async function publish() {
    if (!session) return;
    if (!asset && !demo) return Alert.alert(t('common.error'), t('post.needImage'));
    setBusy(true);
    try {
      let imagePath = demo ?? '';
      if (asset) {
        const ext = asset.mimeType?.split('/')[1] ?? 'jpg';
        imagePath = `${session.user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const bytes = await (await fetch(asset.uri)).arrayBuffer();
        const { error } = await supabase.storage
          .from(TATTOO_BUCKET)
          .upload(imagePath, bytes, { contentType: asset.mimeType ?? 'image/jpeg' });
        if (error) throw error;
      }
      const { error } = await supabase.from('posts').insert({
        image_path: imagePath,
        caption: caption.trim(),
        tags: tags.match(/#[\p{L}\p{N}_]+/gu) ?? [],
        contest_id: enter && contest ? contest.id : null,
      });
      if (error) throw error;
      toast(t('post.published'));
      await refreshProfile();
      setAsset(null); setDemo(null); setCaption(''); setTags(''); setEnter(null);
      router.setParams({ contest: undefined });
      router.navigate(enter && contest ? '/contest' : '/');
    } catch (e) {
      Alert.alert(t('common.error'), (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView style={ui.screen} contentContainerStyle={ui.pad} keyboardShouldPersistTaps="handled">
      <Text style={ui.h1}>{t('post.title')}</Text>

      <View style={styles.preview}>
        {asset ? (
          <Image source={{ uri: asset.uri }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
        ) : demo ? (
          <TattooImage path={demo} />
        ) : (
          <Text style={ui.muted}>📷</Text>
        )}
      </View>

      <View style={[ui.row, { marginBottom: 12 }]}>
        <Button title={t('post.pick')} variant="ghost" onPress={() => pickImage(false)} style={{ flex: 1 }} small />
        <Button title={t('post.camera')} variant="ghost" onPress={() => pickImage(true)} style={{ flex: 1 }} small />
      </View>

      <Text style={[ui.muted, { marginBottom: 6 }]}>{t('post.orDemo')}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
        {DEMO_DESIGNS.map((d, i) => {
          const path = `demo:${d}:${i % 5}`;
          return (
            <Pressable key={d} onPress={() => { setDemo(path); setAsset(null); }}
              style={[styles.demo, demo === path && { borderColor: colors.accent }]}>
              <TattooImage path={path} />
            </Pressable>
          );
        })}
      </ScrollView>

      <TextInput style={[ui.input, { minHeight: 80, textAlignVertical: 'top', marginBottom: 10 }]} multiline
        placeholder={t('post.caption')} placeholderTextColor={colors.muted} value={caption} onChangeText={setCaption} maxLength={2200} />
      <TextInput style={[ui.input, { marginBottom: 12 }]} autoCapitalize="none"
        placeholder={t('post.tags')} placeholderTextColor={colors.muted} value={tags} onChangeText={setTags} />

      {contest && (
        <View style={[ui.row, { marginBottom: 16 }]}>
          <Switch value={enter} onValueChange={setEnter} trackColor={{ true: colors.accent, false: colors.line }} />
          <Text style={[ui.text, { flex: 1 }]}>🏆 {t('post.enter', { theme: pick(contest, 'theme') })}</Text>
        </View>
      )}

      <Button title={t('post.publish')} onPress={publish} loading={busy} disabled={!asset && !demo} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  preview: {
    width: '100%', aspectRatio: 1, borderRadius: 16, borderWidth: 2, borderStyle: 'dashed', borderColor: colors.line,
    alignItems: 'center', justifyContent: 'center', overflow: 'hidden', marginVertical: 10,
  },
  demo: { width: 60, height: 60, borderRadius: 10, overflow: 'hidden', marginRight: 6, borderWidth: 2, borderColor: 'transparent' },
});
