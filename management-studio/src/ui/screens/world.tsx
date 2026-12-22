import React from 'react';
import { Text, View, Pressable } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useStore, type ScreenName } from '../../store/game-store';
import { Avatar } from '../avatar';
import { Btn, Card, H, IndicatorGrid, Notice, P, Pill, Pips, Row, Screen, Stars, TopBar, useRender, useTheme, fs } from '../components';
import { GRADES } from '../../engine/career';
import { INDICATOR_DISCLAIMER } from '../../engine/indicators';
import { actionAvailability, canFinish } from '../../engine/game';
import { ROOM_META, npcRoom, roomActions } from '../helpers';
import { ROOM_IDS, type Action, type RoomId } from '../../engine/types';
import { moodOf } from '../../engine/npc';
import { recommendMission } from '../../ai/coach';

/** Bloc isométrique vectoriel (2,5D) — décor temporaire original. */
function IsoBlock({ color, size = 72 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size * 0.8} viewBox="0 0 100 80">
      <Path d="M50 4 L96 28 L50 52 L4 28 Z" fill={color} />
      <Path d="M4 28 L4 46 L50 70 L50 52 Z" fill={color} opacity={0.65} />
      <Path d="M96 28 L96 46 L50 70 L50 52 Z" fill={color} opacity={0.4} />
      <Path d="M30 28 L50 18 L70 28 L50 38 Z" fill="#ffffff" opacity={0.25} />
    </Svg>
  );
}

export function TimeHeader() {
  const st = useStore();
  const th = useTheme();
  const g = st.active();
  const run = g?.run;
  if (!g) return null;
  const m = run ? st.content.missions[run.missionId] : undefined;
  return (
    <Row style={{ justifyContent: 'space-between' }}>
      <Text style={{ color: th.sub, fontSize: fs(th, 12), fontWeight: '700' }}>JOUR {g.day} · {GRADES[g.grade].name.toUpperCase()}</Text>
      {run && m ? <Row gap={6}><Text style={{ color: th.sub, fontSize: fs(th, 12) }}>Temps</Text><Pips n={run.timeLeft} total={m.time} /></Row> : null}
    </Row>
  );
}

// ------------------------------------------------------------------ 5. Carte interactive de l'entreprise
export function MapScreen() {
  const st = useStore();
  const th = useTheme();
  const g = st.active();
  if (!g) return <View style={{ flex: 1, backgroundColor: th.bg }}><Screen><P>Aucune partie.</P><Btn label="Accueil" onPress={() => st.reset('splash')} /></Screen></View>;
  const run = g.run;
  const mission = run ? st.content.missions[run.missionId] : undefined;
  const next = recommendMission(g, st.content);
  const nextM = next ? st.content.missions[next] : undefined;
  const rooms = ROOM_IDS;
  return (
    <View style={{ flex: 1, backgroundColor: th.bg }}>
      <TopBar title={`Entreprise — ${g.profile.name}`} right={<Btn small kind="ghost" label="☰" a11y="Menu" onPress={() => st.go('missions')} />} />
      <Screen>
        <TimeHeader />
        {mission && run ? (
          <Card accent={th.accent}>
            <Text style={{ color: th.gold, fontWeight: '800', fontSize: fs(th, 12) }}>MISSION EN COURS</Text>
            <H size={18}>{mission.title}</H>
            {mission.dayGoals.map((d, i) => <P key={i} dim size={13}>◦ {d}</P>)}
            {run.pendingNotifications.length ? <Pill label="Nouvelle notification" color={th.gold} /> : null}
          </Card>
        ) : nextM ? (
          <Card accent={th.accent2}>
            <Text style={{ color: th.accent2, fontWeight: '800', fontSize: fs(th, 12) }}>PROCHAINE JOURNÉE</Text>
            <H size={18}>{nextM.title}</H>
            <P dim size={13}>{nextM.context.slice(0, 120)}…</P>
            <Btn label={g.completed[next!] ? 'Rejouer' : 'Commencer la journée'} onPress={() => { if (st.startMissionById(next!, !!g.completed[next!])) st.go('mission_intro', { id: next }); }} />
          </Card>
        ) : null}
        <H size={16}>Plan de l’entreprise</H>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {rooms.map((r) => {
            const meta = ROOM_META[r];
            const acts = mission ? roomActions(g, mission, r) : [];
            const mails = r === 'office' && mission ? mission.actions.filter((a) => a.email && !run!.done.includes(a.id)).length : 0;
            const open = acts.filter((x) => x.av.ok).length + mails;
            const here = Object.keys(g.npcs).filter((id) => npcRoom(id, mission) === r);
            return (
              <Pressable key={r} accessibilityRole="button" accessibilityLabel={`${meta.label}${open ? `, ${open} action(s) disponible(s)` : ''}`} onPress={() => st.go(r === 'office' ? 'office' : 'room', { room: r })}
                style={({ pressed }) => ({ flexBasis: '47%', flexGrow: 1, backgroundColor: th.card, borderRadius: 16, borderWidth: 1, borderColor: open ? meta.color : th.border, padding: 10, alignItems: 'center', opacity: pressed ? 0.85 : 1 })}>
                <IsoBlock color={meta.color} />
                <Text style={{ color: th.text, fontWeight: '800', fontSize: fs(th, 14), textAlign: 'center' }}>{meta.label}</Text>
                <Row gap={2} style={{ minHeight: 30, marginTop: 4 }}>{here.slice(0, 4).map((id) => <Avatar key={id} look={st.content.npcs[id].look} emotion={moodOf(g.npcs[id])} size={26} />)}</Row>
                {open ? <View style={{ marginTop: 4 }}><Pill label={`${open} à faire`} color={meta.color} /></View> : <P dim size={11}>—</P>}
              </Pressable>
            );
          })}
        </View>
        {run ? <Btn label="Terminer la journée" kind="gold" disabled={!canFinish(g)} onPress={() => { const r = st.finishDay(); if (r) st.replace('report'); }} /> : null}
        {run?.timeLeft === 0 ? <Notice tone="warn">Votre temps est écoulé : terminez la journée pour voir les conséquences.</Notice> : null}
        <H size={16}>Raccourcis</H>
        <Row wrap>
          {([['mail', '✉ Messagerie'], ['team', '👥 Équipe'], ['planner', '🗓 Planning'], ['missions', '🗺 Missions'], ['skills', '📊 Compétences'], ['toolbox', '🧰 Outils'], ['coach', '🎓 Coach'], ['shop', '⭐ Premium'], ['saves', '💾 Sauvegardes'], ['settings', '⚙ Paramètres']] as [ScreenName, string][]).map(([n, l]) => (
            <Btn key={n} small kind="secondary" label={l} onPress={() => st.go(n)} />
          ))}
        </Row>
        <Notice>{INDICATOR_DISCLAIMER}</Notice>
      </Screen>
    </View>
  );
}

// ------------------------------------------------------------------ 6. Bureau du manager + salles
export function RoomScreen({ room }: { room: RoomId }) {
  const st = useStore();
  const th = useTheme();
  const render = useRender();
  const g = st.active();
  if (!g) return null;
  const meta = ROOM_META[room];
  const run = g.run;
  const mission = run ? st.content.missions[run.missionId] : undefined;
  const list = mission ? roomActions(g, mission, room) : [];

  const open = (a: Action) => {
    if (a.kind === 'investigate') st.act(a.id);
    else if (a.kind === 'talk') { const r = st.act(a.id); if (r.dialogue) st.go('dialogue'); }
    else if (a.kind === 'decision') st.go('decision', { id: a.id });
    else if (a.kind === 'assign') st.go('assign', { id: a.id });
    else if (a.kind === 'tool' && a.tool) st.go('tool', { tool: a.tool.id, id: a.id });
  };
  const KIND: Record<string, string> = { investigate: '🔎 Enquêter', talk: '💬 Converser', decision: '⚖ Décider', assign: '🧩 Répartir', tool: '🧰 Outil' };

  const unread = mission && run ? mission.actions.filter((a) => a.email && !run.done.includes(a.id)).length : 0;
  const shortcuts: Partial<Record<RoomId, [ScreenName, string][]>> = {
    office: [['mail', unread ? `Messagerie (${unread} non lu${unread > 1 ? 's' : ''})` : 'Messagerie'], ['team', 'Dossiers des collaborateurs'], ['planner', 'Planning'], ['skills', 'Mes compétences']],
    openspace: [['team', 'Tableau de bord de l’équipe']],
    meeting: [['planner', 'Planning de la journée']],
    hr: [['team', 'Dossiers et développement des collaborateurs']],
    direction: [['skills', 'Carrière et compétences'], ['missions', 'Carte des missions']],
    training: [['toolbox', 'Boîte à outils'], ['coach', 'Coach virtuel']],
  };
  const here = Object.keys(g.npcs).filter((id) => npcRoom(id, mission) === room);

  return (
    <View style={{ flex: 1, backgroundColor: th.bg }}>
      <TopBar title={meta.label} right={run ? <Pips n={run.timeLeft} /> : undefined} />
      <Screen>
        <Card accent={meta.color}><Row gap={12}><IsoBlock color={meta.color} size={64} /><View style={{ flex: 1 }}><P>{meta.blurb}</P></View></Row></Card>
        {room === 'office' ? (
          <>
            <Card><H size={16}>Objectifs de la journée</H>{mission ? mission.dayGoals.map((d, i) => <P key={i}>◦ {render(d)}</P>) : <P dim>Aucune mission en cours.</P>}</Card>
            <Card><H size={16}>Indicateurs de l’équipe</H><IndicatorGrid ind={g.indicators} before={run?.startIndicators} /><P dim size={11}>{INDICATOR_DISCLAIMER}</P></Card>
            {mission ? <Card><H size={16}>Décisions en attente</H>{list.filter((x) => x.action.kind === 'decision' && x.av.ok).length ? list.filter((x) => x.action.kind === 'decision' && x.av.ok).map((x) => <P key={x.action.id}>• {render(x.action.label)}</P>) : <P dim>Rien d’urgent dans cette pièce.</P>}</Card> : null}
          </>
        ) : null}
        {here.length ? <Row gap={8} wrap>{here.map((id) => <Row key={id} gap={4}><Avatar look={st.content.npcs[id].look} emotion={moodOf(g.npcs[id])} size={36} /><P size={12} dim>{st.content.npcs[id].name.split(' ')[0]}</P></Row>)}</Row> : null}
        {(shortcuts[room] ?? []).map(([n, l]) => <Btn key={n} kind="secondary" label={l} onPress={() => st.go(n)} />)}
        {room === 'break' ? <Card><H size={16}>Relations observées</H>{Object.entries(st.content.npcs).slice(0, 3).map(([id, def]) => <P key={id} size={13}>{def.name.split(' ')[0]} : {Object.entries(g.npcs[id].relations).filter(([, v]) => Math.abs(v) >= 25 || v < 0).map(([o, v]) => `${st.content.npcs[o].name.split(' ')[0]} ${v > 0 ? '+' : ''}${v}`).join(' · ') || '—'}</P>)}<P dim size={11}>Les relations évoluent selon vos décisions (par ex. une médiation réussie).</P></Card> : null}
        {mission ? (
          <>
            <H size={16}>Dans cette pièce</H>
            {list.length === 0 ? <P dim>Rien à faire ici pour cette mission.</P> : null}
            {list.map(({ action: a, av }) => (
              <Card key={a.id} accent={av.ok ? meta.color : undefined} onPress={av.ok ? () => open(a) : undefined} style={{ opacity: av.ok ? 1 : 0.5 }}>
                <Row style={{ justifyContent: 'space-between' }}><Text style={{ color: th.sub, fontSize: fs(th, 12), fontWeight: '700' }}>{KIND[a.kind]}</Text><Pips n={a.cost} /></Row>
                <P>{render(a.label)}</P>
                {!av.ok ? <P dim size={12}>{render(av.reason)}</P> : null}
              </Card>
            ))}
          </>
        ) : <Notice>Aucune mission en cours. Lancez une journée depuis la carte des missions pour interagir ici.</Notice>}
        {run ? <Btn label="Retour à la carte" kind="secondary" onPress={() => st.reset('map')} /> : null}
      </Screen>
    </View>
  );
}

// ------------------------------------------------------------------ Introduction visuelle d'une mission
export function MissionIntroScreen({ id }: { id: string }) {
  const st = useStore();
  const th = useTheme();
  const render = useRender();
  const g = st.active();
  const m = st.content.missions[id];
  if (!g || !m) return null;
  const brief = g.run?.briefing ?? [];
  return (
    <View style={{ flex: 1, backgroundColor: th.bg }}>
      <TopBar title={`Monde ${m.world} · Mission ${m.order}`} onBack={() => { if (g.run?.replay) st.abandonReplay(); st.back(); }} />
      <Screen>
        <Card accent={ROOM_META[m.intro.scene].color}>
          <Row gap={12}><IsoBlock color={ROOM_META[m.intro.scene].color} size={72} /><View style={{ flex: 1 }}><H size={20}>{m.title}</H><Row><Pill label={`Difficulté ${m.difficulty}/3`} color={th.gold} />{m.finale ? <Pill label="Mission finale" color={th.accent} /> : null}</Row></View></Row>
          {m.intro.lines.map((l, i) => <P key={i} style={{ fontStyle: 'italic' }}>{render(l)}</P>)}
        </Card>
        {brief.length ? (
          <Card accent={th.gold}>
            <H size={16}>Ce matin…</H>
            {brief.map((b, i) => <P key={i}>🔔 {render(b.text)}</P>)}
          </Card>
        ) : null}
        <Card><H size={16}>Contexte</H><P>{render(m.context)}</P></Card>
        <Card><H size={16}>Objectifs pédagogiques</H>{m.objectives.map((o, i) => <P key={i}>• {render(o)}</P>)}</Card>
        <Card><H size={16}>Personnages concernés</H><Row wrap gap={10}>{m.npcs.map((n) => <Row key={n} gap={4}><Avatar look={st.content.npcs[n].look} emotion={moodOf(g.npcs[n])} size={34} /><P size={12}>{st.content.npcs[n].name.split(' ')[0]}</P></Row>)}</Row></Card>
        {g.run?.replay ? <Notice tone="warn">Mode rejeu : vos relations et indicateurs de carrière ne seront pas modifiés. Seuls le meilleur score et l’XP gagnée en plus sont conservés.</Notice> : null}
        <Btn label="Commencer la journée" onPress={() => st.reset('map')} />
      </Screen>
    </View>
  );
}

// ------------------------------------------------------------------ 12. Carte de progression des missions
const WORLDS = ['Premiers pas en management', 'Communication managériale', 'Leadership et motivation', 'Gestion des conflits', 'Organisation et productivité', 'Intelligence émotionnelle', 'Ressources humaines', 'Management de la performance', 'Management du changement', 'Management stratégique'];

export function MissionsScreen() {
  const st = useStore();
  const th = useTheme();
  const g = st.game;
  if (!g) return null;
  const byWorld = (w: number) => st.content.missionOrder.map((id) => st.content.missions[id]).filter((m) => m.world === w);
  const grade = GRADES[g.grade];
  const nextGrade = GRADES[g.grade + 1];
  return (
    <View style={{ flex: 1, backgroundColor: th.bg }}>
      <TopBar title="Carte des missions" />
      <Screen>
        <Card accent={th.gold}>
          <Text style={{ color: th.gold, fontWeight: '800', fontSize: fs(th, 12) }}>CARRIÈRE</Text>
          <H size={18}>{grade.name} · {g.xp} XP</H>
          {nextGrade ? <P dim size={13}>{nextGrade.contentReady ? `Prochain grade : ${nextGrade.name} — ${nextGrade.xp} XP et ${nextGrade.skillsCount} compétences au niveau ${nextGrade.skillLevel}.` : `Prochain grade (${nextGrade.name}) : contenu à venir.`}</P> : null}
        </Card>
        {g.run && !g.run.finished ? <Btn label="Reprendre la journée en cours" onPress={() => st.reset('map')} /> : null}
        {WORLDS.map((name, i) => {
          const ms = byWorld(i + 1);
          return (
            <View key={i} style={{ gap: 8 }}>
              <Row style={{ justifyContent: 'space-between' }}><H size={16}>Monde {i + 1} — {name}</H>{ms.length === 0 ? <Pill label="À venir" color={th.sub} /> : null}</Row>
              {ms.map((m) => {
                const c = g.completed[m.id];
                const locked = m.minGrade > g.grade;
                return (
                  <Card key={m.id} style={{ opacity: locked ? 0.55 : 1 }} accent={c ? th.accent2 : undefined}>
                    <Row style={{ justifyContent: 'space-between' }}><Text style={{ color: th.text, fontWeight: '800', fontSize: fs(th, 15), flex: 1 }}>{m.title}</Text>{c ? <Stars n={c.stars} /> : null}</Row>
                    <P dim size={12}>Difficulté {m.difficulty}/3{c ? ` · meilleur score ${c.best} % · ${c.plays} partie(s) · ${c.endings.length} fin(s) vue(s) sur ${m.endings.length}` : ''}{m.finale ? ' · finale' : ''}</P>
                    {locked ? <P dim size={12}>🔒 Grade requis : {GRADES[m.minGrade].name}</P> : (
                      <Row wrap>
                        {!c ? <Btn small label="Jouer" disabled={!!g.run && !g.run.finished} onPress={() => { if (st.startMissionById(m.id)) st.go('mission_intro', { id: m.id }); }} /> : null}
                        {c ? <Btn small label="Rejouer" kind="secondary" disabled={!!g.run && !g.run.finished} onPress={() => { if (st.startMissionById(m.id, true)) st.go('mission_intro', { id: m.id }); }} /> : null}
                        {c ? <Btn small kind="ghost" label="Débriefing" onPress={() => { const r = [...g.history].reverse().find((h) => h.missionId === m.id); if (r) { useStore.setState({ lastResult: r }); st.go('debrief'); } }} /> : null}
                      </Row>
                    )}
                  </Card>
                );
              })}
            </View>
          );
        })}
        <Notice>Les mondes marqués « À venir » seront ajoutés dans les phases suivantes : l’architecture permet de les ajouter sans modifier le moteur.</Notice>
      </Screen>
    </View>
  );
}
