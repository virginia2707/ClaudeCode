import type { GameState } from '../engine/types';
import { SCHEMA_VERSION } from '../engine/game';
import type { KeyValueStorage } from './storage';

export const SLOT_IDS = ['auto', 'slot1', 'slot2', 'slot3'] as const;
export type SlotId = (typeof SLOT_IDS)[number];

export interface SlotMeta { id: SlotId; savedAt: number; name: string; day: number; grade: number; xp: number; version: number }
interface Envelope { version: number; savedAt: number; checksum: number; state: GameState }

const key = (id: SlotId) => `ms.save.${id}`;

/** Somme de contrôle simple (détection de corruption, pas de sécurité). */
export function checksum(s: string): number {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return h >>> 0;
}

/** Migrations de schéma : ajouter une étape par version incrémentée. */
export function migrate(state: GameState, from: number): GameState {
  let s = state;
  if (from < 1) s = { ...s };
  s.schemaVersion = SCHEMA_VERSION;
  return s;
}

export class SaveManager {
  constructor(private storage: KeyValueStorage, private now: () => number = Date.now) {}

  async save(id: SlotId, state: GameState): Promise<void> {
    const body = JSON.stringify(state);
    const env: Envelope = { version: SCHEMA_VERSION, savedAt: this.now(), checksum: checksum(body), state };
    const tmpKey = key(id) + '.tmp';
    // écriture en deux temps : on n'écrase l'ancienne sauvegarde qu'une fois la nouvelle écrite
    await this.storage.setItem(tmpKey, JSON.stringify(env));
    await this.storage.setItem(key(id), JSON.stringify(env));
    await this.storage.removeItem(tmpKey);
  }

  async load(id: SlotId): Promise<GameState | null> {
    for (const k of [key(id), key(id) + '.tmp']) {
      const raw = await this.storage.getItem(k);
      if (!raw) continue;
      try {
        const env = JSON.parse(raw) as Envelope;
        if (checksum(JSON.stringify(env.state)) !== env.checksum) continue;
        return migrate(env.state, env.version);
      } catch { /* essayer la copie suivante */ }
    }
    return null;
  }

  async list(): Promise<SlotMeta[]> {
    const out: SlotMeta[] = [];
    for (const id of SLOT_IDS) {
      const raw = await this.storage.getItem(key(id));
      if (!raw) continue;
      try {
        const env = JSON.parse(raw) as Envelope;
        out.push({ id, savedAt: env.savedAt, name: env.state.profile.name, day: env.state.day, grade: env.state.grade, xp: env.state.xp, version: env.version });
      } catch { /* slot corrompu ignoré */ }
    }
    return out;
  }

  async delete(id: SlotId): Promise<void> { await this.storage.removeItem(key(id)); await this.storage.removeItem(key(id) + '.tmp'); }

  /** Suppression de toutes les données locales (droit à l'effacement). */
  async deleteAll(): Promise<void> { for (const id of SLOT_IDS) await this.delete(id); }

  /** Export / import manuel d'une sauvegarde (texte JSON). */
  async exportSlot(id: SlotId): Promise<string | null> { return this.storage.getItem(key(id)); }
  async importSlot(id: SlotId, text: string): Promise<boolean> {
    try {
      const env = JSON.parse(text) as Envelope;
      if (!env.state || checksum(JSON.stringify(env.state)) !== env.checksum) return false;
      await this.storage.setItem(key(id), text);
      return true;
    } catch { return false; }
  }
}
