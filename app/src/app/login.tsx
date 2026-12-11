import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { supabase } from '@/lib/supabase';
import i18n, { currentLang } from '@/lib/i18n';
import { colors } from '@/lib/theme';
import { Button, ui } from '@/components/ui';

export default function Login() {
  const { t } = useTranslation();
  const [mode, setMode] = useState<'signIn' | 'signUp'>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit() {
    setLoading(true);
    const { data, error } =
      mode === 'signIn'
        ? await supabase.auth.signInWithPassword({ email: email.trim(), password })
        : await supabase.auth.signUp({
            email: email.trim(),
            password,
            options: { data: { username: username.trim().toLowerCase(), lang: currentLang() } },
          });
    setLoading(false);
    if (error) Alert.alert(t('common.error'), error.message);
    else if (mode === 'signUp' && !data.session) Alert.alert('📬', t('auth.checkEmail'));
    // Si une session est ouverte, le layout racine bascule tout seul vers l'app
  }

  return (
    <KeyboardAvoidingView style={ui.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => i18n.changeLanguage(currentLang() === 'fr' ? 'en' : 'fr')} style={styles.lang}>
          <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>{currentLang() === 'fr' ? 'EN' : 'FR'}</Text>
        </Pressable>
        <Text style={styles.logo}>
          Ink<Text style={{ color: colors.accent }}>mate</Text>
        </Text>
        <Text style={[ui.muted, { textAlign: 'center', marginBottom: 28 }]}>{t('auth.tagline')}</Text>

        <View style={{ gap: 10 }}>
          {mode === 'signUp' && (
            <TextInput style={ui.input} placeholder={t('auth.username')} placeholderTextColor={colors.muted}
              autoCapitalize="none" value={username} onChangeText={setUsername} />
          )}
          <TextInput style={ui.input} placeholder={t('auth.email')} placeholderTextColor={colors.muted}
            autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
          <TextInput style={ui.input} placeholder={t('auth.password')} placeholderTextColor={colors.muted}
            secureTextEntry value={password} onChangeText={setPassword} />
          <Button title={mode === 'signIn' ? t('auth.signIn') : t('auth.signUp')} onPress={submit} loading={loading}
            disabled={!email || password.length < 6} />
          <Pressable onPress={() => setMode(mode === 'signIn' ? 'signUp' : 'signIn')}>
            <Text style={[ui.muted, { textAlign: 'center', marginTop: 6 }]}>
              {mode === 'signIn' ? t('auth.toSignUp') : t('auth.toSignIn')}
            </Text>
          </Pressable>
        </View>

        {__DEV__ && <Text style={[ui.muted, { textAlign: 'center', marginTop: 30, fontSize: 12 }]}>{t('auth.demo')}</Text>}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  wrap: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  logo: { fontFamily: Platform.select({ ios: 'Georgia', default: 'serif' }), fontStyle: 'italic', fontWeight: '700', fontSize: 44, color: colors.text, textAlign: 'center' },
  lang: { position: 'absolute', top: 60, right: 24, borderWidth: 1, borderColor: colors.line, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
});
