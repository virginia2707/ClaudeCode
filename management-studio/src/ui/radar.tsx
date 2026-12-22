import React from 'react';
import Svg, { Circle, Line, Polygon, Text as SvgText } from 'react-native-svg';
import { SKILL_KEYS, type SkillLevels } from '../engine/types';
import { SKILL_LABELS } from '../engine/career';
import { useTheme } from './components';

const SHORT: Record<string, string> = {
  leadership: 'Leadership', communication: 'Communication', delegation: 'Délégation', organisation: 'Organisation', conflict: 'Conflits',
  emotional: 'Intel. émot.', negotiation: 'Négociation', decision: 'Décision', strategy: 'Stratégie', performance: 'Performance',
};

export function Radar({ skills, size = 300 }: { skills: SkillLevels; size?: number }) {
  const th = useTheme();
  const c = size / 2, r = size / 2 - 46;
  const pt = (i: number, v: number) => { const a = (Math.PI * 2 * i) / SKILL_KEYS.length - Math.PI / 2; return [c + Math.cos(a) * r * (v / 100), c + Math.sin(a) * r * (v / 100)] as const; };
  const poly = SKILL_KEYS.map((k, i) => pt(i, Math.max(3, skills[k])).join(',')).join(' ');
  return (
    <Svg width={size} height={size} accessibilityLabel={'Radar de compétences : ' + SKILL_KEYS.map((k) => `${SKILL_LABELS[k]} ${skills[k]}`).join(', ')}>
      {[25, 50, 75, 100].map((lvl) => <Polygon key={lvl} points={SKILL_KEYS.map((_, i) => pt(i, lvl).join(',')).join(' ')} fill="none" stroke={th.border} strokeWidth={1} />)}
      {SKILL_KEYS.map((_, i) => { const [x, y] = pt(i, 100); return <Line key={i} x1={c} y1={c} x2={x} y2={y} stroke={th.border} strokeWidth={1} />; })}
      <Polygon points={poly} fill={th.accent + '66'} stroke={th.accent} strokeWidth={2} />
      {SKILL_KEYS.map((k, i) => { const [x, y] = pt(i, skills[k]); return <Circle key={k} cx={x} cy={y} r={3.5} fill={th.accent2} />; })}
      {SKILL_KEYS.map((k, i) => { const [x, y] = pt(i, 122); return <SvgText key={k} x={x} y={y} fill={th.sub} fontSize={11} fontFamily="sans-serif" textAnchor="middle">{SHORT[k]}</SvgText>; })}
    </Svg>
  );
}
