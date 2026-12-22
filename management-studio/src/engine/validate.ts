import type { Condition, Effect, Mission } from './types';
import type { Content } from './content-types';
import { IMPLEMENTED_TOOLS } from './tools';

/** Valide la cohérence structurelle du contenu (missions, dialogues, références). */
export function validateContent(content: Content): string[] {
  const errors: string[] = [];
  const err = (m: Mission | undefined, msg: string) => errors.push(m ? `[${m.id}] ${msg}` : msg);
  const seen = new Set<string>();
  for (const m of Object.values(content.missions)) {
    if (seen.has(m.id)) err(m, 'identifiant dupliqué');
    seen.add(m.id);
    const actionIds = new Set<string>();
    for (const a of m.actions) {
      if (actionIds.has(a.id)) err(m, `action dupliquée ${a.id}`);
      actionIds.add(a.id);
      if (a.cost < 0 || a.cost > m.time) err(m, `coût invalide pour ${a.id}`);
      for (const i of a.reveals ?? []) if (!m.infos[i]) err(m, `info inconnue ${i} (action ${a.id})`);
      if (a.kind === 'talk' && (!a.dialogue || !m.dialogues[a.dialogue])) err(m, `dialogue manquant pour ${a.id}`);
      if (a.kind === 'assign' && !a.assign) err(m, `répartition manquante pour ${a.id}`);
      if (a.kind === 'tool' && (!a.tool || !(IMPLEMENTED_TOOLS as readonly string[]).includes(a.tool.id))) err(m, `outil non implémenté pour ${a.id}`);
      if (a.npc && !content.npcs[a.npc]) err(m, `PNJ inconnu ${a.npc} (action ${a.id})`);
      for (const c of a.assign?.candidates ?? []) if (c !== 'player' && !content.npcs[c]) err(m, `candidat inconnu ${c}`);
      checkCond(a.availableIf, m, errors, actionIds, content);
      checkEffect(a.effect, m, errors, content);
      for (const o of a.outcomes ?? []) { checkCond(o.if, m, errors, actionIds, content); checkEffect(o.effect, m, errors, content); }
    }
    // conditions référant à une action : elle doit exister (vérifié après collecte)
    for (const a of m.actions) walkCond(a.availableIf, (c) => { if ('done' in c && !m.actions.some((x) => x.id === c.done)) err(m, `condition done:${c.done} inconnue (action ${a.id})`); });
    // chaque info doit pouvoir être révélée par une action
    const revealable = new Set(m.actions.flatMap((a) => a.reveals ?? []));
    for (const id of Object.keys(m.infos)) if (!revealable.has(id)) err(m, `info ${id} jamais révélée par une action`);
    for (const n of m.npcs) if (!content.npcs[n]) err(m, `PNJ inconnu ${n}`);
    for (const r of m.resources) if (!content.resources[r]) err(m, `ressource inconnue ${r}`);
    for (const e of m.events) { checkCond(e.if, m, errors, actionIds, content); checkEffect(e.effect, m, errors, content); }
    if (!m.endings.length) err(m, 'aucune fin');
    else if (m.endings[m.endings.length - 1].if) err(m, 'la dernière fin doit être sans condition');
    if (m.endings.length < 3) err(m, 'au moins 3 fins attendues');
    if (m.maxPoints <= 0) err(m, 'maxPoints invalide');
    if (m.alternatives.length < 2) err(m, 'au moins 2 stratégies alternatives attendues');
    if (!m.objectives.length || !m.dayGoals.length) err(m, 'objectifs manquants');
    for (const d of Object.values(m.dialogues)) {
      if (!d.nodes[d.start]) err(m, `dialogue ${d.id}: départ inconnu`);
      for (const [nid, node] of Object.entries(d.nodes)) {
        if (node.next && !d.nodes[node.next]) err(m, `dialogue ${d.id}/${nid}: next inconnu ${node.next}`);
        for (const c of node.choices ?? []) {
          if (c.next && !d.nodes[c.next]) err(m, `dialogue ${d.id}/${nid}: choix vers ${c.next} inconnu`);
          checkEffect(c.effect, m, errors, content);
          checkCond(c.if, m, errors, actionIds, content);
        }
        if (node.choices?.length && !node.choices.some((c) => !c.if)) err(m, `dialogue ${d.id}/${nid}: au moins un choix doit être inconditionnel`);
        if (!node.choices?.length && !node.next && !node.end) err(m, `dialogue ${d.id}/${nid}: impasse (ni choix, ni next, ni end)`);
        const sp = node.speaker;
        if (!['narrator', 'player', 'direction', 'client'].includes(sp) && !content.npcs[sp]) err(m, `dialogue ${d.id}/${nid}: intervenant inconnu ${sp}`);
      }
    }
    for (const w of m.walkthroughs ? [m.walkthroughs.best, m.walkthroughs.poor] : [])
      for (const s of w.steps) if (!actionIds.has(s.action)) err(m, `parcours ${w.name}: action inconnue ${s.action}`);
  }
  return errors;
}

function walkCond(c: Condition | undefined, fn: (c: Condition) => void): void {
  if (!c) return;
  fn(c);
  if ('not' in c) walkCond(c.not, fn);
  if ('all' in c) c.all.forEach((x) => walkCond(x, fn));
  if ('any' in c) c.any.forEach((x) => walkCond(x, fn));
}

function checkCond(c: Condition | undefined, m: Mission, errors: string[], _ids: Set<string>, content: Content) {
  walkCond(c, (x) => {
    if ('info' in x && !m.infos[x.info]) errors.push(`[${m.id}] condition info:${x.info} inconnue`);
    if ('npc' in x && !content.npcs[x.npc]) errors.push(`[${m.id}] condition PNJ ${x.npc} inconnu`);
  });
}

function checkEffect(e: Effect | undefined, m: Mission, errors: string[], content: Content) {
  if (!e) return;
  for (const id of Object.keys(e.npc ?? {})) if (!content.npcs[id]) errors.push(`[${m.id}] effet sur PNJ inconnu ${id}`);
  for (const mm of e.memory ?? []) if (!content.npcs[mm.npc]) errors.push(`[${m.id}] mémoire sur PNJ inconnu ${mm.npc}`);
  if (e.promise && !content.npcs[e.promise.npc]) errors.push(`[${m.id}] promesse PNJ inconnu ${e.promise.npc}`);
  for (const d of e.delayed ?? []) checkEffect(d.effect, m, errors, content);
}
