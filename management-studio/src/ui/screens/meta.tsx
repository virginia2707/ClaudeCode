import React, { useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { useStore } from '../../store/game-store';
import { Btn, Card, H, Notice, P, Pill, Row, Screen, TopBar, useTheme, fs } from '../components';
import { TOOLS, toolInfo } from '../tool-info';
import { RuleBasedCoach, type CoachIntent, type CoachReply } from '../../ai/coach';
import { PLANS, ENFORCE_PAYWALL } from '../../monetization/entitlements';
import { SECTORS } from '../../engine/text';
import { coverage, type Locale } from '../../i18n';
import { SLOT_IDS, type SlotId } from '../../save/save-manager';
import { t } from '../../i18n';

// ------------------------------------------------------------------ 16. Boîte à outils
export function ToolboxScreen() {
  const st = useStore();
  const th = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: th.bg }}>
      <TopBar title="Boîte à outils" />
      <Screen>
        <P dim>Chaque outil a une explication, un exemple et une version interactive avec export. Vous pouvez aussi les utiliser pendant les missions.</P>
        {TOOLS.map((tl) => (
          <Card key={tl.id} onPress={tl.ready ? () => st.go('tool', { tool: tl.id }) : undefined} style={{ opacity: tl.ready ? 1 : 0.55 }}>
            <Row style={{ justifyContent: 'space-between' }}><Text style={{ color: th.text, fontWeight: '800', fontSize: fs(th, 16) }}>{tl.name}</Text>{tl.ready ? <Pill label={`Utilisé ${st.game?.toolsUsed[tl.id] ?? 0}×`} color={th.accent2} /> : <Pill label="À venir" color={th.sub} />}</Row>
            <P dim size={13}>{tl.summary}</P>
          </Card>
        ))}
        <H size={16}>Fiches pratiques</H>
        {Object.values(st.content.resources).map((r) => (
          <Card key={r.id} onPress={() => st.go('resource', { id: r.id })}><Text style={{ color: th.text, fontWeight: '700', fontSize: fs(th, 15) }}>{r.title}</Text><P dim size={13}>{r.summary}</P></Card>
        ))}
      </Screen>
    </View>
  );
}

export function ResourceScreen({ id }: { id: string }) {
  const st = useStore();
  const th = useTheme();
  const r = st.content.resources[id];
  if (!r) return null;
  const tool = r.toolId ? toolInfo(r.toolId) : undefined;
  return (
    <View style={{ flex: 1, backgroundColor: th.bg }}>
      <TopBar title={r.title} />
      <Screen>
        <Pill label={r.kind === 'fiche' ? 'Fiche pratique' : 'Méthode'} />
        <P>{r.summary}</P>
        <Card>{r.steps.map((s, i) => <P key={i}>{i + 1}. {s}</P>)}</Card>
        {tool?.ready ? <Btn label={`Essayer l’outil : ${tool.name}`} onPress={() => st.go('tool', { tool: tool.id })} /> : null}
        <Notice>{t('disc.advice')}</Notice>
      </Screen>
    </View>
  );
}

// ------------------------------------------------------------------ 17. Coach virtuel
const coach = new RuleBasedCoach();
export function CoachScreen() {
  const st = useStore();
  const th = useTheme();
  const g = st.game;
  const [msgs, setMsgs] = useState<{ from: 'coach' | 'me'; text: string; reply?: CoachReply }[]>([{ from: 'coach', text: 'Bonjour ! Je suis votre coach hors ligne (règles du jeu, sans IA générative). Que voulez-vous explorer ?' }]);
  if (!g) return null;
  const ask = async (intent: CoachIntent, label: string) => {
    const reply = await coach.reply(intent, g, st.content);
    setMsgs((m) => [...m, { from: 'me', text: label }, { from: 'coach', text: reply.message, reply }]);
  };
  return (
    <View style={{ flex: 1, backgroundColor: th.bg }}>
      <TopBar title="Coach virtuel" />
      <Screen>
        <Notice>Mode hors ligne : réponses fondées sur vos résultats dans le jeu. Le coach IA conversationnel (réponses libres) est prévu en phase 3 : il passera par un serveur sécurisé, sans clé dans l’application, et ne pourra jamais modifier vos scores.</Notice>
        {msgs.map((m, i) => (
          <View key={i} style={{ alignSelf: m.from === 'me' ? 'flex-end' : 'flex-start', maxWidth: '92%', gap: 6 }}>
            <View style={{ backgroundColor: m.from === 'me' ? th.accent + '55' : th.card, borderRadius: 14, padding: 12, borderWidth: 1, borderColor: th.border }}><Text style={{ color: th.text, fontSize: fs(th, 14), lineHeight: fs(th, 20) }}>{m.text}</Text></View>
            {m.reply?.suggestions.map((s, k) => (
              <Btn key={k} small kind="secondary" label={s.kind === 'mission' ? `Mission : ${st.content.missions[s.id].title}` : s.kind === 'tool' ? `Outil : ${toolInfo(s.id as never)?.name ?? s.id}` : `Fiche : ${st.content.resources[s.id].title}`}
                onPress={() => s.kind === 'mission' ? st.go('missions') : s.kind === 'tool' ? st.go('tool', { tool: s.id }) : st.go('resource', { id: s.id })} />
            ))}
          </View>
        ))}
        <Row wrap>
          <Btn small label="Expliquer ma dernière mission" onPress={() => ask('explain_last', 'Explique ma dernière mission')} />
          <Btn small label="Que travailler ?" onPress={() => ask('weakness', 'Quelles compétences travailler ?')} />
          <Btn small label="Prochaine mission" onPress={() => ask('recommend', 'Quelle mission jouer ensuite ?')} />
          <Btn small label="Mes outils" onPress={() => ask('tools', 'Quels outils utiliser ?')} />
        </Row>
      </Screen>
    </View>
  );
}

// ------------------------------------------------------------------ 18. Boutique et abonnements
export function ShopScreen() {
  const st = useStore();
  const th = useTheme();
  const g = st.game;
  return (
    <View style={{ flex: 1, backgroundColor: th.bg }}>
      <TopBar title="Boutique et abonnements" />
      <Screen>
        <Notice tone="warn">Version MVP : aucun paiement réel n’est branché. Tous les contenus sont accessibles. {ENFORCE_PAYWALL ? '' : 'Le verrouillage Premium est désactivé (voir entitlements.ts).'}</Notice>
        {PLANS.map((p) => (
          <Card key={p.id} accent={p.id === 'premium' ? th.gold : undefined}>
            <Row style={{ justifyContent: 'space-between' }}><H size={18}>{p.name}</H><Pill label={p.price} color={th.gold} /></Row>
            {p.features.map((f, i) => <P key={i} size={13}>✔ {f}</P>)}
          </Card>
        ))}
        <Card>
          <H size={16}>Éthique de la monétisation</H>
          <P size={13}>Pas de « pay-to-win », pas de récompense aléatoire payante, pas de pression à l’achat. Le coach IA aura un quota clairement affiché.</P>
        </Card>
        {g ? <Card><H size={16}>Mode test (développeur)</H><P dim size={13}>Simule le statut Premium pour tester le verrouillage. N’achète rien.</P><Btn kind={g.premium ? 'primary' : 'secondary'} label={g.premium ? 'Premium simulé : activé' : 'Premium simulé : désactivé'} onPress={() => st.setPremium(!g.premium)} /></Card> : null}
        <Card><H size={16}>Secteurs professionnels</H>{SECTORS.map((s) => <P key={s.id} size={13}>{s.free ? '🆓' : '⭐'} {s.label}</P>)}</Card>
      </Screen>
    </View>
  );
}

// ------------------------------------------------------------------ 19. Paramètres
export function SettingsScreen() {
  const st = useStore();
  const th = useTheme();
  const g = st.game;
  const [confirm, setConfirm] = useState(false);
  const cov = coverage();
  const Toggle = ({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) => (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: on }} onPress={onPress} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8 }}>
      <Text style={{ color: th.text, fontSize: fs(th, 15) }}>{label}</Text><Text style={{ color: on ? th.accent2 : th.sub, fontWeight: '800' }}>{on ? 'OUI' : 'NON'}</Text>
    </Pressable>
  );
  return (
    <View style={{ flex: 1, backgroundColor: th.bg }}>
      <TopBar title={t('settings.title')} />
      <Screen>
        {!g ? <Notice>Créez d’abord une carrière pour modifier les paramètres de jeu.</Notice> : (
          <Card>
            <Toggle label={`${t('settings.theme')} : ${g.settings.theme === 'dark' ? 'sombre' : 'clair'}`} on={g.settings.theme === 'dark'} onPress={() => st.setSettings({ theme: g.settings.theme === 'dark' ? 'light' : 'dark' })} />
            <Toggle label={t('settings.sound')} on={g.settings.sound} onPress={() => st.setSettings({ sound: !g.settings.sound })} />
            <Toggle label={t('settings.motion')} on={g.settings.reduceMotion} onPress={() => st.setSettings({ reduceMotion: !g.settings.reduceMotion })} />
            <P dim size={12}>Aucun son ni animation de transition n’est encore inclus dans ce MVP : ces réglages sont enregistrés pour les prochaines versions.</P>
            <Text style={{ color: th.text, fontWeight: '700', marginTop: 8 }}>{t('settings.textsize')}</Text>
            <Row>{([1, 1.15, 1.3] as const).map((s) => <Btn key={s} small kind={g.settings.textScale === s ? 'primary' : 'secondary'} label={`${Math.round(s * 100)} %`} onPress={() => st.setSettings({ textScale: s })} />)}</Row>
            <Text style={{ color: th.text, fontWeight: '700', marginTop: 8 }}>{t('settings.language')}</Text>
            <Row wrap>{(['fr', 'en', 'es', 'it'] as Locale[]).map((l) => <Btn key={l} small kind={g.settings.locale === l ? 'primary' : 'secondary'} label={`${l.toUpperCase()} · ${cov[l]} %`} onPress={() => st.setSettings({ locale: l })} />)}</Row>
            <P dim size={12}>Seul le français est complet ; les autres langues sont préparées (repli automatique sur le français).</P>
          </Card>
        )}
        <Card>
          <H size={16}>Confidentialité</H>
          <P size={13}>Toutes les données restent sur cet appareil. Aucun compte, aucune publicité, aucun suivi dans cette version.</P>
          <Btn kind="secondary" label="Gérer mes sauvegardes" onPress={() => st.go('saves')} />
          {!confirm ? <Btn kind="danger" label={t('settings.delete')} onPress={() => setConfirm(true)} /> : (
            <>
              <Notice tone="warn">Cette action supprime définitivement la carrière et toutes les sauvegardes locales.</Notice>
              <Btn kind="danger" label="Oui, tout supprimer" onPress={async () => { await st.deleteEverything(); setConfirm(false); }} />
              <Btn kind="ghost" label="Annuler" onPress={() => setConfirm(false)} />
            </>
          )}
        </Card>
        <Card><H size={16}>À propos</H><P size={13}>Management Studio — The Leadership Simulator · Vibizlab · version MVP 0.1.</P><P dim size={12}>{t('disc.advice')}</P><P dim size={12}>{t('disc.indicators')}</P></Card>
      </Screen>
    </View>
  );
}

// ------------------------------------------------------------------ 20. Gestion des sauvegardes
export function SavesScreen() {
  const st = useStore();
  const th = useTheme();
  const [text, setText] = useState('');
  const [msg, setMsg] = useState('');
  useEffect(() => { void st.refreshSaves(); }, []);
  const label = (id: SlotId) => (id === 'auto' ? 'Sauvegarde automatique' : `Emplacement ${id.replace('slot', '')}`);
  return (
    <View style={{ flex: 1, backgroundColor: th.bg }}>
      <TopBar title="Gestion des sauvegardes" />
      <Screen>
        {msg ? <Notice>{msg}</Notice> : null}
        {st.error ? <Notice tone="warn">{st.error}</Notice> : null}
        {SLOT_IDS.map((id) => {
          const meta = st.saves.find((s) => s.id === id);
          return (
            <Card key={id}>
              <Text style={{ color: th.text, fontWeight: '800', fontSize: fs(th, 15) }}>{label(id)}</Text>
              {meta ? <P dim size={13}>{meta.name} · jour {meta.day} · {meta.xp} XP · {new Date(meta.savedAt).toLocaleString('fr-FR')}</P> : <P dim size={13}>Vide</P>}
              <Row wrap>
                {id !== 'auto' ? <Btn small label="Enregistrer ici" disabled={!st.game} onPress={async () => { await st.saveSlot(id); setMsg(`Partie enregistrée (${label(id)}).`); }} /> : null}
                <Btn small kind="secondary" label="Charger" disabled={!meta} onPress={async () => { const ok = await st.loadSlot(id); if (ok) { setMsg('Partie chargée.'); st.reset('map'); } }} />
                <Btn small kind="secondary" label="Exporter" disabled={!meta} onPress={async () => { setText((await st.exportSlot(id)) ?? ''); setMsg('Texte d’export ci-dessous : copiez-le pour le conserver.'); }} />
                <Btn small kind="danger" label="Supprimer" disabled={!meta} onPress={async () => { await st.deleteSlot(id); setMsg(`${label(id)} supprimé.`); }} />
              </Row>
            </Card>
          );
        })}
        <Card>
          <H size={16}>Export / import (texte)</H>
          <TextInput accessibilityLabel="Texte de sauvegarde" value={text} onChangeText={setText} multiline numberOfLines={4} placeholder="Collez ici une sauvegarde exportée" placeholderTextColor={th.sub}
            style={{ minHeight: 80, backgroundColor: th.card2, color: th.text, borderRadius: 10, padding: 10, borderWidth: 1, borderColor: th.border, fontSize: fs(th, 12) }} />
          <Btn small label="Importer dans l’emplacement 3" disabled={!text} onPress={async () => { const ok = await st.importSlot('slot3', text); setMsg(ok ? 'Import réussi (emplacement 3). Chargez-le ensuite.' : 'Import refusé : le texte est invalide ou corrompu.'); }} />
        </Card>
      </Screen>
    </View>
  );
}
