import { INDICATOR_KEYS, type Indicators, type IndicatorKey } from './types';

export const INDICATOR_LABELS: Record<IndicatorKey, string> = {
  motivation: 'Motivation', trust: 'Confiance', productivity: 'Productivité', quality: 'Qualité',
  cohesion: 'Cohésion', workload: 'Charge de travail', customerSatisfaction: 'Satisfaction client',
  finance: 'Performance financière', reputation: 'Réputation', compliance: 'Respect des règles',
};

export const clamp = (v: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));
export const clampRound = (v: number) => Math.round(clamp(v));

export function initialIndicators(): Indicators {
  return {
    motivation: 60, trust: 50, productivity: 55, quality: 60, cohesion: 55,
    workload: 55, customerSatisfaction: 60, finance: 55, reputation: 50, compliance: 70,
  };
}

/** Pour la « charge », une valeur haute est mauvaise. */
export function isInverted(k: IndicatorKey): boolean { return k === 'workload'; }

export function diffIndicators(before: Indicators, after: Indicators): Partial<Record<IndicatorKey, number>> {
  const out: Partial<Record<IndicatorKey, number>> = {};
  for (const k of INDICATOR_KEYS) if (before[k] !== after[k]) out[k] = after[k] - before[k];
  return out;
}

export const INDICATOR_DISCLAIMER =
  'Indicateurs fictifs propres au jeu, de 0 à 100. Ce ne sont pas des mesures scientifiquement validées des comportements humains.';
