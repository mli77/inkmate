/* eslint-disable import/no-named-as-default-member */
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { getCalendars, getLocales } from 'expo-localization';
import fr from '@/locales/fr.json';
import en from '@/locales/en.json';
import type { Lang } from './types';

const deviceLang: Lang = getLocales()[0]?.languageCode === 'fr' ? 'fr' : 'en';

i18n.use(initReactI18next).init({
  resources: { fr: { translation: fr }, en: { translation: en } },
  lng: deviceLang,
  fallbackLng: 'fr',
  interpolation: { escapeValue: false },
});

export default i18n;

export const currentLang = () => (i18n.language === 'en' ? 'en' : 'fr') as Lang;

/** Choisit le champ _fr ou _en d'un objet venant de la base */
export function pick(obj: object, base: string): string {
  const o = obj as Record<string, unknown>;
  return String(o[`${base}_${currentLang()}`] ?? o[`${base}_fr`] ?? '');
}

/** Fuseau horaire de l'appareil, pour les défis et la série du jour */
export const deviceTimeZone = () => getCalendars()[0]?.timeZone ?? 'Europe/Paris';

export function timeAgo(iso: string) {
  const h = Math.floor((Date.now() - new Date(iso).getTime()) / 3_600_000);
  if (h < 1) return i18n.t('time.justNow');
  if (h < 24) return i18n.t('time.hoursAgo', { n: h });
  return i18n.t('time.daysAgo', { n: Math.floor(h / 24) });
}

export function formatDistance(m: number) {
  return m < 1000 ? `${m} m` : `${(m / 1000).toFixed(1).replace('.', currentLang() === 'fr' ? ',' : '.')} km`;
}
