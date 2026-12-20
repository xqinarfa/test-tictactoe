import { ABC_CATEGORIES, ABC_DICTIONARY } from '../data/abcDictionary';
import type {
  AbcAnswerOutcome,
  AbcCategoryId,
  AbcCategoryMode,
  AbcPlayerState,
} from '../types/game';

export const ABC_INITIAL_LIVES = 3;
export const ABC_MIN_PLAYERS = 2;
export const ABC_MAX_PLAYERS = 6;
export const ABC_MIN_FINGERS = 1;
export const ABC_MAX_FINGERS = 10;
export const ABC_FINGERS_SECONDS = 10;
export const ABC_ANSWER_SECONDS = 15;

const DICTIONARY_SETS: Record<AbcCategoryId, Set<string>> = {
  buah: new Set(ABC_DICTIONARY.buah.map(normalizeAnswer)),
  hewan: new Set(ABC_DICTIONARY.hewan.map(normalizeAnswer)),
  negara: new Set(ABC_DICTIONARY.negara.map(normalizeAnswer)),
  kota: new Set(ABC_DICTIONARY.kota.map(normalizeAnswer)),
  makanan: new Set(ABC_DICTIONARY.makanan.map(normalizeAnswer)),
  benda: new Set(ABC_DICTIONARY.benda.map(normalizeAnswer)),
};

export function normalizeAnswer(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function pickCategoryForRound(
  mode: AbcCategoryMode,
  rng: () => number = Math.random,
): AbcCategoryId {
  if (mode !== 'random') return mode;
  const idx = Math.floor(rng() * ABC_CATEGORIES.length) % ABC_CATEGORIES.length;
  return ABC_CATEGORIES[idx].id;
}

export function getAvailableLetters(
  category: AbcCategoryId,
  usedLetters: readonly string[] = [],
): string[] {
  const allLetters = new Set<string>();
  for (const word of DICTIONARY_SETS[category]) {
    const first = word[0]?.toUpperCase();
    if (first && first >= 'A' && first <= 'Z') {
      allLetters.add(first);
    }
  }
  const sorted = Array.from(allLetters).sort();
  if (usedLetters.length === 0) return sorted;

  const usedSet = new Set(usedLetters.map((l) => l.toUpperCase()));
  const fresh = sorted.filter((letter) => !usedSet.has(letter));
  return fresh.length > 0 ? fresh : sorted;
}

export function pickAnchorLetter(
  availableLetters: readonly string[],
  rng: () => number = Math.random,
): string {
  if (availableLetters.length === 0) return 'A';
  const idx = Math.floor(rng() * availableLetters.length) % availableLetters.length;
  return availableLetters[idx];
}

/**
 * Menghitung huruf target dari huruf start (anchor) maju sebanyak totalFingers langkah
 * memutar di daftar huruf yang valid untuk kategori ronde ini.
 */
export function resolveTargetLetter(
  availableLetters: readonly string[],
  anchorLetter: string,
  totalFingers: number,
): string {
  if (availableLetters.length === 0) return 'A';
  const anchorIdx = Math.max(0, availableLetters.indexOf(anchorLetter.toUpperCase()));
  const steps = Math.max(1, Math.floor(totalFingers));
  const targetIdx = (anchorIdx + steps - 1) % availableLetters.length;
  return availableLetters[targetIdx];
}

export function validateAbcAnswer(
  category: AbcCategoryId,
  targetLetter: string,
  rawAnswer: string | null | undefined,
): AbcAnswerOutcome {
  if (!rawAnswer) return 'empty';
  const normalized = normalizeAnswer(rawAnswer);
  if (!normalized) return 'empty';

  const expectedInitial = targetLetter.toLowerCase()[0];
  if (!expectedInitial || normalized[0] !== expectedInitial) {
    return 'wrong';
  }

  return DICTIONARY_SETS[category].has(normalized) ? 'correct' : 'wrong';
}

export interface AbcRoundResultItem {
  id: string;
  outcome: AbcAnswerOutcome;
  nextLives: number;
}

export interface AbcRoundEvaluation {
  results: Record<string, AbcRoundResultItem>;
  aliveCountAfter: number;
  isGameOver: boolean;
  winnerIds: string[];
}

export function evaluateAbcRound(
  players: readonly AbcPlayerState[],
  category: AbcCategoryId,
  targetLetter: string,
): AbcRoundEvaluation {
  const results: Record<string, AbcRoundResultItem> = {};
  const aliveAfter: string[] = [];

  for (const player of players) {
    if (player.lives <= 0) {
      results[player.id] = {
        id: player.id,
        outcome: player.lastRoundOutcome ?? 'empty',
        nextLives: 0,
      };
      continue;
    }

    const outcome = validateAbcAnswer(category, targetLetter, player.answer);
    const nextLives =
      outcome === 'correct' ? player.lives : Math.max(0, player.lives - 1);

    results[player.id] = {
      id: player.id,
      outcome,
      nextLives,
    };

    if (nextLives > 0) {
      aliveAfter.push(player.id);
    }
  }

  const isGameOver = aliveAfter.length <= 1;
  return {
    results,
    aliveCountAfter: aliveAfter.length,
    isGameOver,
    winnerIds: isGameOver ? aliveAfter : [],
  };
}
