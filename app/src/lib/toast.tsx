// Petites notifications en haut de l'écran (gains d'XP, niveaux, badges…)
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from './theme';

type Kind = 'info' | 'xp' | 'level';
interface Toast { id: number; text: string; kind: Kind; opacity: Animated.Value }

const ToastContext = createContext<(text: string, kind?: Kind) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);
  const insets = useSafeAreaInsets();

  const show = useCallback((text: string, kind: Kind = 'info') => {
    const toast: Toast = { id: nextId.current++, text, kind, opacity: new Animated.Value(0) };
    setToasts((list) => [...list, toast]);
    Animated.sequence([
      Animated.timing(toast.opacity, { toValue: 1, duration: 200, useNativeDriver: true }),
      Animated.delay(2200),
      Animated.timing(toast.opacity, { toValue: 0, duration: 250, useNativeDriver: true }),
    ]).start(() => setToasts((list) => list.filter((x) => x.id !== toast.id)));
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <View pointerEvents="none" style={[styles.wrap, { top: insets.top + 56 }]}>
        {toasts.map((x) => (
          <Animated.View key={x.id} style={[styles.toast, styles[x.kind], { opacity: x.opacity }]}>
            <Text style={[styles.text, x.kind === 'xp' && { color: colors.gold }]}>{x.text}</Text>
          </Animated.View>
        ))}
      </View>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', gap: 6 },
  toast: { borderRadius: 20, paddingHorizontal: 14, paddingVertical: 9, borderWidth: 1, maxWidth: '90%' },
  info: { backgroundColor: '#262228', borderColor: colors.line },
  xp: { backgroundColor: '#2e2410', borderColor: '#5a4416' },
  level: { backgroundColor: colors.accent, borderColor: colors.gold },
  text: { color: colors.text, fontWeight: '700', fontSize: 13, textAlign: 'center' },
});
