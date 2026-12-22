import React from 'react';
import { Text, View } from 'react-native';
import { useStore } from '../../store/game-store';
import { Avatar } from '../avatar';
import { Radar } from '../radar';
import { Bar, Btn, Card, H, IndicatorGrid, Notice, P, Pill, Row, Screen, Stars, TopBar, useRender, useTheme, fs } from '../components';
import { BADGES, GRADES, SKILL_LABELS, skillsAtLevel } from '../../engine/career';
import { INDICATOR_LABELS } from '../../engine/indicators';
import { moodOf } from '../../engine/npc';
import { SKILL_KEYS } from '../../engine/types';
import { toolInfo } from '../tool-info';

// ------------------------------------------------------------------ 13. Bilan de fin de journée
export function ReportScreen() {
  const st = useStore();
  const th = useTheme();
  const render = useRender();
  const r = st.lastResult;
  const g = st.game;
  if (!r || !g) return <View style={{ flex: 1, backgroundColor: th.bg }}><TopBar title="Bilan" /><Screen><Btn label="Carte" onPress={() => st.reset('map')} /></Screen></View>;
  const m = st.content.missions[r.missionId];
  const ending = m.endings.find((e) => e.id === r.endingId)!;
  const tierColor = ending.tier === 'great' ? th.good : ending.tier === 'good' ? th.accent2 : ending.tier === 'mixed' ? th.gold : th.bad;
  const reacting = Object.entries(st.content.npcs).filter(([id]) => m.npcs.includes(id));
  return (
    <View style={{ flex: 1, backgroundColor: th.bg }}>
      <TopBar title="Bilan de fin de journée" onBack={() => st.reset('map')} />
      <Screen>
        <Card accent={tierColor}>
          <Text style={{ color: tierColor, fontWeight: '800', fontSize: fs(th, 12) }}>{m.title.toUpperCase()}</Text>
          <H size={22}>{render(ending.title)}</H>
          <P>{render(ending.text)}</P>
          <Row style={{ justifyContent: 'space-between' }}><Stars n={r.stars} /><Text style={{ color: th.text, fontWeight: '900', fontSize: fs(th, 20) }}>{r.scorePct} %</Text></Row>
          <Row wrap><Pill label={`+${r.xpGained} XP`} color={th.gold} />{Object.entries(r.skillGains).map(([k, v]) => <Pill key={k} label={`${SKILL_LABELS[k as keyof typeof SKILL_LABELS]} +${v}`} color={th.accent2} />)}</Row>
          <P dim size={12}>Score pédagogique du simulateur : il mesure la qualité de la démarche (informations collectées, écoute, cohérence), pas la personne.</P>
        </Card>
        {r.promoted !== undefined ? <Card accent={th.gold}><H size={20}>🎉 Promotion : {GRADES[r.promoted].name}</H><P>{GRADES[r.promoted].unlocks}</P></Card> : null}
        {r.newBadges.length ? <Card><H size={16}>Nouveaux badges</H>{r.newBadges.map((b) => { const d = BADGES.find((x) => x.id === b)!; return <P key={b}>🏅 {d.name} — {d.description}</P>; })}</Card> : null}
        <Card><H size={16}>Indicateurs (avant → après)</H><IndicatorGrid ind={r.indicatorsAfter} before={r.indicatorsBefore} /></Card>
        <Card>
          <H size={16}>Réactions de l’équipe</H>
          {reacting.map(([id, def]) => { const n = g.npcs[id]; return (
            <Row key={id} gap={10} style={{ alignItems: 'flex-start' }}>
              <Avatar look={def.look} emotion={moodOf(n)} size={44} />
              <View style={{ flex: 1 }}><P>{def.name}</P><Bar label="Confiance" value={n.trust} /><Bar label="Motivation" value={n.motivation} /></View>
            </Row>); })}
        </Card>
        {r.debrief.consequences.filter((c) => c.kind === 'delayed').length ? (
          <Card accent={th.gold}><H size={16}>Conséquences à venir</H>{r.debrief.consequences.filter((c) => c.kind === 'delayed').map((c, i) => <P key={i}>⏳ {render(c.text)}</P>)}</Card>
        ) : null}
        <Btn label="Débriefing pédagogique" onPress={() => st.replace('debrief')} />
        <Btn kind="secondary" label="Retour à la carte" onPress={() => st.reset('map')} />
      </Screen>
    </View>
  );
}

// ------------------------------------------------------------------ 14. Débriefing pédagogique
export function DebriefScreen() {
  const st = useStore();
  const th = useTheme();
  const render = useRender();
  const r = st.lastResult;
  if (!r) return <View style={{ flex: 1, backgroundColor: th.bg }}><TopBar title="Débriefing" /><Screen><Btn label="Retour" onPress={st.back} /></Screen></View>;
  const m = st.content.missions[r.missionId];
  const d = r.debrief;
  const sec = (title: string, color?: string) => <Text style={{ color: color ?? th.accent2, fontWeight: '800', fontSize: fs(th, 13), marginTop: 6 }}>{title.toUpperCase()}</Text>;
  return (
    <View style={{ flex: 1, backgroundColor: th.bg }}>
      <TopBar title={`Débriefing — ${m.title}`} onBack={() => st.reset('map')} />
      <Screen>
        <Card><H size={18}>{render(d.summary)}</H></Card>
        <Card>
          {sec('Décisions prises')}
          {d.decisions.length ? d.decisions.map((x, i) => <P key={i}>• {render(x)}</P>) : <P dim>Aucune décision : ne rien faire est aussi un choix.</P>}
          {sec('Informations ignorées', th.warn)}
          {d.ignoredInfos.length ? d.ignoredInfos.map((x, i) => <P key={i}>⚠ <Text style={{ fontWeight: '800' }}>{render(x.label)}</Text> — {render(x.text)}</P>) : <P dim>Vous avez collecté toutes les informations clés. Bravo.</P>}
          {sec('Conséquences observées')}
          {d.consequences.length ? d.consequences.map((c, i) => (
            <P key={i}>• {render(c.text)}{c.deltas && Object.keys(c.deltas).length ? ' — ' + Object.entries(c.deltas).map(([k, v]) => `${INDICATOR_LABELS[k as keyof typeof INDICATOR_LABELS]} ${(v as number) > 0 ? '+' : ''}${v}`).join(', ') : ''}{c.kind === 'delayed' ? ' (différée)' : ''}</P>
          )) : <P dim>Aucune conséquence mesurable.</P>}
          {sec('Compétences mobilisées')}
          {d.skills.length ? <Row wrap>{d.skills.map((s) => <Pill key={s.skill} label={`${SKILL_LABELS[s.skill]} ×${s.count}`} color={th.accent} />)}</Row> : <P dim>Peu de compétences mobilisées.</P>}
        </Card>
        <Card>
          {sec('Stratégies alternatives')}
          {d.alternatives.map((a, i) => (
            <View key={i} style={{ gap: 2, marginBottom: 6 }}>
              <P><Text style={{ fontWeight: '800' }}>{render(a.name)}</Text> — {render(a.description)}</P>
              <P size={13} style={{ color: th.good }}>+ {a.pros.map(render).join(' ; ')}</P>
              <P size={13} style={{ color: th.warn }}>− {a.cons.map(render).join(' ; ')}</P>
              <P size={13} style={{ color: th.bad }}>⚠ {a.risks.map(render).join(' ; ')}</P>
            </View>
          ))}
        </Card>
        <Card>
          {sec('Risques à long terme', th.bad)}
          {d.longTermRisks.length ? d.longTermRisks.map((x, i) => <P key={i}>• {render(x)}</P>) : <P dim>Aucun risque majeur identifié pour l’instant.</P>}
          {d.notes.length ? sec('Remarques personnalisées') : null}
          {d.notes.map((x, i) => <P key={i}>💬 {render(x)}</P>)}
        </Card>
        <Card>
          {sec('Recommandations pédagogiques')}
          {d.recommendations.map((x, i) => (
            <View key={i} style={{ gap: 4 }}>
              <P>• {render(x.text)}</P>
              <Row wrap>
                {x.resourceId ? <Btn small kind="secondary" label="Lire la fiche" onPress={() => st.go('resource', { id: x.resourceId })} /> : null}
                {x.toolId && toolInfo(x.toolId)?.ready ? <Btn small kind="secondary" label={`Ouvrir : ${toolInfo(x.toolId)!.name}`} onPress={() => st.go('tool', { tool: x.toolId })} /> : null}
              </Row>
            </View>
          ))}
        </Card>
        <Btn label="Rejouer cette mission (autre stratégie)" kind="gold" disabled={!!st.game?.run} onPress={() => { if (st.startMissionById(m.id, true)) st.go('mission_intro', { id: m.id }); }} />
        <Btn kind="secondary" label="Retour à la carte" onPress={() => st.reset('map')} />
      </Screen>
    </View>
  );
}

// ------------------------------------------------------------------ 15. Profil de compétences
export function SkillsScreen() {
  const st = useStore();
  const th = useTheme();
  const g = st.game;
  if (!g) return null;
  const grade = GRADES[g.grade];
  const next = GRADES[g.grade + 1];
  return (
    <View style={{ flex: 1, backgroundColor: th.bg }}>
      <TopBar title="Profil de compétences" />
      <Screen>
        <Notice>{'Ces résultats correspondent à vos performances dans le simulateur. Ils ne constituent ni une certification officielle ni une évaluation psychométrique.'}</Notice>
        <Card>
          <Row gap={12}><Avatar look={g.profile.avatar} emotion="happy" size={64} /><View style={{ flex: 1 }}><H size={18}>{g.profile.name}</H><P dim>{grade.name} · {g.xp} XP · jour {g.day}</P></View></Row>
          {next ? (next.contentReady ? <><Bar label={`Vers ${next.name} : XP`} value={Math.min(100, Math.round((g.xp / next.xp) * 100))} color={th.gold} /><P dim size={12}>Il faut aussi {next.skillsCount} compétences au niveau {next.skillLevel} (vous en avez {skillsAtLevel(g, next.skillLevel)}). La promotion ne dépend pas que du nombre de missions.</P></> : <P dim size={12}>Grade suivant ({next.name}) : contenu à venir.</P>) : null}
        </Card>
        <Card style={{ alignItems: 'center' }}><Radar skills={g.skills} size={320} /></Card>
        <Card>
          <H size={16}>Détail</H>
          {SKILL_KEYS.map((k) => <Bar key={k} label={SKILL_LABELS[k]} value={g.skills[k]} />)}
        </Card>
        <Card>
          <H size={16}>Badges</H>
          {BADGES.map((b) => <P key={b.id} dim={!g.badges.includes(b.id)}>{g.badges.includes(b.id) ? '🏅' : '🔒'} {b.name} — {b.description}</P>)}
        </Card>
        <Card>
          <H size={16}>Historique des réussites</H>
          {g.history.length === 0 ? <P dim>Aucune mission terminée.</P> : [...g.history].reverse().slice(0, 12).map((h, i) => <Row key={i} style={{ justifyContent: 'space-between' }}><P size={13}>{st.content.missions[h.missionId].title}</P><Stars n={h.stars} /></Row>)}
        </Card>
        <Card><H size={16}>Grades</H>{GRADES.map((gr) => <P key={gr.id} dim={gr.id > g.grade}>{gr.id <= g.grade ? '✔' : gr.contentReady ? '○' : '⏳'} {gr.name}{gr.contentReady ? '' : ' (contenu à venir)'}</P>)}</Card>
      </Screen>
    </View>
  );
}
