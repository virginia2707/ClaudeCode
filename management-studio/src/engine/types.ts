/**
 * Types du moteur Management Studio.
 * Le moteur est du TypeScript pur : aucune dépendance à React / React Native,
 * ce qui permet de le tester sous Node et de le réutiliser côté serveur.
 */

export const INDICATOR_KEYS = [
  'motivation', 'trust', 'productivity', 'quality', 'cohesion',
  'workload', 'customerSatisfaction', 'finance', 'reputation', 'compliance',
] as const;
export type IndicatorKey = (typeof INDICATOR_KEYS)[number];
export type Indicators = Record<IndicatorKey, number>;

export const SKILL_KEYS = [
  'leadership', 'communication', 'delegation', 'organisation', 'conflict',
  'emotional', 'negotiation', 'decision', 'strategy', 'performance',
] as const;
export type SkillKey = (typeof SKILL_KEYS)[number];
export type SkillLevels = Record<SkillKey, number>;

export type NpcStat = 'trust' | 'motivation' | 'satisfaction' | 'workload';
export const NPC_STATS: NpcStat[] = ['trust', 'motivation', 'satisfaction', 'workload'];

export type ProSkill = 'technical' | 'relational' | 'organisation' | 'client' | 'analysis';

export type RoomId =
  | 'office' | 'openspace' | 'meeting' | 'hr' | 'break' | 'direction' | 'training';
export const ROOM_IDS: RoomId[] = ['office', 'openspace', 'meeting', 'hr', 'break', 'direction', 'training'];

export type Op = '<' | '<=' | '>' | '>=' | '==' | '!=';

export type Condition =
  | { flag: string }
  | { info: string }
  | { done: string }
  | { not: Condition }
  | { all: Condition[] }
  | { any: Condition[] }
  | { ind: IndicatorKey; op: Op; value: number }
  | { npc: string; stat: NpcStat; op: Op; value: number }
  | { rel: [string, string]; op: Op; value: number }
  | { time: Op; value: number }
  | { points: Op; value: number }
  | { promise: string; status: 'pending' | 'kept' | 'broken' }
  | { completed: string };

export interface MemoryInput { npc: string; text: string; valence: -1 | 0 | 1 }

export interface PromiseInput { id: string; npc: string; text: string; inDays: number }

export interface DelayedInput { inDays: number; label: string; effect: Effect }

export interface Effect {
  ind?: Partial<Record<IndicatorKey, number>>;
  npc?: Record<string, Partial<Record<NpcStat, number>>>;
  rel?: { a: string; b: string; delta: number }[];
  /** Flags locaux à la mission, sauf préfixe `g:` (persistant sur la carrière). */
  flags?: string[];
  unflags?: string[];
  skills?: Partial<Record<SkillKey, number>>;
  points?: number;
  memory?: MemoryInput[];
  promise?: PromiseInput;
  fulfil?: string[];
  delayed?: DelayedInput[];
}

export interface Outcome { if?: Condition; text: string; effect?: Effect; points?: number }

export interface StrategyInfo { pros: string[]; cons: string[]; risks: string[] }

export type ToolId =
  | 'eisenhower' | 'smart' | 'raci' | 'sbi' | 'grow' | 'desc' | 'swot' | 'gantt'
  | 'pdca' | 'fivewhys' | 'kpi' | 'actionplan' | 'delegationgrid' | 'meetingmodel'
  | 'conflictgrid' | 'devplan';

export interface AssignTask {
  id: string; label: string; load: number; skill: ProSkill; difficulty: 1 | 2 | 3; critical?: boolean;
}
export interface AssignSpec { tasks: AssignTask[]; candidates: string[] }

export type ActionKind = 'investigate' | 'talk' | 'decision' | 'assign' | 'tool';

export interface Action {
  id: string;
  room: RoomId;
  kind: ActionKind;
  label: string;
  description?: string;
  cost: number;
  npc?: string;
  availableIf?: Condition;
  lockedHint?: string;
  /** Si présent, l'action est un email consultable dans la messagerie. */
  email?: { from: string; subject: string };
  reveals?: string[];
  revealText?: string;
  dialogue?: string;
  effect?: Effect;
  outcomes?: Outcome[];
  points?: number;
  tags?: SkillKey[];
  strategy?: StrategyInfo;
  /** Une seule action d'un même groupe peut être choisie (stratégies exclusives). */
  group?: string;
  assign?: AssignSpec;
  tool?: { id: ToolId; minQuality?: number; data?: unknown };
  /** Action répétable (par défaut : une seule fois). */
  repeatable?: boolean;
}

export interface DialogueChoice {
  text: string;
  if?: Condition;
  next?: string;
  effect?: Effect;
  points?: number;
  tags?: SkillKey[];
  hint?: string;
}
export interface DialogueVariant { if: Condition; text: string; emotion?: Emotion }
export type Emotion = 'neutral' | 'happy' | 'worried' | 'upset' | 'angry' | 'surprised';
export interface DialogueNode {
  speaker: string;
  emotion?: Emotion;
  text: string;
  variants?: DialogueVariant[];
  choices?: DialogueChoice[];
  next?: string;
  effect?: Effect;
  end?: boolean;
}
export interface Dialogue { id: string; start: string; nodes: Record<string, DialogueNode> }

export interface InfoItem { label: string; text: string; key?: boolean }

export interface MissionEvent {
  id: string; if: Condition; title: string; text: string; effect?: Effect;
}

export interface Ending { id: string; title: string; text: string; if?: Condition; tier: 'great' | 'good' | 'mixed' | 'poor' }

export interface Alternative { name: string; description: string; pros: string[]; cons: string[]; risks: string[] }

export interface DebriefNote { if: Condition; text: string }

export interface Walkthrough { name: string; steps: { action: string; choices?: number[]; assign?: Record<string, string>; toolQuality?: number }[] }

export interface Mission {
  id: string;
  world: number;
  order: number;
  title: string;
  difficulty: 1 | 2 | 3;
  minGrade: number;
  intro: { scene: RoomId; lines: string[] };
  context: string;
  npcs: string[];
  objectives: string[];
  dayGoals: string[];
  time: number;
  maxPoints: number;
  infos: Record<string, InfoItem>;
  actions: Action[];
  dialogues: Record<string, Dialogue>;
  events: MissionEvent[];
  endings: Ending[];
  alternatives: Alternative[];
  debriefNotes: DebriefNote[];
  tools: ToolId[];
  resources: string[];
  walkthroughs?: { best: Walkthrough; poor: Walkthrough };
  /** Mission finale du monde. */
  finale?: boolean;
}

export interface Resource { id: string; title: string; kind: 'fiche' | 'methode'; summary: string; steps: string[]; toolId?: ToolId; skills?: SkillKey[] }

export interface NpcDef {
  id: string; name: string; role: string; experience: number;
  skills: Record<ProSkill, number>;
  goals: string[]; needs: string[]; motivations: string[];
  base: Record<NpcStat, number>;
  look: { skin: string; hair: string; hairColor: string; outfit: string; accessory?: 'glasses' | 'none' };
  relations: Record<string, number>;
  bio: string;
}

export interface MemoryEntry { day: number; mission: string; text: string; valence: -1 | 0 | 1 }
export interface NpcState {
  trust: number; motivation: number; satisfaction: number; workload: number;
  memory: MemoryEntry[]; relations: Record<string, number>;
}

export interface PromiseState {
  id: string; npc: string; text: string; madeDay: number; dueDay: number; status: 'pending' | 'kept' | 'broken';
}

export interface DelayedState { dueDay: number; label: string; effect: Effect; source: string }

export interface LogEntry {
  kind: 'action' | 'dialogue' | 'event' | 'info' | 'delayed' | 'promise' | 'system';
  text: string;
  detail?: string;
  /** Variation observée des indicateurs pour cette entrée. */
  deltas?: Partial<Record<IndicatorKey, number>>;
  npcDeltas?: Record<string, Partial<Record<NpcStat, number>>>;
}

export interface ActiveDialogue { actionId: string; dialogueId: string; nodeId: string; transcript: { speaker: string; text: string; choice?: boolean }[] }

export interface MissionRun {
  missionId: string;
  timeLeft: number;
  done: string[];
  infos: string[];
  flags: string[];
  points: number;
  pointsLog: { source: string; points: number }[];
  mobilised: Partial<Record<SkillKey, number>>;
  firedEvents: string[];
  log: LogEntry[];
  briefing: LogEntry[];
  dialogue?: ActiveDialogue;
  toolResults: Record<string, number>;
  startIndicators: Indicators;
  startNpc: Record<string, { trust: number; motivation: number; satisfaction: number; workload: number }>;
  pendingNotifications: { title: string; text: string }[];
  finished: boolean;
  replay?: boolean;
}

export interface MissionResult {
  missionId: string;
  scorePct: number;
  points: number;
  stars: 0 | 1 | 2 | 3;
  endingId: string;
  xpGained: number;
  skillGains: Partial<Record<SkillKey, number>>;
  promoted?: number;
  newBadges: string[];
  debrief: Debrief;
  indicatorsBefore: Indicators;
  indicatorsAfter: Indicators;
  day: number;
}

export interface Debrief {
  summary: string;
  decisions: string[];
  ignoredInfos: { label: string; text: string }[];
  consequences: LogEntry[];
  skills: { skill: SkillKey; count: number }[];
  alternatives: Alternative[];
  longTermRisks: string[];
  recommendations: { text: string; resourceId?: string; toolId?: ToolId }[];
  notes: string[];
}

export interface Profile {
  name: string;
  sector: SectorId;
  experience: 'none' | 'junior' | 'confirmed';
  goals: string[];
  avatar: { skin: string; hair: string; hairColor: string; outfit: string; accessory: 'glasses' | 'none' };
}

export type SectorId =
  | 'commerce' | 'hotel' | 'tech' | 'services' | 'industry' | 'training' | 'agency' | 'international';

export interface Settings {
  sound: boolean; reduceMotion: boolean; theme: 'dark' | 'light'; textScale: 1 | 1.15 | 1.3;
  aiCoachEnabled: boolean; locale: 'fr' | 'en' | 'es' | 'it';
}

export interface CompletedInfo { best: number; stars: number; plays: number; endings: string[] }

export interface GameState {
  schemaVersion: number;
  createdAt: number;
  profile: Profile;
  day: number;
  indicators: Indicators;
  npcs: Record<string, NpcState>;
  skills: SkillLevels;
  xp: number;
  grade: number;
  completed: Record<string, CompletedInfo>;
  flags: string[];
  promises: PromiseState[];
  delayed: DelayedState[];
  badges: string[];
  history: MissionResult[];
  settings: Settings;
  premium: boolean;
  toolsUsed: Record<string, number>;
  run?: MissionRun;
}
