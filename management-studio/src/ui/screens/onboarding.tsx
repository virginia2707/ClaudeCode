import React, { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop, Path, Circle } from 'react-native-svg';
import { useStore } from '../../store/game-store';
import { Avatar } from '../avatar';
import { Btn, Card, H, Notice, P, Pill, Row, Screen, TopBar, useTheme, fs } from '../components';
import { PALETTE } from '../theme';
import { SECTORS } from '../../engine/text';
import { canUseSector, ENFORCE_PAYWALL } from '../../monetization/entitlements';
import type { Profile, SectorId } from '../../engine/types';
import { t } from '../../i18n';

// ------------------------------------------------------------------ 1. Lancement
export function SplashScreen() {
  const st = useStore();
  const th = useTheme();
  const has = !!st.game;
  return (
    <View style={{ flex: 1, backgroundColor: PALETTE.night }}>
      <Screen>
        <View style={{ alignItems: 'center', marginTop: 24, gap: 8 }}>
          <Svg width={220} height={140} viewBox="0 0 220 140" accessibilityLabel="Logo Management Studio (illustration originale)">
            <Defs><LinearGradient id="g" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={PALETTE.violet} /><Stop offset="1" stopColor={PALETTE.teal} /></LinearGradient></Defs>
            <Path d="M110 8 L196 56 L110 104 L24 56 Z" fill="url(#g)" />
            <Path d="M24 56 L24 80 L110 128 L110 104 Z" fill="#5B21B6" />
            <Path d="M196 56 L196 80 L110 128 L110 104 Z" fill="#0F766E" />
            <Rect x={90} y={40} width={40} height={30} rx={4} fill={PALETTE.offwhite} opacity={0.92} />
            <Circle cx={110} cy={52} r={6} fill={PALETTE.gold} />
            <Path d="M98 68 Q110 58 122 68" fill={PALETTE.gold} />
          </Svg>
          <Text style={{ color: PALETTE.gold, fontSize: 13, fontWeight: '800', letterSpacing: 3 }}>{t('app.brand').toUpperCase()}</Text>
          <Text accessibilityRole="header" style={{ color: PALETTE.offwhite, fontSize: 34, fontWeight: '900', textAlign: 'center' }}>{t('app.name')}</Text>
          <Text style={{ color: PALETTE.teal, fontSize: 16, fontWeight: '700' }}>{t('app.subtitle')}</Text>
          <Text style={{ color: '#A8B3C7', fontSize: 15, textAlign: 'center', marginTop: 6 }}>{t('app.slogan')}</Text>
        </View>
        <View style={{ gap: 10, marginTop: 24 }}>
          {has ? <Btn label={t('splash.continue')} onPress={() => st.reset('map')} /> : null}
          <Btn kind={has ? 'secondary' : 'primary'} label={t('splash.new')} onPress={() => st.go('intro')} />
          <Btn kind="ghost" label={t('splash.saves')} onPress={() => { void st.refreshSaves(); st.go('saves'); }} />
          <Btn kind="ghost" label={t('splash.settings')} onPress={() => st.go('settings')} />
        </View>
        <Text style={{ color: '#667085', fontSize: 12, textAlign: 'center', marginTop: 24 }}>{t('app.tagline')} · v0.1 MVP</Text>
        {!st.ready ? <Text style={{ color: th.sub, textAlign: 'center' }}>Chargement…</Text> : null}
      </Screen>
    </View>
  );
}

// ------------------------------------------------------------------ 2. Présentation interactive
const SLIDES = [
  { title: 'Vous êtes le manager', text: 'Vous débutez comme Manager trainee dans une entreprise fictive. Vos décisions ont des conséquences : certaines immédiates, d’autres plusieurs jours plus tard.' },
  { title: 'Une journée, des arbitrages', text: 'Chaque mission est une journée de travail : observer, enquêter, parler, décider. Le temps est limité — vous ne pourrez pas tout traiter. Priorisez, déléguez, arbitrez.' },
  { title: 'Des collaborateurs qui se souviennent', text: 'Chaque collaborateur a ses besoins, sa charge et sa mémoire. Une promesse non tenue se paie. Les comportements dépendent du contexte, jamais d’un stéréotype.' },
  { title: 'Apprendre en jouant', text: 'Réussir, échouer, recommencer. Après chaque journée : un débriefing avec vos décisions, les informations ignorées, des stratégies alternatives et des outils à pratiquer.' },
];

export function IntroScreen() {
  const st = useStore();
  const th = useTheme();
  const [i, setI] = useState(0);
  const [ok, setOk] = useState(false);
  const last = i === SLIDES.length;
  return (
    <View style={{ flex: 1, backgroundColor: th.bg }}>
      <TopBar title="Bienvenue" />
      <Screen>
        {!last ? (
          <Card accent={th.accent}>
            <Text style={{ color: th.gold, fontWeight: '800', fontSize: fs(th, 12) }}>ÉTAPE {i + 1} / {SLIDES.length}</Text>
            <H size={24}>{SLIDES[i].title}</H>
            <P>{SLIDES[i].text}</P>
          </Card>
        ) : (
          <Card accent={th.accent2}>
            <H size={22}>Vos données, votre contrôle</H>
            <P>• Tout reste sur votre appareil : aucune donnée personnelle n’est envoyée à un serveur dans cette version.</P>
            <P>• Vous pouvez exporter, supprimer vos sauvegardes et toutes vos données à tout moment (Paramètres).</P>
            <P>• Le coach en ligne (IA) est désactivé par défaut ; le jeu fonctionne entièrement hors connexion.</P>
            <Notice tone="warn">{t('disc.advice')}</Notice>
            <Notice>{t('disc.indicators')}</Notice>
            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: ok }} onPress={() => setOk(!ok)} style={{ flexDirection: 'row', gap: 10, alignItems: 'center', marginTop: 6 }}>
              <Text style={{ color: th.accent2, fontSize: 22 }}>{ok ? '☑' : '☐'}</Text>
              <Text style={{ color: th.text, flex: 1, fontSize: fs(th, 14) }}>J’ai compris ces informations et je souhaite commencer.</Text>
            </Pressable>
          </Card>
        )}
        <Row>{!last ? <Btn kind="ghost" label="Passer" onPress={() => setI(SLIDES.length)} /> : null}<View style={{ flex: 1 }} />
          {i > 0 ? <Btn kind="secondary" label="Précédent" onPress={() => setI(i - 1)} /> : null}
          {!last ? <Btn label={t('nav.continue')} onPress={() => setI(i + 1)} /> : <Btn label="Créer mon avatar" disabled={!ok} onPress={() => st.go('avatar')} />}
        </Row>
      </Screen>
    </View>
  );
}

// ------------------------------------------------------------------ 3. Avatar
const SKINS = ['#F0C8A8', '#E8B796', '#D9A988', '#C99A78', '#B98568', '#8D5A3C'];
const HAIRS = [['short', 'Court'], ['long', 'Long'], ['curly', 'Bouclé'], ['bun', 'Chignon']] as const;
const HAIR_COLORS = ['#1F1A17', '#3B2A20', '#8B5A2B', '#B8863B', '#6B6B6B', '#9B2C2C'];
const OUTFITS = [['#7C3AED', 'Violet'], ['#14B8A6', 'Turquoise'], ['#334155', 'Anthracite'], ['#F5B942', 'Doré'], ['#0EA5E9', 'Azur'], ['#EC4899', 'Rose']] as const;
const EXPERIENCE = [['none', 'Première expérience de management'], ['junior', 'Quelques années d’expérience'], ['confirmed', 'Expérience confirmée']] as const;
const GOALS = ['Gagner en confiance', 'Mieux communiquer', 'Gérer les conflits', 'Déléguer', 'Piloter la performance', 'Préparer une promotion'];

function Swatch({ color, on, onPress, label }: { color: string; on: boolean; onPress: () => void; label: string }) {
  const th = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on }} onPress={onPress} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: color, borderWidth: 3, borderColor: on ? th.gold : th.border }} />;
}

export function AvatarScreen() {
  const st = useStore();
  const th = useTheme();
  const d = st.draft;
  const [name, setName] = useState(d.name ?? '');
  const [skin, setSkin] = useState(d.avatar?.skin ?? SKINS[1]);
  const [hair, setHair] = useState(d.avatar?.hair ?? 'short');
  const [hairColor, setHairColor] = useState(d.avatar?.hairColor ?? HAIR_COLORS[1]);
  const [outfit, setOutfit] = useState(d.avatar?.outfit ?? OUTFITS[0][0]);
  const [glasses, setGlasses] = useState(d.avatar?.accessory === 'glasses');
  const [exp, setExp] = useState<Profile['experience']>(d.experience ?? 'junior');
  const [goals, setGoals] = useState<string[]>(d.goals ?? []);
  const valid = name.trim().length >= 2;
  return (
    <View style={{ flex: 1, backgroundColor: th.bg }}>
      <TopBar title="Votre avatar professionnel" />
      <Screen>
        <View style={{ alignItems: 'center' }}><Avatar size={120} emotion="happy" look={{ skin, hair, hairColor, outfit, accessory: glasses ? 'glasses' : 'none' }} /></View>
        <Text style={{ color: th.text, fontWeight: '700' }}>Prénom ou pseudonyme</Text>
        <TextInput accessibilityLabel="Prénom ou pseudonyme" value={name} onChangeText={setName} maxLength={20} placeholder="Ex. Alex" placeholderTextColor={th.sub}
          style={{ backgroundColor: th.card2, color: th.text, borderRadius: 10, padding: 12, borderWidth: 1, borderColor: th.border, fontSize: fs(th, 16) }} />
        <Text style={{ color: th.text, fontWeight: '700' }}>Apparence</Text>
        <Row wrap>{SKINS.map((c, i) => <Swatch key={c} color={c} on={skin === c} label={`Teint ${i + 1}`} onPress={() => setSkin(c)} />)}</Row>
        <Text style={{ color: th.text, fontWeight: '700' }}>Coiffure</Text>
        <Row wrap>{HAIRS.map(([id, l]) => <Btn key={id} small kind={hair === id ? 'primary' : 'secondary'} label={l} onPress={() => setHair(id)} />)}</Row>
        <Row wrap>{HAIR_COLORS.map((c, i) => <Swatch key={c} color={c} on={hairColor === c} label={`Couleur de cheveux ${i + 1}`} onPress={() => setHairColor(c)} />)}</Row>
        <Text style={{ color: th.text, fontWeight: '700' }}>Tenue professionnelle</Text>
        <Row wrap>{OUTFITS.map(([c, l]) => <Swatch key={c} color={c} on={outfit === c} label={`Tenue ${l}`} onPress={() => setOutfit(c)} />)}</Row>
        <Text style={{ color: th.text, fontWeight: '700' }}>Accessoires</Text>
        <Row><Btn small kind={glasses ? 'primary' : 'secondary'} label={glasses ? 'Lunettes : oui' : 'Lunettes : non'} onPress={() => setGlasses(!glasses)} /></Row>
        <Text style={{ color: th.text, fontWeight: '700' }}>Niveau d’expérience</Text>
        {EXPERIENCE.map(([id, l]) => <Btn key={id} small kind={exp === id ? 'primary' : 'secondary'} label={l} onPress={() => setExp(id)} />)}
        <Text style={{ color: th.text, fontWeight: '700' }}>Objectifs de progression (au choix)</Text>
        <Row wrap>{GOALS.map((g) => <Btn key={g} small kind={goals.includes(g) ? 'primary' : 'secondary'} label={g} onPress={() => setGoals((x) => (x.includes(g) ? x.filter((y) => y !== g) : [...x, g]))} />)}</Row>
        <Btn label="Choisir mon secteur" disabled={!valid} onPress={() => {
          st.setDraft({ name: name.trim(), avatar: { skin, hair, hairColor, outfit, accessory: glasses ? 'glasses' : 'none' }, experience: exp, goals });
          st.go('sector');
        }} />
        {!valid ? <P dim size={12}>Saisissez au moins 2 caractères.</P> : null}
      </Screen>
    </View>
  );
}

// ------------------------------------------------------------------ 4. Secteur
export function SectorScreen() {
  const st = useStore();
  const th = useTheme();
  const [sector, setSector] = useState<SectorId>('commerce');
  const create = () => {
    const d = st.draft;
    st.createCareer({ name: d.name ?? 'Alex', avatar: d.avatar ?? { skin: SKINS[1], hair: 'short', hairColor: HAIR_COLORS[1], outfit: OUTFITS[0][0], accessory: 'none' }, experience: d.experience ?? 'junior', goals: d.goals ?? [], sector });
    st.reset('map');
  };
  return (
    <View style={{ flex: 1, backgroundColor: th.bg }}>
      <TopBar title="Votre secteur professionnel" />
      <Screen>
        <P dim>Le secteur adapte le vocabulaire, les {`{clients}`} et les situations rencontrées. Les rôles et les personnages restent les mêmes dans cette version.</P>
        {SECTORS.map((s) => {
          const ok = canUseSector({ premium: false }, s.id, ENFORCE_PAYWALL);
          return (
            <Card key={s.id} accent={sector === s.id ? th.accent : undefined} onPress={() => ok && setSector(s.id)} style={{ opacity: ok ? 1 : 0.55 }}>
              <Row style={{ justifyContent: 'space-between' }}><Text style={{ color: th.text, fontWeight: '800', fontSize: fs(th, 16) }}>{s.label}</Text>{s.free ? <Pill label="Gratuit" color={th.accent2} /> : <Pill label={ok ? 'Premium' : 'Premium · verrouillé'} color={th.gold} />}</Row>
              <P dim size={13}>{s.tagline}</P>
            </Card>
          );
        })}
        <Btn label="Entrer dans l’entreprise" onPress={create} />
      </Screen>
    </View>
  );
}
