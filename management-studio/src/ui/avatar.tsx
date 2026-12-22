import React from 'react';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import type { Emotion } from '../engine/types';

export interface Look { skin: string; hair: string; hairColor: string; outfit: string; accessory?: 'glasses' | 'none' }

/**
 * Avatar vectoriel ORIGINAL (placeholder remplaçable, voir assets/manifest.json).
 * L'expression dépend de l'état émotionnel simulé.
 */
export function Avatar({ look, emotion = 'neutral', size = 72 }: { look: Look; emotion?: Emotion | 'happy' | 'worried' | 'upset' | 'angry'; size?: number }) {
  const mouth: Record<string, string> = {
    neutral: 'M38 62 Q50 64 62 62', happy: 'M36 60 Q50 74 64 60', worried: 'M38 66 Q50 60 62 66',
    upset: 'M38 67 Q50 58 62 67', angry: 'M38 66 L62 66', surprised: 'M44 62 Q50 72 56 62 Q50 58 44 62',
  };
  const brow: Record<string, [string, string]> = {
    neutral: ['M33 42 L45 42', 'M55 42 L67 42'], happy: ['M33 41 Q39 38 45 41', 'M55 41 Q61 38 67 41'],
    worried: ['M33 43 L45 39', 'M55 39 L67 43'], upset: ['M33 43 L45 40', 'M55 40 L67 43'],
    angry: ['M33 39 L45 43', 'M55 43 L67 39'], surprised: ['M33 38 Q39 35 45 38', 'M55 38 Q61 35 67 38'],
  };
  const e = emotion in mouth ? emotion : 'neutral';
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityLabel={`Avatar, expression ${e}`}>
      <Rect x={0} y={0} width={100} height={100} rx={22} fill={look.outfit + '22'} />
      <Path d="M14 100 Q14 76 50 74 Q86 76 86 100 Z" fill={look.outfit} />
      <Rect x={44} y={64} width={12} height={14} fill={look.skin} />
      {look.hair === 'long' && <Path d="M24 56 Q18 20 50 18 Q82 20 76 56 L76 78 L66 70 L34 70 L24 78 Z" fill={look.hairColor} />}
      {look.hair === 'curly' && <G fill={look.hairColor}><Circle cx={28} cy={36} r={13} /><Circle cx={50} cy={24} r={15} /><Circle cx={72} cy={36} r={13} /><Circle cx={36} cy={26} r={11} /><Circle cx={64} cy={26} r={11} /></G>}
      <Ellipse cx={50} cy={48} rx={24} ry={27} fill={look.skin} />
      {look.hair === 'short' && <Path d="M26 44 Q24 18 50 18 Q76 18 74 44 Q64 30 50 30 Q36 30 26 44 Z" fill={look.hairColor} />}
      {look.hair === 'bun' && <G fill={look.hairColor}><Circle cx={50} cy={14} r={9} /><Path d="M26 44 Q24 20 50 20 Q76 20 74 44 Q64 32 50 32 Q36 32 26 44 Z" /></G>}
      {look.hair === 'long' && <Path d="M26 46 Q30 28 50 28 Q70 28 74 46 Q64 34 50 34 Q36 34 26 46 Z" fill={look.hairColor} />}
      {look.hair === 'curly' && <Path d="M28 42 Q34 30 50 30 Q66 30 72 42 Q60 34 50 34 Q40 34 28 42 Z" fill={look.hairColor} />}
      <Circle cx={40} cy={49} r={3} fill="#1F2937" /><Circle cx={60} cy={49} r={3} fill="#1F2937" />
      <Path d={brow[e][0]} stroke="#1F2937" strokeWidth={2.5} strokeLinecap="round" fill="none" />
      <Path d={brow[e][1]} stroke="#1F2937" strokeWidth={2.5} strokeLinecap="round" fill="none" />
      <Path d={mouth[e]} stroke="#7A2E2E" strokeWidth={3} strokeLinecap="round" fill="none" />
      {look.accessory === 'glasses' && <G stroke="#111827" strokeWidth={2} fill="none"><Circle cx={40} cy={49} r={7.5} /><Circle cx={60} cy={49} r={7.5} /><Path d="M47.5 49 L52.5 49" /></G>}
    </Svg>
  );
}
