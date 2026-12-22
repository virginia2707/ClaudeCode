import type { Settings } from '../engine/types';

export const PALETTE = { night: '#101828', violet: '#7C3AED', offwhite: '#F8FAFC', teal: '#14B8A6', gold: '#F5B942' };

export interface Theme {
  mode: 'dark' | 'light'; bg: string; card: string; card2: string; text: string; sub: string; border: string;
  accent: string; accent2: string; gold: string; good: string; bad: string; warn: string; scale: number;
}

export function makeTheme(s: Pick<Settings, 'theme' | 'textScale'>): Theme {
  const dark = s.theme === 'dark';
  return {
    mode: s.theme, scale: s.textScale,
    bg: dark ? PALETTE.night : PALETTE.offwhite,
    card: dark ? '#1B2538' : '#FFFFFF',
    card2: dark ? '#243049' : '#EEF2F7',
    text: dark ? PALETTE.offwhite : '#101828',
    sub: dark ? '#A8B3C7' : '#475467',
    border: dark ? '#2F3B54' : '#D0D5DD',
    accent: PALETTE.violet, accent2: PALETTE.teal, gold: PALETTE.gold,
    good: dark ? '#34D399' : '#047857', bad: dark ? '#F87171' : '#B91C1C', warn: PALETTE.gold,
  };
}
