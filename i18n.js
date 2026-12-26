import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import ru from './locales/ru.json';
import kz from './locales/kz.json';
import en from './locales/en.json';
import { getStorage, setStorage } from './utils/storage';

export const LANG_STORAGE_KEY = 'studentos-lang';
export const SUPPORTED_LANGS = ['ru', 'kz', 'en'];
const DEFAULT_LANG = 'ru';

// Для атрибута <html lang> казахский имеет код «kk».
const HTML_LANG = { ru: 'ru', kz: 'kk', en: 'en' };

const saved = getStorage(LANG_STORAGE_KEY);
const initialLang = SUPPORTED_LANGS.includes(saved) ? saved : DEFAULT_LANG;

i18n.use(initReactI18next).init({
  resources: {
    ru: { translation: ru },
    kz: { translation: kz },
    en: { translation: en },
  },
  lng: initialLang,
  fallbackLng: DEFAULT_LANG,
  supportedLngs: SUPPORTED_LANGS,
  interpolation: { escapeValue: false },
  returnNull: false,
});

const syncLang = (lng) => {
  setStorage(LANG_STORAGE_KEY, lng);
  document.documentElement.lang = HTML_LANG[lng] || lng;
};

syncLang(initialLang);
i18n.on('languageChanged', syncLang);

export default i18n;
