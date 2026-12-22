import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useStore } from '../../store/game-store';
import { Avatar } from '../avatar';
import { Bar, Btn, Card, H, Notice, P, Pill, Pips, Row, Screen, TopBar, useRender, useTheme, fs } from '../components';
import { actionAvailability, currentNode } from '../../engine/game';
import { moodOf, npcSummary } from '../../engine/npc';
import { needFor } from '../../engine/assign';
import { speakerLook, speakerName } from '../helpers';
import type { ProSkill } from '../../engine/types';

function useMission() {
  const st = useStore();
  const g = st.active();
  const run = g?.run;
  const mission = run ? st.content.missions[run.missionId] : undefined;
  return { st, g, run, mission };
}

// ------------------------------------------------------------------ 7. Dialogue
export function DialogueScreen() {
  const { st, g, run, mission } = useMission();
  const th = useTheme();
  const render = useRender();
  const scroll = useRef<{ scrollToEnd: (o?: { animated?: boolean }) => void } | null>(null);
  useEffect(() => { scroll.current?.scrollToEnd({ animated: false }); });
  if (!g || !run || !mission || !run.dialogue) return <View style={{ flex: 1, backgroundColor: th.bg }}><TopBar title="Conversation" /><Screen><P>Aucune conversation en cours.</P><Btn label="Retour" onPress={st.back} /></Screen></View>;
  const node = currentNode(g, mission)!;
  const dlg = run.dialogue;
  const pn = g.profile.name;
  const reduce = g.settings.reduceMotion;
  void reduce;
  return (
    <View style={{ flex: 1, backgroundColor: th.bg }}>
      <TopBar title={`${speakerName(mission.dialogues[dlg.dialogueId].nodes[dlg.nodeId].speaker, st.content, pn) || 'Conversation'}`} right={<Pips n={run.timeLeft} />} onBack={() => { /* on ne quitte pas une conversation à mi-chemin */ }} />
      <ScrollView ref={scroll as never} contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 40 }}>
        {dlg.transcript.slice(0, -1).map((t, i) => (
          <View key={i} style={{ alignSelf: t.speaker === 'player' ? 'flex-end' : 'flex-start', maxWidth: '88%', backgroundColor: t.speaker === 'player' ? th.accent + '55' : th.card, borderRadius: 14, padding: 10, borderWidth: 1, borderColor: th.border }}>
            {t.speaker !== 'player' && t.speaker !== 'narrator' ? <Text style={{ color: th.sub, fontSize: fs(th, 11), fontWeight: '700' }}>{speakerName(t.speaker, st.content, pn)}</Text> : null}
            <Text style={{ color: th.text, fontSize: fs(th, 14), fontStyle: t.speaker === 'narrator' ? 'italic' : 'normal' }}>{render(t.text)}</Text>
          </View>
        ))}
        <Card accent={th.accent}>
          <Row gap={12} style={{ alignItems: 'flex-start' }}>
            {node.speaker !== 'narrator' ? <Avatar look={speakerLook(node.speaker, st.content, g)} emotion={node.emotion ?? 'neutral'} size={72} /> : null}
            <View style={{ flex: 1 }}>
              <Text style={{ color: th.sub, fontSize: fs(th, 12), fontWeight: '700' }}>{speakerName(node.speaker, st.content, pn)}</Text>
              <P style={{ fontStyle: node.speaker === 'narrator' ? 'italic' : 'normal' }}>{render(node.text)}</P>
            </View>
          </Row>
        </Card>
        {node.choices.length > 0 ? (
          <View style={{ gap: 8 }}>
            <Text style={{ color: th.sub, fontSize: fs(th, 12), fontWeight: '700' }}>VOTRE RÉPONSE</Text>
            {node.choices.map((c) => <Btn key={c.index} kind="secondary" label={render(c.choice.text)} onPress={() => st.choose(c.index)} style={{ alignItems: 'flex-start' }} />)}
          </View>
        ) : node.canContinue ? <Btn label="Continuer" onPress={st.advance} /> : <Btn label="Terminer la conversation" onPress={st.advance} />}
      </ScrollView>
    </View>
  );
}

// ------------------------------------------------------------------ 8. Décision
export function DecisionScreen({ actionId }: { actionId: string }) {
  const { st, g, run, mission } = useMission();
  const th = useTheme();
  const render = useRender();
  const action = mission?.actions.find((a) => a.id === actionId);
  if (!g || !run || !mission || !action) return <View style={{ flex: 1, backgroundColor: th.bg }}><TopBar title="Décision" /><Screen><Btn label="Retour" onPress={st.back} /></Screen></View>;
  const av = actionAvailability(g, mission, action);
  const exclusive = action.group ? mission.actions.filter((a) => a.group === action.group && a.id !== action.id) : [];
  return (
    <View style={{ flex: 1, backgroundColor: th.bg }}>
      <TopBar title="Prise de décision" right={<Pips n={run.timeLeft} />} />
      <Screen>
        <H>{render(action.label)}</H>
        {action.description ? <P dim>{render(action.description)}</P> : null}
        <Row><Pill label={`Coût : ${action.cost} unité(s) de temps`} color={th.gold} /><Pill label={`Il vous reste ${run.timeLeft}`} /></Row>
        {action.strategy ? (
          <View style={{ gap: 10 }}>
            <Card accent={th.good}><Text style={{ color: th.good, fontWeight: '800' }}>Avantages</Text>{action.strategy.pros.map((p, i) => <P key={i}>• {render(p)}</P>)}</Card>
            <Card accent={th.warn}><Text style={{ color: th.warn, fontWeight: '800' }}>Limites</Text>{action.strategy.cons.map((p, i) => <P key={i}>• {render(p)}</P>)}</Card>
            <Card accent={th.bad}><Text style={{ color: th.bad, fontWeight: '800' }}>Risques</Text>{action.strategy.risks.map((p, i) => <P key={i}>• {render(p)}</P>)}</Card>
          </View>
        ) : <Notice>Cette action n’a pas de fiche détaillée. Le contexte comptera : plus vous avez collecté d’informations, meilleurs seront les résultats.</Notice>}
        {exclusive.length ? <Notice tone="warn">Choisir cette option exclut : {exclusive.map((a) => render(a.label)).join(' · ')}.</Notice> : null}
        {!av.ok ? <Notice tone="warn">{render(av.reason)}</Notice> : null}
        <Btn label="Décider" disabled={!av.ok} onPress={() => { const r = st.act(action.id); if (r.ok) st.back(); }} />
        <Btn label="Je réfléchis encore" kind="ghost" onPress={st.back} />
      </Screen>
    </View>
  );
}

// ------------------------------------------------------------------ répartition (glisser-déposer simplifié : tâche -> personne)
export function AssignScreen({ actionId }: { actionId: string }) {
  const { st, g, run, mission } = useMission();
  const th = useTheme();
  const render = useRender();
  const action = mission?.actions.find((a) => a.id === actionId);
  const [assignment, setAssignment] = useState<Record<string, string>>({});
  if (!g || !run || !mission || !action?.assign) return <View style={{ flex: 1, backgroundColor: th.bg }}><TopBar title="Répartition" /><Screen><Btn label="Retour" onPress={st.back} /></Screen></View>;
  const spec = action.assign;
  const extra = spec.tasks.filter((t) => assignment[t.id] === 'player').reduce((s, t) => s + t.load, 0);
  const tooMuch = extra > run.timeLeft - action.cost;
  const fitLabel = (npc: string, skill: ProSkill, diff: 1 | 2 | 3) => {
    const v = st.content.npcs[npc]?.skills[skill] ?? 0; const need = needFor(diff);
    return v >= need + 10 ? '●●●' : v > need - 15 ? '●●○' : '●○○';
  };
  return (
    <View style={{ flex: 1, backgroundColor: th.bg }}>
      <TopBar title="Répartir les tâches" right={<Pips n={run.timeLeft} />} />
      <Screen>
        <Notice>Touchez une personne pour lui confier chaque tâche. L’adéquation (●) reflète la compétence nécessaire ; la charge actuelle compte aussi. Prendre une tâche vous-même consomme votre temps.</Notice>
        {spec.tasks.map((t) => (
          <Card key={t.id} accent={assignment[t.id] ? th.accent : undefined}>
            <Row style={{ justifyContent: 'space-between' }}><P>{render(t.label)}</P>{t.critical ? <Pill label="Critique" color={th.bad} /> : null}</Row>
            <P dim size={12}>Charge : {t.load} · Difficulté : {t.difficulty}/3 · Compétence : {t.skill}</P>
            <Row wrap>
              {spec.candidates.map((c) => {
                const n = c === 'player' ? null : g.npcs[c];
                const label = c === 'player' ? `Moi (−${t.load} temps)` : `${st.content.npcs[c].name.split(' ')[0]} ${fitLabel(c, t.skill, t.difficulty)} · ${n?.workload}%`;
                return <Btn key={c} small kind={assignment[t.id] === c ? 'primary' : 'secondary'} label={label} onPress={() => setAssignment((a) => ({ ...a, [t.id]: a[t.id] === c ? '' : c }))} />;
              })}
            </Row>
          </Card>
        ))}
        {tooMuch ? <Notice tone="warn">Vous n’avez pas assez de temps pour prendre toutes ces tâches.</Notice> : null}
        <Btn label="Valider la répartition" disabled={tooMuch} onPress={() => { const clean = Object.fromEntries(Object.entries(assignment).filter(([, v]) => v)); const r = st.act(action.id, { assignment: clean }); if (r.ok) st.back(); }} />
      </Screen>
    </View>
  );
}

// ------------------------------------------------------------------ 9. Messagerie
export function MailScreen() {
  const { st, g, run, mission } = useMission();
  const th = useTheme();
  const render = useRender();
  const [open, setOpen] = useState<string | null>(null);
  if (!g || !run || !mission) return <View style={{ flex: 1, backgroundColor: th.bg }}><TopBar title="Messagerie" /><Screen><Notice>Aucune mission en cours : votre boîte est vide. Lancez une journée depuis la carte des missions.</Notice><Btn label="Missions" onPress={() => st.go('missions')} /></Screen></View>;
  const mails = mission.actions.filter((a) => a.email);
  const dirNotice = mission.events.length;
  return (
    <View style={{ flex: 1, backgroundColor: th.bg }}>
      <TopBar title="Messagerie professionnelle" right={<Pips n={run.timeLeft} />} />
      <Screen>
        <P dim size={13}>Lire un message consomme du temps. Tous ne sont pas utiles — mais certains contiennent des informations clés. (Messages fictifs.)</P>
        {mails.map((a) => {
          const read = run.done.includes(a.id);
          const infoTexts = (a.reveals ?? []).map((i) => mission.infos[i]).filter(Boolean);
          const av = actionAvailability(g, mission, a);
          return (
            <Card key={a.id} accent={read ? undefined : th.accent} onPress={() => { if (!read && av.ok) { st.act(a.id); } setOpen(open === a.id ? null : a.id); }}>
              <Row style={{ justifyContent: 'space-between' }}><Text style={{ color: th.text, fontWeight: read ? '500' : '800', fontSize: fs(th, 15) }}>{render(a.email!.subject)}</Text><Pips n={a.cost} /></Row>
              <P dim size={12}>De : {render(a.email!.from)}{read ? '' : ' · non lu'}</P>
              {read && (open === a.id || true) ? infoTexts.map((i, k) => <P key={k}>{render(i.text)}</P>) : null}
              {!read && !av.ok ? <P dim size={12}>{av.reason}</P> : null}
            </Card>
          );
        })}
        {mails.length === 0 ? <Notice>Pas de message pour cette mission.</Notice> : null}
        {run.log.filter((l) => l.kind === 'event').map((l, i) => <Card key={i} accent={th.gold}><Text style={{ color: th.gold, fontWeight: '800' }}>🔔 {render(l.text)}</Text><P>{render(l.detail ?? '')}</P></Card>)}
        {dirNotice ? null : null}
      </Screen>
    </View>
  );
}

// ------------------------------------------------------------------ 10. Équipe
export function TeamScreen() {
  const st = useStore();
  const g = st.game;
  const th = useTheme();
  const render = useRender();
  const [open, setOpen] = useState<string | null>(null);
  if (!g) return null;
  const run = st.active()?.run;
  const mission = run ? st.content.missions[run.missionId] : undefined;
  return (
    <View style={{ flex: 1, backgroundColor: th.bg }}>
      <TopBar title="Tableau de bord de l'équipe" />
      <Screen>
        <Notice>Les états ci-dessous sont des indicateurs fictifs du jeu (0–100). Ils évoluent selon vos décisions et ne mesurent pas des personnes réelles.</Notice>
        {Object.entries(st.content.npcs).map(([id, def]) => {
          const n = (st.active() ?? g).npcs[id];
          const mood = moodOf(n);
          const talk = mission?.actions.find((a) => a.npc === id && a.kind === 'talk');
          return (
            <Card key={id} onPress={() => setOpen(open === id ? null : id)}>
              <Row gap={12} style={{ alignItems: 'flex-start' }}>
                <Avatar look={def.look} emotion={mood} size={64} />
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={{ color: th.text, fontWeight: '800', fontSize: fs(th, 16) }}>{def.name}</Text>
                  <P dim size={12}>{def.role} · {def.experience} an(s) d’expérience</P>
                  <P size={13}>{npcSummary(n)}</P>
                </View>
              </Row>
              <Bar label="Confiance envers vous" value={n.trust} />
              <Bar label="Motivation" value={n.motivation} />
              <Bar label="Satisfaction" value={n.satisfaction} />
              <Bar label="Charge de travail" value={n.workload} inverted />
              {open === id ? (
                <View style={{ gap: 6, marginTop: 6 }}>
                  <P dim size={13}>{def.bio}</P>
                  <P size={13}>Objectifs : {def.goals.join(' · ')}</P>
                  <P size={13}>Besoins : {def.needs.join(' · ')}</P>
                  <P size={13}>Motivations : {def.motivations.join(' · ')}</P>
                  <P size={13}>Relations : {Object.entries(n.relations).map(([o, v]) => `${st.content.npcs[o]?.name.split(' ')[0] ?? o} ${v > 0 ? '+' : ''}${v}`).join(' · ')}</P>
                  <Text style={{ color: th.sub, fontWeight: '700', fontSize: fs(th, 12) }}>MÉMOIRE (décisions dont il/elle se souvient)</Text>
                  {n.memory.length ? n.memory.slice(-4).map((m, i) => <P key={i} size={13}>{m.valence > 0 ? '👍' : m.valence < 0 ? '👎' : '•'} Jour {m.day} — {render(m.text)}</P>) : <P dim size={13}>Aucun souvenir marquant pour l’instant.</P>}
                  {talk && run ? <Btn small label={`Parler à ${def.name.split(' ')[0]}`} onPress={() => { const r = st.act(talk.id); if (r.dialogue) st.go('dialogue'); }} /> : null}
                </View>
              ) : null}
            </Card>
          );
        })}
      </Screen>
    </View>
  );
}

// ------------------------------------------------------------------ 11. Planning
export function PlannerScreen() {
  const { st, g, run, mission } = useMission();
  const th = useTheme();
  const render = useRender();
  if (!g || !run || !mission) return <View style={{ flex: 1, backgroundColor: th.bg }}><TopBar title="Planning" /><Screen><Notice>Aucune journée en cours. Lancez une mission pour planifier votre journée.</Notice><Btn label="Missions" onPress={() => st.go('missions')} /></Screen></View>;
  const total = mission.time;
  const slots: { label: string; text: string; done: boolean }[] = [];
  let cursor = 0;
  for (const id of run.done) {
    const a = mission.actions.find((x) => x.id === id);
    if (!a) continue;
    for (let i = 0; i < Math.max(1, a.cost); i++) slots.push({ label: '', text: i === 0 ? render(a.label) : '↳', done: true });
    cursor += a.cost;
  }
  while (slots.length < total) slots.push({ label: '', text: '', done: false });
  const hour = (i: number) => `${String(9 + i).padStart(2, '0')}h`;
  const todo = mission.actions.filter((a) => !run.done.includes(a.id));
  const planned = st.plan.map((id) => mission.actions.find((a) => a.id === id)).filter(Boolean) as typeof mission.actions;
  const plannedCost = planned.reduce((s, a) => s + a.cost, 0);
  return (
    <View style={{ flex: 1, backgroundColor: th.bg }}>
      <TopBar title="Planning de la journée" right={<Pips n={run.timeLeft} total={total} />} />
      <Screen>
        <Card>
          <H size={16}>Votre journée</H>
          {slots.slice(0, total).map((s, i) => (
            <Row key={i} style={{ borderTopWidth: i ? 1 : 0, borderTopColor: th.border, paddingVertical: 6 }}>
              <Text style={{ width: 40, color: th.sub, fontSize: fs(th, 12) }}>{hour(i)}</Text>
              <Text style={{ flex: 1, color: s.done ? th.text : th.border, fontSize: fs(th, 14) }}>{s.text || '— libre —'}</Text>
            </Row>
          ))}
          <P dim size={12}>Temps consommé : {cursor}/{total}</P>
        </Card>
        <H size={16}>À planifier (priorités)</H>
        <Notice>Cochez les actions que vous comptez faire et vérifiez qu’elles tiennent dans le temps restant. Vous ne pourrez pas tout faire : arbitrez.</Notice>
        {todo.map((a) => {
          const on = st.plan.includes(a.id);
          const av = actionAvailability(g, mission, a);
          return (
            <Card key={a.id} accent={on ? th.accent : undefined} onPress={() => st.togglePlan(a.id)}>
              <Row style={{ justifyContent: 'space-between' }}><P>{on ? '☑ ' : '☐ '}{render(a.label)}</P><Pips n={a.cost} /></Row>
              {!av.ok ? <P dim size={12}>{av.reason}</P> : null}
            </Card>
          );
        })}
        <Card accent={plannedCost > run.timeLeft ? th.bad : th.good}>
          <P>Plan : {plannedCost} unité(s) pour {run.timeLeft} disponible(s).</P>
          <P dim size={13}>{plannedCost > run.timeLeft ? 'Votre plan dépasse votre temps : retirez ou déléguez des éléments.' : 'Votre plan tient dans la journée.'}</P>
        </Card>
        <Btn label="Retour à la carte" kind="secondary" onPress={() => st.reset('map')} />
      </Screen>
    </View>
  );
}
