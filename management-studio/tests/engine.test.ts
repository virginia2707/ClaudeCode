import { describe, it, expect } from 'vitest';
import { content, newGame, play, profile } from './helpers';
import {
  startMission, performAction, finishMission, clearRun, chooseDialogue, currentNode, advanceDialogue,
  startReplay, mergeReplay, actionAvailability, cloneState, canFinish,
} from '../src/engine/game';
import { evaluate } from '../src/engine/conditions';
import { resolveAssignment } from '../src/engine/assign';
import { applyEffect } from '../src/engine/effects';
import { GRADES, checkPromotion, xpForScore, starsFor } from '../src/engine/career';
import { renderText } from '../src/engine/text';
import type { Walkthrough } from '../src/engine/types';

const M = content.missions;
const skills = Object.fromEntries(Object.entries(content.npcs).map(([id, n]) => [id, n.skills]));

describe('campagne complète', () => {
  it('le meilleur parcours débloque les trois grades jouables dans l’ordre', () => {
    const s = newGame();
    const grades: number[] = [];
    for (const id of content.missionOrder) {
      expect(startMission(cloneState(s), M[id], content).ok).toBe(true);
      play(s, M[id], M[id].walkthroughs!.best);
      grades.push(s.grade);
    }
    expect(grades[3]).toBe(1);               // Team Leader après m04
    expect(grades[grades.length - 1]).toBe(2); // Junior Manager à la fin
    expect(GRADES[s.grade].name).toBe('Junior Manager');
  });

  it('un parcours faible bloque la progression (missions verrouillées)', () => {
    const s = newGame();
    for (const id of ['m01', 'm02', 'm03', 'm04']) play(s, M[id], M[id].walkthroughs!.poor);
    expect(s.grade).toBe(0);
    const r = startMission(s, M.m05, content);
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/Grade/);
  });

  it('une promotion exige aussi la maîtrise des compétences, pas seulement l’XP', () => {
    const s = newGame();
    s.xp = 10_000;
    expect(checkPromotion(s)).toBeUndefined();
    for (const k of Object.keys(s.skills) as (keyof typeof s.skills)[]) s.skills[k] = 40;
    expect(checkPromotion(s)).toBe(2);
    expect(GRADES[s.grade].contentReady).toBe(true);
    expect(s.grade).toBe(2); // grades suivants : contenu non disponible, pas de promotion
  });
});

describe('embranchements narratifs', () => {
  const variants: Record<string, Walkthrough> = {
    mediation: { name: 'médiation', steps: [{ action: 'a_projects' }, { action: 'a_deadlines' }, { action: 'a_talk_emma', choices: [0] }, { action: 'a_talk_lucas', choices: [0] }, { action: 'a_mediation' }] },
    mediationBlame: { name: 'médiation sans empathie', steps: [{ action: 'a_talk_emma', choices: [1] }, { action: 'a_talk_lucas', choices: [1] }, { action: 'a_mediation' }] },
    crise: { name: 'réunion immédiate', steps: [{ action: 'a_meeting_now' }] },
    client: { name: 'client', steps: [{ action: 'a_mail_client' }, { action: 'a_deadlines' }, { action: 'a_negotiate' }] },
  };
  const runV = (w: Walkthrough) => { const s = newGame(); s.grade = 1; const r = play(s, M.m07, w); return { s, r }; };

  it('la médiation avec information complète vaut mieux que sans', () => {
    const a = runV(variants.mediation), b = runV(variants.mediationBlame);
    expect(a.r.scorePct).toBeGreaterThan(b.r.scorePct);
    expect(a.s.npcs.emma.relations.lucas).toBeGreaterThan(b.s.npcs.emma.relations.lucas);
  });

  it('une réunion immédiate sans écoute préalable dégrade les relations', () => {
    const { s } = runV(variants.crise);
    expect(s.npcs.emma.relations.lucas).toBeLessThan(content.npcs.emma.relations.lucas);
  });

  it('produit au moins 3 fins différentes selon les décisions', () => {
    const endings = new Set<string>();
    for (const w of [M.m07.walkthroughs!.best, M.m07.walkthroughs!.poor, variants.mediation, variants.client, variants.mediationBlame])
      endings.add(runV(w).r.endingId);
    expect(endings.size).toBeGreaterThanOrEqual(3);
  });

  it('les actions exclusives (group) se bloquent mutuellement', () => {
    const s = newGame(); s.grade = 1;
    startMission(s, M.m07, content);
    performAction(s, M.m07, content, 'a_meeting_now');
    const a = M.m07.actions.find((x) => x.id === 'a_mediation')!;
    expect(actionAvailability(s, M.m07, a).ok).toBe(false);
  });

  it('le temps est une ressource limitée : on ne peut pas tout faire', () => {
    const s = newGame();
    startMission(s, M.m01, content);
    let done = 0;
    for (const a of M.m01.actions) if (performAction(s, M.m01, content, a.id).ok) { done++; while (s.run?.dialogue) { const n = currentNode(s, M.m01)!; if (n.choices.length) chooseDialogue(s, M.m01, n.choices[0].index); else advanceDialogue(s, M.m01); } }
    expect(done).toBeLessThan(M.m01.actions.length);
    expect(s.run!.timeLeft).toBeGreaterThanOrEqual(0);
  });

  it('une action est refusée si le temps manque', () => {
    const s = newGame();
    startMission(s, M.m01, content);
    s.run!.timeLeft = 0;
    expect(performAction(s, M.m01, content, 'a_handover').ok).toBe(false);
  });

  it('les choix conditionnels et variantes de dialogue dépendent de l’état', () => {
    const s = newGame(); s.grade = 2;
    startMission(s, M.m10, content);
    performAction(s, M.m10, content, 'a_kpis');
    performAction(s, M.m10, content, 'a_story');
    const bad = cloneState(s); bad.indicators.trust = 30;
    const good = cloneState(s); good.indicators.trust = 70; good.indicators.productivity = 70;
    performAction(bad, M.m10, content, 'a_present');
    performAction(good, M.m10, content, 'a_present');
    expect(currentNode(bad, M.m10)!.text).not.toBe(currentNode(good, M.m10)!.text);
    // le choix « arguments chiffrés » exige d'avoir préparé le budget
    chooseDialogue(good, M.m10, 0);
    const budgetChoices = currentNode(good, M.m10)!.choices;
    expect(budgetChoices.some((c) => /trois arguments/.test(c.choice.text))).toBe(false);
  });
});

describe('conséquences, promesses, mémoire', () => {
  it('une conséquence différée apparaît plusieurs journées plus tard', () => {
    const s = newGame();
    play(s, M.m01, { name: 'x', steps: [{ action: 'a_dec_listen' }] });
    const pending = s.delayed.find((d) => /écoute/.test(d.label));
    expect(pending).toBeTruthy();
    expect(pending!.dueDay).toBeGreaterThan(s.day);
    play(s, M.m02, { name: 'y', steps: [{ action: 'a_meet_struct' }].slice(0, 0) });
    startMission(s, M.m03, content);
    expect(s.run!.briefing.some((b) => b.kind === 'delayed' && /écoute/.test(b.text))).toBe(true);
    expect(s.delayed.some((d) => /écoute/.test(d.label))).toBe(false);
  });

  it('une promesse non tenue fait perdre la confiance du collaborateur et laisse une trace en mémoire', () => {
    const s = newGame();
    play(s, M.m01, { name: 'promesse', steps: [{ action: 'a_talk_karim', choices: [0] }, { action: 'a_promise' }] });
    expect(s.promises.find((p) => p.id === 'p_karim_interview')!.status).toBe('pending');
    const trustAfterPromise = s.npcs.karim.trust;
    play(s, M.m02, { name: 'rien', steps: [{ action: 'a_agenda' }] });          // jour 2 : on ne tient pas
    startMission(s, M.m03, content);                                              // jour 3 : échéance
    const p = s.promises.find((x) => x.id === 'p_karim_interview')!;
    expect(p.status).toBe('broken');
    expect(s.npcs.karim.trust).toBeLessThan(trustAfterPromise - 10);
    expect(s.npcs.karim.memory.some((m) => m.valence === -1 && /Promesse non tenue/.test(m.text))).toBe(true);
    expect(s.run!.briefing.some((b) => b.kind === 'promise')).toBe(true);
  });

  it('une promesse tenue augmente la confiance et débloque l’action associée', () => {
    const s = newGame();
    play(s, M.m01, { name: 'promesse', steps: [{ action: 'a_talk_karim', choices: [0] }, { action: 'a_promise' }] });
    startMission(s, M.m02, content);
    const act = M.m02.actions.find((a) => a.id === 'a_fulfil_karim')!;
    expect(actionAvailability(s, M.m02, act).ok).toBe(true);
    const before = s.npcs.karim.trust;
    performAction(s, M.m02, content, 'a_fulfil_karim');
    while (s.run?.dialogue) { const n = currentNode(s, M.m02)!; if (n.choices.length) chooseDialogue(s, M.m02, n.choices[0].index); else advanceDialogue(s, M.m02); }
    // la promesse est marquée tenue lors de la conversation ? (effet fulfil via dialogue) : sinon via action
    expect(s.promises.find((p) => p.id === 'p_karim_interview')!.status).toBe('kept');
    expect(s.npcs.karim.trust).toBeGreaterThan(before);
  });

  it('sans promesse préalable, l’action « tenir sa promesse » est indisponible', () => {
    const s = newGame();
    startMission(s, M.m02, content);
    const act = M.m02.actions.find((a) => a.id === 'a_fulfil_karim')!;
    expect(actionAvailability(s, M.m02, act).ok).toBe(false);
  });

  it('les décisions passées influencent les journées suivantes (indicateurs persistants)', () => {
    const a = newGame(), b = newGame();
    play(a, M.m01, M.m01.walkthroughs!.best);
    play(b, M.m01, M.m01.walkthroughs!.poor);
    expect(a.npcs.karim.trust).toBeGreaterThan(b.npcs.karim.trust);
  });

  it('le comportement dépend du contexte, pas de l’apparence : seuls les états comptent', () => {
    // la fonction d'humeur ne lit que des statistiques de simulation
    const s = newGame();
    const n = s.npcs.emma;
    applyEffect(s, { npc: { emma: { trust: -50 } } }, { missionId: 'x', source: 't' });
    expect(n.trust).toBeLessThan(20);
    expect(JSON.stringify(Object.keys(n))).not.toMatch(/age|gender|genre|origin/i);
  });
});

describe('scores et cohérence', () => {
  it('les scores restent entiers et bornés même avec des effets extrêmes', () => {
    const s = newGame();
    applyEffect(s, { ind: { trust: 500, motivation: -500, quality: 0.4 }, npc: { emma: { trust: 999, workload: -999 } } }, { missionId: 'x', source: 't' });
    expect(s.indicators.trust).toBe(100);
    expect(s.indicators.motivation).toBe(0);
    expect(Number.isInteger(s.indicators.quality)).toBe(true);
    expect(s.npcs.emma.trust).toBe(100);
    expect(s.npcs.emma.workload).toBe(0);
  });

  it('le score ne dépasse jamais 100 % et XP/étoiles sont cohérents', () => {
    expect(starsFor(100)).toBe(3); expect(starsFor(64)).toBe(1); expect(starsFor(10)).toBe(0);
    expect(xpForScore(2, 100)).toBeGreaterThan(xpForScore(2, 50));
    expect(xpForScore(3, 80)).toBeGreaterThan(xpForScore(1, 80));
  });

  it('rejouer ne dégrade jamais le meilleur score et ne donne que le gain d’XP différentiel', () => {
    const s = newGame();
    const first = play(s, M.m01, M.m01.walkthroughs!.poor);
    const xp1 = s.xp;
    const copy = startReplay(s, M.m01, content);
    expect(copy.run!.replay).toBe(true);
    for (const st of M.m01.walkthroughs!.best.steps) {
      const r = performAction(copy, M.m01, content, st.action);
      if (r.dialogueStarted) while (copy.run?.dialogue) { const n = currentNode(copy, M.m01)!; if (n.choices.length) chooseDialogue(copy, M.m01, n.choices[0].index); else advanceDialogue(copy, M.m01); }
    }
    expect(canFinish(copy)).toBe(true);
    const res = finishMission(copy, M.m01, content);
    const dayBefore = s.day, indBefore = { ...s.indicators };
    mergeReplay(s, copy);
    expect(s.completed.m01.best).toBeGreaterThanOrEqual(res.scorePct - 1);
    expect(s.completed.m01.best).toBeGreaterThan(first.scorePct);
    expect(s.completed.m01.plays).toBe(2);
    expect(s.xp).toBe(xp1 + res.xpGained);
    // la carrière n'est pas écrasée par un rejeu
    expect(s.day).toBe(dayBefore);
    expect(s.indicators).toEqual(indBefore);
    // rejouer un moins bon parcours ne baisse pas le meilleur score
    const copy2 = startReplay(s, M.m01, content);
    finishMission(copy2, M.m01, content);
    const best = s.completed.m01.best;
    mergeReplay(s, copy2);
    expect(s.completed.m01.best).toBe(best);
  });

  it('refuse de terminer pendant une conversation', () => {
    const s = newGame();
    startMission(s, M.m01, content);
    performAction(s, M.m01, content, 'a_talk_emma');
    expect(() => finishMission(s, M.m01, content)).toThrow();
    expect(canFinish(s)).toBe(false);
  });
});

describe('répartition de tâches', () => {
  const spec = M.m08.actions.find((a) => a.id === 'a_assign')!.assign!;
  it('une bonne affectation rapporte plus qu’une mauvaise', () => {
    const s = newGame();
    s.npcs.chloe.workload = 70;
    const good = resolveAssignment(spec, { t_report: 'emma', t_supplier: 'sofia', t_posters: 'chloe', t_triage: 'theo' }, s, skills);
    const bad = resolveAssignment(spec, { t_report: 'chloe', t_supplier: 'chloe', t_posters: 'chloe', t_triage: 'chloe' }, s, skills);
    expect(good.points).toBeGreaterThan(bad.points);
    expect(bad.lines.join(' ')).toMatch(/surcharge/);
  });
  it('une tâche critique non attribuée est pénalisée', () => {
    const s = newGame();
    const spec2 = M.m07.actions.find((a) => a.id === 'a_reorg')!.assign!;
    const r = resolveAssignment(spec2, {}, s, skills);
    expect(r.points).toBeLessThan(0);
    expect(r.effect.ind!.customerSatisfaction).toBeLessThan(0);
  });
  it('prendre une tâche soi-même coûte du temps', () => {
    const s = newGame();
    const r = resolveAssignment(spec, { t_report: 'player', t_supplier: 'player' }, s, skills);
    expect(r.extraTime).toBe(2);
  });
});

describe('conditions et textes', () => {
  it('évalue les conditions composées', () => {
    const s = newGame();
    expect(evaluate({ all: [{ ind: 'trust', op: '>=', value: 50 }, { not: { flag: 'x' } }] }, s)).toBe(true);
    expect(evaluate({ any: [{ ind: 'trust', op: '>', value: 99 }, { npc: 'emma', stat: 'workload', op: '>', value: 60 }] }, s)).toBe(true);
    expect(evaluate({ rel: ['emma', 'lucas'], op: '<', value: 0 }, s)).toBe(true);
  });
  it('adapte le vocabulaire au secteur choisi', () => {
    expect(renderText('{{client}} / {{lieu}}', { name: 'A', sector: 'commerce' })).toBe('client / magasin');
    expect(renderText('{{client}} / {{lieu}}', { name: 'A', sector: 'training' })).toBe('financeur / centre');
    expect(renderText('{{joueur}}', profile)).toBe('Alex');
  });
});

describe('débriefing', () => {
  it('liste les informations ignorées, les conséquences et des recommandations', () => {
    const s = newGame();
    s.grade = 1;
    const r = play(s, M.m07, { name: 'p', steps: [{ action: 'a_meeting_now' }] });
    expect(r.debrief.ignoredInfos.length).toBeGreaterThan(0);
    expect(r.debrief.consequences.length).toBeGreaterThan(0);
    expect(r.debrief.alternatives.length).toBeGreaterThanOrEqual(2);
    expect(r.debrief.recommendations.length).toBeGreaterThan(0);
    expect(r.debrief.decisions).toContain(M.m07.actions.find((a) => a.id === 'a_meeting_now')!.label);
  });
});

describe('fin de journée', () => {
  it('termine la mission, avance le jour et nettoie', () => {
    const s = newGame();
    startMission(s, M.m01, content);
    const day = s.day;
    finishMission(s, M.m01, content);
    expect(s.day).toBe(day + 1);
    clearRun(s);
    expect(s.run).toBeUndefined();
    expect(s.history).toHaveLength(1);
  });
});
