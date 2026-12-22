import React, { type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StatusBar, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useStore } from '../store/game-store';
import { makeTheme, type Theme } from './theme';
import { DEFAULT_SETTINGS } from '../engine/game';
import { INDICATOR_KEYS, type IndicatorKey, type Indicators } from '../engine/types';
import { INDICATOR_LABELS, isInverted } from '../engine/indicators';
import { renderText } from '../engine/text';

export function useTheme(): Theme {
  const s = useStore((st) => (st.sandbox ?? st.game)?.settings ?? DEFAULT_SETTINGS);
  return makeTheme(s);
}
export function useRender(): (t: string) => string {
  const p = useStore((st) => st.game?.profile);
  return (t: string) => renderText(t, p ?? { name: 'Vous', sector: 'commerce' });
}

export function fs(theme: Theme, n: number) { return Math.round(n * theme.scale); }

export function Screen({ children, scroll = true, pad = true }: { children: ReactNode; scroll?: boolean; pad?: boolean }) {
  const th = useTheme();
  const inner = <View style={{ padding: pad ? 16 : 0, paddingBottom: 32, gap: 12, maxWidth: 760, width: '100%', alignSelf: 'center' }}>{children}</View>;
  return (
    <View style={{ flex: 1, backgroundColor: th.bg, paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight ?? 24 : Platform.OS === 'ios' ? 44 : 0 }}>
      {scroll ? <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">{inner}</ScrollView> : inner}
    </View>
  );
}

export function TopBar({ title, right, onBack }: { title: string; right?: ReactNode; onBack?: () => void }) {
  const th = useTheme();
  const nav = useStore();
  const canBack = nav.nav.length > 1;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: th.border, backgroundColor: th.bg }}>
      {canBack || onBack ? <Btn small kind="ghost" label="‹" a11y="Retour" onPress={onBack ?? nav.back} /> : null}
      <Text accessibilityRole="header" style={{ flex: 1, color: th.text, fontSize: fs(th, 18), fontWeight: '700' }} numberOfLines={1}>{title}</Text>
      {right}
    </View>
  );
}

export function Btn({ label, onPress, kind = 'primary', disabled, small, a11y, style }: {
  label: string; onPress?: () => void; kind?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'gold'; disabled?: boolean; small?: boolean; a11y?: string; style?: ViewStyle;
}) {
  const th = useTheme();
  const bg = kind === 'primary' ? th.accent : kind === 'gold' ? th.gold : kind === 'danger' ? '#B91C1C' : kind === 'secondary' ? th.card2 : 'transparent';
  const color = kind === 'primary' || kind === 'danger' ? '#fff' : kind === 'gold' ? '#101828' : th.text;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={a11y ?? label} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [{ backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.8 : 1, borderRadius: 12, paddingVertical: small ? 6 : 13, paddingHorizontal: small ? 12 : 18, alignItems: 'center', justifyContent: 'center', borderWidth: kind === 'ghost' || kind === 'secondary' ? 1 : 0, borderColor: th.border }, style]}>
      <Text style={{ color, fontWeight: '700', fontSize: fs(th, small ? 15 : 16), textAlign: 'center' }}>{label}</Text>
    </Pressable>
  );
}

export function Card({ children, style, onPress, accent }: { children: ReactNode; style?: ViewStyle; onPress?: () => void; accent?: string }) {
  const th = useTheme();
  const base: ViewStyle = { backgroundColor: th.card, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: accent ?? th.border, gap: 6 };
  if (onPress) return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [base, { opacity: pressed ? 0.85 : 1 }, style]}>{children}</Pressable>;
  return <View style={[base, style]}>{children}</View>;
}

export function H({ children, size = 20 }: { children: ReactNode; size?: number }) {
  const th = useTheme();
  return <Text accessibilityRole="header" style={{ color: th.text, fontSize: fs(th, size), fontWeight: '800' }}>{children}</Text>;
}
export function P({ children, dim, size = 15, style }: { children: ReactNode; dim?: boolean; size?: number; style?: object }) {
  const th = useTheme();
  return <Text style={[{ color: dim ? th.sub : th.text, fontSize: fs(th, size), lineHeight: fs(th, size) * 1.4 }, style]}>{children}</Text>;
}
export function Pill({ label, color }: { label: string; color?: string }) {
  const th = useTheme();
  return <View style={{ backgroundColor: (color ?? th.accent) + '33', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, alignSelf: 'flex-start' }}><Text style={{ color: color ?? th.accent, fontSize: fs(th, 12), fontWeight: '700' }}>{label}</Text></View>;
}
export function Row({ children, gap = 8, wrap, style }: { children: ReactNode; gap?: number; wrap?: boolean; style?: ViewStyle }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap, flexWrap: wrap ? 'wrap' : 'nowrap' }, style]}>{children}</View>;
}

export function Bar({ value, label, inverted, color, delta }: { value: number; label?: string; inverted?: boolean; color?: string; delta?: number }) {
  const th = useTheme();
  const good = inverted ? 100 - value : value;
  const c = color ?? (good >= 60 ? th.accent2 : good >= 35 ? th.gold : th.bad);
  return (
    <View accessible accessibilityLabel={`${label ?? ''} ${value} sur 100`} style={{ gap: 3 }}>
      {label ? <Row style={{ justifyContent: 'space-between' }}>
        <Text style={{ color: th.sub, fontSize: fs(th, 12) }}>{label}</Text>
        <Text style={{ color: th.text, fontSize: fs(th, 12), fontWeight: '700' }}>{value}{delta ? <Text style={{ color: (inverted ? -delta : delta) > 0 ? th.good : th.bad }}>  {delta > 0 ? '+' : ''}{delta}</Text> : null}</Text>
      </Row> : null}
      <View style={{ height: 8, borderRadius: 4, backgroundColor: th.card2, overflow: 'hidden' }}><View style={{ width: `${Math.max(0, Math.min(100, value))}%`, height: 8, backgroundColor: c, borderRadius: 4 }} /></View>
    </View>
  );
}

export function Stars({ n }: { n: number }) {
  const th = useTheme();
  return <Text accessibilityLabel={`${n} étoiles sur 3`} style={{ color: th.gold, fontSize: fs(th, 18) }}>{'★'.repeat(n)}<Text style={{ color: th.border }}>{'★'.repeat(3 - n)}</Text></Text>;
}

export function IndicatorGrid({ ind, before, keys }: { ind: Indicators; before?: Indicators; keys?: IndicatorKey[] }) {
  return (
    <View style={{ gap: 8 }}>
      {(keys ?? INDICATOR_KEYS).map((k) => <Bar key={k} label={INDICATOR_LABELS[k]} value={ind[k]} inverted={isInverted(k)} delta={before ? ind[k] - before[k] : undefined} />)}
    </View>
  );
}

export function Pips({ n, total }: { n: number; total?: number }) {
  const th = useTheme();
  return <Text accessibilityLabel={`${n} unité(s) de temps`} style={{ color: th.gold, fontSize: fs(th, 13), fontWeight: '800' }}>{'◷'.repeat(Math.max(0, n))}{total ? <Text style={{ color: th.border }}>{'◷'.repeat(Math.max(0, total - n))}</Text> : null}</Text>;
}

export function Notice({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'warn' }) {
  const th = useTheme();
  return <View style={{ backgroundColor: (tone === 'warn' ? th.gold : th.accent2) + '22', borderLeftWidth: 3, borderLeftColor: tone === 'warn' ? th.gold : th.accent2, padding: 10, borderRadius: 8 }}><Text style={{ color: th.text, fontSize: fs(th, 12), lineHeight: fs(th, 17) }}>{children}</Text></View>;
}

export const styles = StyleSheet.create({ flex: { flex: 1 } });
