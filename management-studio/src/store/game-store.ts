import { create } from 'zustand';
import { loadContent } from '../content';
import type { Content } from '../engine/content-types';
import type {
  GameState, LogEntry, MissionResult, Profile, Settings, ToolId, NpcStat, IndicatorKey,
} from '../engine/types';
import {
  advanceDialogue, chooseDialogue, cloneState, createGame, finishMission, mergeReplay, performAction,
  startMission, startReplay, clearRun, type PerformOptions,
} from '../engine/game';
import { SaveManager, type SlotId, type SlotMeta } from '../save/save-manager';
import { asyncStorageAdapter } from '../save/async-storage';
import { setLocale } from '../i18n';
import { ENFORCE_PAYWALL, canPlayMission } from '../monetization/entitlements';

export type ScreenName =
  | 'splash' | 'intro' | 'avatar' | 'sector' | 'map' | 'office' | 'room' | 'dialogue' | 'decision' | 'assign'
  | 'tool' | 'mail' | 'team' | 'planner' | 'missions' | 'mission_intro' | 'report' | 'debrief' | 'skills'
  | 'toolbox' | 'resource' | 'coach' | 'shop' | 'settings' | 'saves';

export interface Nav { name: ScreenName; params?: Record<string, string | undefined> }

export interface Feedback {
  title: string; lines: string[];
  deltas?: Partial<Record<IndicatorKey, number>>;
  npcDeltas?: Record<string, Partial<Record<NpcStat, number>>>;
  notifications: { title: string; text: string }[];
}

interface Store {
  content: Content;
  game: GameState | null;
  sandbox: GameState | null;
  ready: boolean;
  nav: Nav[];
  feedback: Feedback[];
  plan: string[];
  draft: Partial<Profile>;
  lastResult: MissionResult | null;
  saves: SlotMeta[];
  error: string | null;

  boot(): Promise<void>;
  active(): GameState | null;
  go(name: ScreenName, params?: Nav['params']): void;
  replace(name: ScreenName, params?: Nav['params']): void;
  back(): void;
  reset(name: ScreenName, params?: Nav['params']): void;
  setDraft(p: Partial<Profile>): void;
  createCareer(profile: Profile): void;
  startMissionById(id: string, replay?: boolean): boolean;
  act(actionId: string, opts?: PerformOptions): { ok: boolean; dialogue: boolean };
  choose(i: number): void;
  advance(): void;
  finishDay(): MissionResult | null;
  abandonReplay(): void;
  dismissFeedback(): void;
  togglePlan(id: string): void;
  setSettings(p: Partial<Settings>): void;
  setPremium(v: boolean): void;
  refreshSaves(): Promise<void>;
  saveSlot(id: SlotId): Promise<void>;
  loadSlot(id: SlotId): Promise<boolean>;
  deleteSlot(id: SlotId): Promise<void>;
  exportSlot(id: SlotId): Promise<string | null>;
  importSlot(id: SlotId, text: string): Promise<boolean>;
  deleteEverything(): Promise<void>;
}

export const saveManager = new SaveManager(asyncStorageAdapter);

export const useStore = create<Store>((set, get) => {
  const persist = (g: GameState) => { void saveManager.save('auto', g).catch(() => set({ error: 'Sauvegarde automatique impossible.' })); };

  /** Applique une mutation sur une copie de l'état actif (partie ou bac à rejeu), puis publie. */
  const mutate = <T,>(fn: (s: GameState) => T): T => {
    const st = get();
    const base = st.sandbox ?? st.game;
    if (!base) throw new Error('Aucune partie.');
    const copy = cloneState(base);
    const r = fn(copy);
    if (st.sandbox) set({ sandbox: copy });
    else { set({ game: copy }); persist(copy); }
    return r;
  };

  const pushFeedback = (g: GameState, title: string, lines: string[], entry?: LogEntry) => {
    const run = g.run;
    const notifications = run ? run.pendingNotifications.splice(0) : [];
    if (!lines.length && !notifications.length && !(entry?.deltas && Object.keys(entry.deltas).length)) return;
    set((s) => ({ feedback: [...s.feedback, { title, lines, deltas: entry?.deltas, npcDeltas: entry?.npcDeltas, notifications }] }));
  };

  return {
    content: loadContent(), game: null, sandbox: null, ready: false, nav: [{ name: 'splash' }], feedback: [], plan: [],
    draft: {}, lastResult: null, saves: [], error: null,

    async boot() {
      try {
        const g = await saveManager.load('auto');
        if (g) setLocale(g.settings.locale);
        set({ game: g, ready: true, saves: await saveManager.list() });
      } catch { set({ ready: true }); }
    },
    active: () => get().sandbox ?? get().game,
    go: (name, params) => set((s) => ({ nav: [...s.nav, { name, params }] })),
    replace: (name, params) => set((s) => ({ nav: [...s.nav.slice(0, -1), { name, params }] })),
    back: () => set((s) => (s.nav.length > 1 ? { nav: s.nav.slice(0, -1) } : s)),
    reset: (name, params) => set({ nav: [{ name, params }] }),
    setDraft: (p) => set((s) => ({ draft: { ...s.draft, ...p } })),

    createCareer(profile) {
      const g = createGame(profile, get().content);
      setLocale(g.settings.locale);
      set({ game: g, sandbox: null, plan: [], lastResult: null, feedback: [] });
      persist(g);
    },

    startMissionById(id, replay = false) {
      const { content, game } = get();
      const m = content.missions[id];
      if (!game || !m) return false;
      if (!canPlayMission(game, id, ENFORCE_PAYWALL)) { set({ error: 'Mission Premium : voir la boutique.' }); return false; }
      if (replay) {
        try { set({ sandbox: startReplay(game, m, content), plan: [] }); } catch (e) { set({ error: (e as Error).message }); return false; }
        return true;
      }
      let ok = true;
      try {
        mutate((s) => { const r = startMission(s, m, content); if (!r.ok) { ok = false; set({ error: r.error ?? 'Impossible.' }); } });
      } catch { ok = false; }
      if (ok) set({ plan: [] });
      return ok;
    },

    act(actionId, opts) {
      const { content } = get();
      const act0 = get().active();
      const run = act0?.run;
      if (!run) return { ok: false, dialogue: false };
      const m = content.missions[run.missionId];
      const action = m.actions.find((a) => a.id === actionId);
      let res = { ok: false, dialogue: false };
      const knownBefore = [...run.infos];
      mutate((s) => {
        const r = performAction(s, m, content, actionId, opts);
        res = { ok: r.ok, dialogue: !!r.dialogueStarted };
        if (!r.ok) { set({ error: r.error ?? 'Action impossible.' }); return; }
        const entry = [...s.run!.log].reverse().find((l) => l.kind === 'action');
        const learned = s.run!.infos.filter((i) => !knownBefore.includes(i)).map((i) => `💡 ${m.infos[i].label} — ${m.infos[i].text}`);
        if (!r.dialogueStarted) pushFeedback(s, action?.label ?? 'Action', [...learned, ...r.lines], entry);
      });
      return res;
    },

    choose(i) {
      const { content } = get();
      const run = get().active()?.run;
      if (!run) return;
      const m = content.missions[run.missionId];
      mutate((s) => { chooseDialogue(s, m, i); });
      afterDialogue();
    },
    advance() {
      const { content } = get();
      const run = get().active()?.run;
      if (!run) return;
      const m = content.missions[run.missionId];
      mutate((s) => { advanceDialogue(s, m); });
      afterDialogue();
    },

    finishDay() {
      const { content } = get();
      const st = get();
      const run = st.active()?.run;
      if (!run) return null;
      const m = content.missions[run.missionId];
      let result: MissionResult | null = null;
      try {
        mutate((s) => { result = finishMission(s, m, content); clearRun(s); });
      } catch (e) { set({ error: (e as Error).message }); return null; }
      if (get().sandbox) {
        const g = cloneState(get().game!);
        mergeReplay(g, get().sandbox!);
        set({ game: g, sandbox: null });
        persist(g);
      }
      set({ lastResult: result });
      return result;
    },

    abandonReplay() { set({ sandbox: null }); },
    dismissFeedback: () => set((s) => ({ feedback: s.feedback.slice(1) })),
    togglePlan: (id) => set((s) => ({ plan: s.plan.includes(id) ? s.plan.filter((x) => x !== id) : [...s.plan, id] })),

    setSettings(p) {
      if (p.locale) setLocale(p.locale);
      const st = get();
      if (!st.game) return;
      const g = cloneState(st.game);
      g.settings = { ...g.settings, ...p };
      set({ game: g }); persist(g);
    },
    setPremium(v) {
      const st = get(); if (!st.game) return;
      const g = cloneState(st.game); g.premium = v; set({ game: g }); persist(g);
    },

    async refreshSaves() { set({ saves: await saveManager.list() }); },
    async saveSlot(id) { const g = get().game; if (!g) return; await saveManager.save(id, g); await get().refreshSaves(); },
    async loadSlot(id) {
      const g = await saveManager.load(id);
      if (!g) { set({ error: 'Sauvegarde introuvable ou corrompue.' }); return false; }
      setLocale(g.settings.locale);
      set({ game: g, sandbox: null, feedback: [], plan: [] });
      persist(g);
      return true;
    },
    async deleteSlot(id) { await saveManager.delete(id); await get().refreshSaves(); },
    exportSlot: (id) => saveManager.exportSlot(id),
    async importSlot(id, text) { const ok = await saveManager.importSlot(id, text); await get().refreshSaves(); return ok; },
    async deleteEverything() {
      await saveManager.deleteAll();
      set({ game: null, sandbox: null, saves: [], nav: [{ name: 'splash' }], feedback: [], plan: [], lastResult: null, draft: {} });
    },
  };

  function afterDialogue() {
    const g = get().active();
    if (g && !g.run?.dialogue) {
      const notifs = g.run ? g.run.pendingNotifications : [];
      if (notifs.length) {
        mutate((s) => { const n = s.run!.pendingNotifications.splice(0); set((st) => ({ feedback: [...st.feedback, { title: 'Après la conversation', lines: [], notifications: n }] })); });
      }
      get().back();
    }
  }
});

export type { ToolId };
