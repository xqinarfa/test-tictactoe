import type { Move } from '../types/game';

export type TTFlag = 'EXACT' | 'LOWERBOUND' | 'UPPERBOUND';

export interface TTEntry {
  hash: bigint;
  depth: number;
  score: number;
  flag: TTFlag;
  bestMove: Move | null;
}

export class TranspositionTable {
  private readonly table = new Map<bigint, TTEntry>();
  private readonly maxSize: number;

  constructor(maxSize = 100_000) {
    this.maxSize = maxSize;
  }

  get(hash: bigint): TTEntry | undefined {
    return this.table.get(hash);
  }

  set(entry: TTEntry): void {
    const existing = this.table.get(entry.hash);
    if (existing) {
      if (entry.depth >= existing.depth) {
        this.table.set(entry.hash, entry);
      }
      return;
    }

    if (this.table.size >= this.maxSize) {
      // Evict oldest inserted entry to keep memory bounded
      const oldestKey = this.table.keys().next().value;
      if (oldestKey !== undefined) {
        this.table.delete(oldestKey);
      }
    }

    this.table.set(entry.hash, entry);
  }

  clear(): void {
    this.table.clear();
  }

  get size(): number {
    return this.table.size;
  }
}
