import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { formatMoney } from '../financeUtils';

// Возвращает функцию форматирования денег в выбранной валюте и текущем языке.
export function useMoney(currency) {
  const { i18n } = useTranslation();
  const lang = i18n.resolvedLanguage;
  return useCallback((amount, options) => formatMoney(amount, currency, lang, options), [currency, lang]);
}
