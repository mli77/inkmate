// Session, profil de l'utilisateur connecté et suivi de l'XP.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { useTranslation } from 'react-i18next';
import { supabase } from './supabase';
import i18n, { deviceTimeZone } from './i18n';
import { levelForXp } from './level';
import { useToast } from './toast';
import type { Profile } from './types';

interface AuthValue {
  session: Session | null;
  profile: Profile | null;
  ready: boolean;
  /** Recharge le profil et affiche les gains d'XP / passages de niveau */
  refreshProfile: () => Promise<void>;
  setLang: (lang: 'fr' | 'en') => Promise<void>;
}

const AuthContext = createContext<AuthValue>(null as unknown as AuthValue);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [ready, setReady] = useState(false);
  const lastXp = useRef<number | null>(null);
  const toast = useToast();
  const { t } = useTranslation();

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      if (!s) {
        setProfile(null);
        lastXp.current = null;
      }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const refreshProfile = useCallback(async () => {
    const uid = session?.user.id;
    if (!uid) return;
    const { data } = await supabase.from('profiles').select('*').eq('id', uid).single<Profile>();
    if (!data) return;
    const before = lastXp.current;
    if (before !== null && data.xp > before) {
      toast(t('xp.gain', { n: data.xp - before }), 'xp');
      const lvl = levelForXp(data.xp);
      if (lvl > levelForXp(before)) {
        const titles = t('levels', { returnObjects: true }) as string[];
        setTimeout(() => toast(t('xp.levelUp', { l: lvl, title: titles[Math.min(lvl - 1, titles.length - 1)] }), 'level'), 400);
      }
    }
    lastXp.current = data.xp;
    setProfile(data);
  }, [session?.user.id, t, toast]);

  // À l'ouverture : profil, langue, puis récompense quotidienne
  useEffect(() => {
    if (!session) return;
    (async () => {
      await refreshProfile();
      const { data } = await supabase.from('profiles').select('lang').eq('id', session.user.id).single();
      if (data?.lang) i18n.changeLanguage(data.lang);
      const { data: daily } = await supabase.rpc('claim_daily', { p_tz: deviceTimeZone() });
      if (daily && !daily.already) {
        toast(t('xp.daily', { count: daily.streak, n: daily.awarded }), 'xp');
        lastXp.current = (lastXp.current ?? 0) + daily.awarded;
        await refreshProfile();
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user.id]);

  const setLang = useCallback(
    async (lang: 'fr' | 'en') => {
      await i18n.changeLanguage(lang);
      if (session) await supabase.from('profiles').update({ lang }).eq('id', session.user.id);
    },
    [session],
  );

  return (
    <AuthContext.Provider value={{ session, profile, ready, refreshProfile, setLang }}>{children}</AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
