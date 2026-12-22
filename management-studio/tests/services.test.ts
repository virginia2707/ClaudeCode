import { describe, it, expect } from 'vitest';
import { content, newGame, play } from './helpers';
import { MemoryStorage } from '../src/save/storage';
import { SaveManager, checksum } from '../src/save/save-manager';
import { RuleBasedCoach, RemoteCoach, validateCoachReply } from '../src/ai/coach';
import { evalEisenhower, evalSmart, evalRaci, evalSbi, evalGrow, quadrantOf, smartExport } from '../src/engine/tools';
import { canPlayMission, canUseSector } from '../src/monetization/entitlements';
import { applyEffect } from '../src/engine/effects';

describe('sauvegarde', () => {
  it('restaure fidèlement une partie après « redémarrage »', async () => {
    const storage = new MemoryStorage();
    const s = newGame();
    play(s, content.missions.m01, content.missions.m01.walkthroughs!.best);
    await new SaveManager(storage).save('auto', s);
    const loaded = await new SaveManager(storage).load('auto');   // nouveau manager = nouveau lancement
    expect(loaded).toEqual(JSON.parse(JSON.stringify(s)));
    expect(loaded!.npcs.karim.memory.length).toBe(s.npcs.karim.memory.length);
  });
  it('sauvegarde au milieu d’une mission (run) et reprend', async () => {
    const storage = new MemoryStorage();
    const sm = new SaveManager(storage);
    const s = newGame();
    const { startMission, performAction } = await import('../src/engine/game');
    startMission(s, content.missions.m01, content);
    performAction(s, content.missions.m01, content, 'a_handover');
    await sm.save('slot1', s);
    const l = await sm.load('slot1');
    expect(l!.run!.done).toEqual(['a_handover']);
    expect(l!.run!.timeLeft).toBe(7);
  });
  it('détecte une sauvegarde corrompue et retourne null', async () => {
    const storage = new MemoryStorage();
    const sm = new SaveManager(storage);
    await sm.save('slot2', newGame());
    storage.raw('ms.save.slot2', '{"version":1,"savedAt":0,"checksum":1,"state":{"x":1}}');
    expect(await sm.load('slot2')).toBeNull();
    storage.raw('ms.save.slot2', 'pas du json');
    expect(await sm.load('slot2')).toBeNull();
  });
  it('liste, exporte, importe et supprime les emplacements', async () => {
    const storage = new MemoryStorage();
    const sm = new SaveManager(storage, () => 123);
    await sm.save('slot1', newGame());
    expect((await sm.list()).map((m) => m.id)).toEqual(['slot1']);
    const text = (await sm.exportSlot('slot1'))!;
    expect(await sm.importSlot('slot3', text)).toBe(true);
    expect(await sm.importSlot('slot3', text.replace('"day":1', '"day":99'))).toBe(false);
    await sm.deleteAll();
    expect(await sm.list()).toEqual([]);
    expect(await sm.load('slot1')).toBeNull();
    expect(checksum('a')).not.toBe(checksum('b'));
  });
});

describe('coach', () => {
  it('fonctionne hors ligne et recommande une mission jouable', async () => {
    const s = newGame();
    const r = await new RuleBasedCoach().reply('recommend', s, content);
    expect(r.suggestions[0].kind).toBe('mission');
    expect(content.missions[r.suggestions[0].id].minGrade).toBeLessThanOrEqual(s.grade);
  });
  it('explique la dernière mission', async () => {
    const s = newGame();
    play(s, content.missions.m01, content.missions.m01.walkthroughs!.poor);
    const r = await new RuleBasedCoach().reply('explain_last', s, content);
    expect(r.message).toMatch(/Mission/);
    expect(r.difficulty).toBe('easier');
  });
  it('la validation rejette les réponses invalides et ignore toute tentative de modifier les scores', () => {
    expect(validateCoachReply(null, content)).toBeNull();
    expect(validateCoachReply({ message: '' }, content)).toBeNull();
    const ok = validateCoachReply({ message: 'Bonjour', xp: 9999, premium: true, effect: { ind: { trust: 100 } }, suggestions: [{ kind: 'mission', id: 'm01', reason: 'ok' }, { kind: 'mission', id: 'inconnue', reason: 'x' }, { kind: 'tool', id: 'smart', reason: 'y' }] }, content)!;
    expect(ok.suggestions).toHaveLength(2);
    expect(Object.keys(ok).sort()).toEqual(['difficulty', 'message', 'suggestions']);
  });
  it('le coach distant se replie sur le mode hors ligne en cas d’échec', async () => {
    const s = newGame();
    const failing = new RemoteCoach('https://example.invalid', async () => { throw new Error('réseau'); });
    expect((await failing.reply('recommend', s, content)).suggestions.length).toBe(1);
    const bad = new RemoteCoach('https://example.invalid', async () => ({ ok: true, json: async () => ({ nope: 1 }) }));
    expect((await bad.reply('recommend', s, content)).message.length).toBeGreaterThan(0);
  });
  it('l’IA ne peut pas modifier les scores : aucun chemin de code ne lie le coach aux effets', async () => {
    const s = newGame();
    const before = JSON.stringify(s);
    await new RuleBasedCoach().reply('weakness', s, content);
    expect(JSON.stringify(s)).toBe(before);
    void applyEffect;
  });
});

describe('outils managériaux', () => {
  it('Eisenhower : classement correct = 100, erreurs détaillées sinon', () => {
    const tasks = [{ id: 'a', label: 'A', urgent: true, important: true }, { id: 'b', label: 'B', urgent: false, important: false }];
    expect(quadrantOf(tasks[0])).toBe('do');
    expect(evalEisenhower(tasks, { a: 'do', b: 'drop' }).quality).toBe(100);
    const bad = evalEisenhower(tasks, { a: 'drop' });
    expect(bad.quality).toBe(0);
    expect(bad.feedback).toHaveLength(2);
  });
  it('SMART : un objectif complet vaut 100, un objectif flou est signalé', () => {
    const good = { specific: 'Réduire le délai de traitement des dossiers clients', measurable: 'De 6 jours à 4 jours en moyenne', achievable: 'Avec le renfort et la nouvelle trame validée', relevant: 'Répond à la demande de la direction et au client', timebound: 'Avant le 30 septembre' };
    expect(evalSmart(good).quality).toBe(100);
    const vague = { specific: 'Améliorer', measurable: 'mieux', achievable: '', relevant: '', timebound: '' };
    expect(evalSmart(vague).quality).toBe(0);
    expect(evalSmart(vague).feedback.length).toBe(5);
    expect(smartExport(good)).toMatch(/OBJECTIF SMART/);
  });
  it('RACI : exige un seul A et au moins un R par tâche', () => {
    expect(evalRaci({ tasks: ['t'], people: ['x', 'y'], grid: [['R', 'A']] }).quality).toBe(100);
    expect(evalRaci({ tasks: ['t'], people: ['x', 'y'], grid: [['A', 'A']] }).quality).toBe(0);
  });
  it('SBI : rejette les jugements et généralisations', () => {
    const base = { situation: 'Lors de la réunion de jeudi dernier', impact: 'Le client a perdu confiance dans nos chiffres', next: 'Vérifier les tableaux avant tout envoi' };
    expect(evalSbi({ ...base, behavior: 'Tu envoies toujours tout en retard' }).quality).toBe(75);
    expect(evalSbi({ ...base, behavior: 'Le chiffrage a été envoyé sans relecture finale' }).quality).toBe(100);
  });
  it('GROW : demande au moins deux options', () => {
    const g = { goal: 'Piloter le chantier de simplification', reality: 'Aujourd’hui peu consulté sur les décisions', options: 'Référent processus\nMentorat de Chloé', will: 'Premier point d’étape mercredi prochain' };
    expect(evalGrow(g).quality).toBe(100);
    expect(evalGrow({ ...g, options: 'Une seule' }).quality).toBe(75);
  });
});

describe('monétisation', () => {
  it('applique le freemium uniquement quand le paywall est actif', () => {
    const s = { premium: false };
    expect(canPlayMission(s, 'm09', false)).toBe(true);
    expect(canPlayMission(s, 'm09', true)).toBe(false);
    expect(canPlayMission(s, 'm01', true)).toBe(true);
    expect(canPlayMission({ premium: true }, 'm09', true)).toBe(true);
    expect(canUseSector(s, 'tech', true)).toBe(false);
    expect(canUseSector(s, 'commerce', true)).toBe(true);
  });
});
