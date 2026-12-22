import React, { useEffect } from 'react';
import { Modal, Text, View } from 'react-native';
import { useStore } from '../store/game-store';
import { Btn, Card, H, P, Pill, Row, useRender, useTheme, fs } from './components';
import { INDICATOR_LABELS } from '../engine/indicators';
import type { RoomId, ToolId } from '../engine/types';
import { SplashScreen, IntroScreen, AvatarScreen, SectorScreen } from './screens/onboarding';
import { MapScreen, RoomScreen, MissionIntroScreen, MissionsScreen } from './screens/world';
import { DialogueScreen, DecisionScreen, AssignScreen, MailScreen, TeamScreen, PlannerScreen } from './screens/play';
import { ReportScreen, DebriefScreen, SkillsScreen } from './screens/results';
import { ToolboxScreen, ResourceScreen, CoachScreen, ShopScreen, SettingsScreen, SavesScreen } from './screens/meta';
import { ToolScreen } from './screens/tools';

function FeedbackModal() {
  const st = useStore();
  const th = useTheme();
  const render = useRender();
  const fb = st.feedback[0];
  if (!fb) return null;
  const names = (id: string) => st.content.npcs[id]?.name.split(' ')[0] ?? id;
  const dl = fb.deltas ? Object.entries(fb.deltas) : [];
  const nl = fb.npcDeltas ? Object.entries(fb.npcDeltas) : [];
  return (
    <Modal transparent animationType={st.game?.settings.reduceMotion ? 'none' : 'fade'} onRequestClose={st.dismissFeedback}>
      <View style={{ flex: 1, backgroundColor: '#000A', justifyContent: 'center', padding: 16 }}>
        <Card accent={th.accent} style={{ maxWidth: 560, width: '100%', alignSelf: 'center' }}>
          <H size={18}>{render(fb.title)}</H>
          {fb.lines.map((l, i) => <P key={i}>{render(l)}</P>)}
          {fb.notifications.map((n, i) => <Card key={i} accent={th.gold}><Text style={{ color: th.gold, fontWeight: '800' }}>🔔 {n.title}</Text><P>{render(n.text)}</P></Card>)}
          {dl.length ? <Row wrap>{dl.map(([k, v]) => <Pill key={k} label={`${INDICATOR_LABELS[k as keyof typeof INDICATOR_LABELS]} ${(v as number) > 0 ? '+' : ''}${v}`} color={((k === 'workload' ? -(v as number) : (v as number)) > 0) ? th.good : th.bad} />)}</Row> : null}
          {nl.length ? <P dim size={12}>{nl.map(([id, d]) => `${names(id)} : ${Object.entries(d).map(([s, v]) => `${s === 'trust' ? 'confiance' : s === 'motivation' ? 'motivation' : s === 'satisfaction' ? 'satisfaction' : 'charge'} ${(v as number) > 0 ? '+' : ''}${v}`).join(', ')}`).join(' · ')}</P> : null}
          <Btn label="OK" onPress={st.dismissFeedback} />
        </Card>
      </View>
    </Modal>
  );
}

export function Router() {
  const st = useStore();
  const th = useTheme();
  useEffect(() => { void st.boot(); }, []);
  const cur = st.nav[st.nav.length - 1];
  const p = cur.params ?? {};
  let body: React.ReactNode;
  switch (cur.name) {
    case 'splash': body = <SplashScreen />; break;
    case 'intro': body = <IntroScreen />; break;
    case 'avatar': body = <AvatarScreen />; break;
    case 'sector': body = <SectorScreen />; break;
    case 'map': body = <MapScreen />; break;
    case 'office': body = <RoomScreen room="office" />; break;
    case 'room': body = <RoomScreen room={(p.room ?? 'openspace') as RoomId} />; break;
    case 'mission_intro': body = <MissionIntroScreen id={p.id ?? ''} />; break;
    case 'missions': body = <MissionsScreen />; break;
    case 'dialogue': body = <DialogueScreen />; break;
    case 'decision': body = <DecisionScreen actionId={p.id ?? ''} />; break;
    case 'assign': body = <AssignScreen actionId={p.id ?? ''} />; break;
    case 'tool': body = <ToolScreen key={`${p.tool}-${p.id}`} tool={(p.tool ?? 'smart') as ToolId} actionId={p.id} />; break;
    case 'mail': body = <MailScreen />; break;
    case 'team': body = <TeamScreen />; break;
    case 'planner': body = <PlannerScreen />; break;
    case 'report': body = <ReportScreen />; break;
    case 'debrief': body = <DebriefScreen />; break;
    case 'skills': body = <SkillsScreen />; break;
    case 'toolbox': body = <ToolboxScreen />; break;
    case 'resource': body = <ResourceScreen id={p.id ?? ''} />; break;
    case 'coach': body = <CoachScreen />; break;
    case 'shop': body = <ShopScreen />; break;
    case 'settings': body = <SettingsScreen />; break;
    case 'saves': body = <SavesScreen />; break;
  }
  return (
    <View style={{ flex: 1, backgroundColor: th.bg }}>
      {body}
      <FeedbackModal />
      {st.error ? (
        <View style={{ position: 'absolute', bottom: 16, left: 16, right: 16, backgroundColor: th.card, borderColor: th.bad, borderWidth: 1, padding: 12, borderRadius: 12 }} accessibilityLiveRegion="polite">
          <Text style={{ color: th.text, fontSize: fs(th, 14) }}>{st.error}</Text>
          <Btn small kind="ghost" label="Fermer" onPress={() => useStore.setState({ error: null })} />
        </View>
      ) : null}
    </View>
  );
}
