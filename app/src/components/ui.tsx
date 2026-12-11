// Petits composants d'interface réutilisables
import { memo, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type ColorValue, type StyleProp, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { SvgXml } from 'react-native-svg';
import { colors, radius } from '@/lib/theme';
import { publicImageUrl } from '@/lib/supabase';
import { demoArtXml, parseDemoPath } from './demoArt';

// ---------- Icônes (mêmes tracés que la maquette)
const ICONS: Record<string, string> = {
  heart: '<path d="M12 21s-7-4.5-9.5-9A5.5 5.5 0 0 1 12 6a5.5 5.5 0 0 1 9.5 6C19 16.5 12 21 12 21z"/>',
  comment: '<path d="M21 12a8 8 0 0 1-11.5 7.2L4 21l1.8-5.5A8 8 0 1 1 21 12z"/>',
  send: '<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/>',
  star: '<path d="M12 2.5l2.9 6.6 7.1.6-5.4 4.7 1.6 7.1L12 17.8l-6.2 3.7 1.6-7.1L2 9.7l7.1-.6z"/>',
  home: '<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  radar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="M12 12l6-6"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.5 7.2L4 21l1.8-5.5A8 8 0 1 1 21 12z"/><path d="M8 12h.01M12 12h.01M16 12h.01"/>',
  more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
};

export const Icon = memo(function Icon({ name, size = 24, color = colors.text, filled = false }: {
  name: keyof typeof ICONS | string; size?: number; color?: ColorValue; filled?: boolean;
}) {
  const c = String(color);
  const xml = `<svg viewBox="0 0 24 24" fill="${filled ? c : 'none'}" stroke="${c}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] ?? ''}</svg>`;
  return <SvgXml xml={xml} width={size} height={size} />;
});

// ---------- Image de tatouage : photo Storage ou motif de démo
export const TattooImage = memo(function TattooImage({ path, style }: { path: string; style?: StyleProp<ViewStyle> }) {
  if (path.startsWith('demo:')) {
    const { design, skin } = parseDemoPath(path);
    return (
      <View style={[styles.imgBox, style]}>
        <SvgXml xml={demoArtXml(design, skin)} width="100%" height="100%" preserveAspectRatio="xMidYMid slice" />
      </View>
    );
  }
  return <Image source={{ uri: publicImageUrl(path) }} style={[styles.imgBox, style as object]} contentFit="cover" transition={150} />;
});

// ---------- Avatar : photo ou initiales colorées
function hueOf(s: string) {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
}
export function Avatar({ name, url, size = 40, ring }: { name: string; url?: string | null; size?: number; ring?: 'green' | 'red' }) {
  const ringStyle = ring ? { borderWidth: 2, borderColor: ring === 'green' ? colors.green : colors.accent } : null;
  if (url) {
    return <Image source={{ uri: url }} style={[{ width: size, height: size, borderRadius: size / 2 }, ringStyle]} />;
  }
  return (
    <View style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: `hsl(${hueOf(name)}, 55%, 45%)` }, styles.center, ringStyle]}>
      <Text style={{ color: '#fff', fontWeight: '800', fontSize: size * 0.38 }}>{name.replace(/[^a-zA-Z]/g, '').slice(0, 2).toUpperCase()}</Text>
    </View>
  );
}

// ---------- Boutons, cartes, textes
export function Button({ title, onPress, variant = 'primary', disabled, loading, small, style }: {
  title: string; onPress?: () => void; variant?: 'primary' | 'ghost'; disabled?: boolean; loading?: boolean; small?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.btn,
        variant === 'ghost' ? styles.btnGhost : styles.btnPrimary,
        small && styles.btnSmall,
        (disabled || pressed) && { opacity: disabled ? 0.45 : 0.8 },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color="#fff" /> : <Text style={[styles.btnText, small && { fontSize: 13 }]}>{title}</Text>}
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function ProgressBar({ ratio, height = 10 }: { ratio: number; height?: number }) {
  return (
    <View style={[styles.bar, { height }]}>
      <View style={[styles.barFill, { width: `${Math.round(Math.min(1, Math.max(0, ratio)) * 100)}%` }]} />
    </View>
  );
}

export function Pill({ children }: { children: ReactNode }) {
  return (
    <View style={styles.pill}>
      <Text style={{ color: colors.text, fontSize: 12 }}>{children}</Text>
    </View>
  );
}

export const ui = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  pad: { padding: 14 },
  h1: { color: colors.text, fontSize: 21, fontWeight: '800', marginBottom: 4 },
  h2: { color: colors.text, fontSize: 16, fontWeight: '700' },
  text: { color: colors.text, fontSize: 14, lineHeight: 20 },
  muted: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: {
    backgroundColor: colors.card2, borderColor: colors.line, borderWidth: 1, borderRadius: 12,
    paddingHorizontal: 12, paddingVertical: 11, color: colors.text, fontSize: 15,
  },
  gold: { color: colors.gold, fontWeight: '700' },
});

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  imgBox: { width: '100%', aspectRatio: 1, backgroundColor: '#222', overflow: 'hidden' },
  btn: { borderRadius: radius.md, paddingVertical: 12, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  btnPrimary: { backgroundColor: colors.accent },
  btnGhost: { backgroundColor: colors.card2, borderWidth: 1, borderColor: colors.line },
  btnSmall: { paddingVertical: 7, paddingHorizontal: 12, borderRadius: 12 },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  card: { backgroundColor: colors.card, borderColor: colors.line, borderWidth: 1, borderRadius: radius.lg, padding: 14, marginBottom: 12 },
  bar: { backgroundColor: colors.card2, borderRadius: 10, overflow: 'hidden', marginVertical: 6 },
  barFill: { height: '100%', backgroundColor: colors.gold, borderRadius: 10 },
  pill: { backgroundColor: colors.card2, borderColor: colors.line, borderWidth: 1, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 5 },
});
