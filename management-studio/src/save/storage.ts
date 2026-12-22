/** Abstraction du stockage clé/valeur : AsyncStorage sur mobile/web, mémoire pour les tests. */
export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export class MemoryStorage implements KeyValueStorage {
  private data = new Map<string, string>();
  async getItem(k: string) { return this.data.get(k) ?? null; }
  async setItem(k: string, v: string) { this.data.set(k, v); }
  async removeItem(k: string) { this.data.delete(k); }
  /** Utilitaire de test : simule une corruption. */
  raw(k: string, v: string) { this.data.set(k, v); }
}
