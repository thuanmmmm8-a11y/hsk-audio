import type { VocabWord } from '../types/hsk';
import { getTodayISODate } from './srs';

export type GameId =
  | 'pinyin_rain'
  | 'hanzi_stroke'
  | 'sentence_bridge'
  | 'pair_match'
  | 'wordle_hanngu'
  | 'cloze_speed'
  | 'duel_1v1'
  | 'compound_mindmap';

export type WordleCellStatus = 'correct' | 'present' | 'absent';

export const GAME_TRIO_TARGET = 3;
export const GAME_TRIO_BONUS_POINTS = 15;

export interface GameHubStats {
  dateKey: string;
  dailyRoundsPlayed: number;
  dailyTrioClaimed: boolean;
  totalRoundsPlayed: number;
  elo: number;
  bestScores: Partial<Record<GameId, number>>;
}

export function getGameHubStorageKey(userId: string): string {
  return `hanngu_game_hub_v1_${userId || 'guest'}`;
}

export function createInitialGameHubStats(dateKey: string): GameHubStats {
  return {
    dateKey,
    dailyRoundsPlayed: 0,
    dailyTrioClaimed: false,
    totalRoundsPlayed: 0,
    elo: 1000,
    bestScores: {},
  };
}

export function normalizeGameHubStats(
  raw: Partial<GameHubStats> | null | undefined,
  todayDateKey: string,
): GameHubStats {
  if (!raw) return createInitialGameHubStats(todayDateKey);
  const sameDay = raw.dateKey === todayDateKey;
  return {
    dateKey: todayDateKey,
    dailyRoundsPlayed: sameDay ? Math.max(0, Number(raw.dailyRoundsPlayed) || 0) : 0,
    dailyTrioClaimed: sameDay ? Boolean(raw.dailyTrioClaimed) : false,
    totalRoundsPlayed: Math.max(0, Number(raw.totalRoundsPlayed) || 0),
    elo: Math.max(800, Number(raw.elo) || 1000),
    bestScores: raw.bestScores && typeof raw.bestScores === 'object' ? { ...raw.bestScores } : {},
  };
}

export function loadGameHubStats(
  userId: string,
  todayDateKey: string = getTodayISODate(),
): GameHubStats {
  if (typeof localStorage === 'undefined') {
    return createInitialGameHubStats(todayDateKey);
  }
  try {
    const raw = localStorage.getItem(getGameHubStorageKey(userId));
    if (!raw) return createInitialGameHubStats(todayDateKey);
    return normalizeGameHubStats(JSON.parse(raw) as Partial<GameHubStats>, todayDateKey);
  } catch {
    return createInitialGameHubStats(todayDateKey);
  }
}

export function saveGameHubStats(userId: string, stats: GameHubStats): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(getGameHubStorageKey(userId), JSON.stringify(stats));
  } catch {
    // Ignore storage quota errors
  }
}

export function recordGameSessionResult(
  prevStats: GameHubStats,
  params: {
    gameId: GameId;
    score: number;
    todayDateKey?: string;
    eloDelta?: number;
  },
): {
  nextStats: GameHubStats;
  newlyCompletedTrio: boolean;
  trioBonusPoints: number;
} {
  const today = params.todayDateKey || getTodayISODate();
  const base = normalizeGameHubStats(prevStats, today);
  const nextDailyRounds = base.dailyRoundsPlayed + 1;
  const newlyCompletedTrio = nextDailyRounds >= GAME_TRIO_TARGET && !base.dailyTrioClaimed;
  const prevBest = base.bestScores[params.gameId] ?? 0;

  const nextStats: GameHubStats = {
    dateKey: today,
    dailyRoundsPlayed: nextDailyRounds,
    dailyTrioClaimed: base.dailyTrioClaimed || newlyCompletedTrio,
    totalRoundsPlayed: base.totalRoundsPlayed + 1,
    elo: Math.max(800, base.elo + (params.eloDelta ?? 0)),
    bestScores: {
      ...base.bestScores,
      [params.gameId]: Math.max(prevBest, Math.max(0, Math.round(params.score))),
    },
  };

  return {
    nextStats,
    newlyCompletedTrio,
    trioBonusPoints: newlyCompletedTrio ? GAME_TRIO_BONUS_POINTS : 0,
  };
}

export function normalizePinyinForGame(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ü/gi, 'u')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toLowerCase();
}

export function pickGameWordPool(
  words: readonly VocabWord[],
  hskLevel: number | 'all',
  minCount = 6,
): VocabWord[] {
  const published = words.filter((w) => w.isPublished && w.hanzi.trim() && w.pinyin.trim());
  if (hskLevel === 'all') return published;
  const exact = published.filter((w) => w.hskLevel === hskLevel);
  if (exact.length >= minCount) return exact;
  const cumulative = published.filter((w) => w.hskLevel <= hskLevel);
  if (cumulative.length >= minCount) return cumulative;
  return published;
}

export interface MemoryMatchCard {
  uid: string;
  pairId: string;
  side: 'hanzi' | 'meaning';
  text: string;
  subText?: string;
  word: VocabWord;
}

export function buildMemoryMatchDeck(
  words: readonly VocabWord[],
  pairCount = 6,
): MemoryMatchCard[] {
  const candidates = [...words].sort(() => Math.random() - 0.5).slice(0, pairCount);
  const cards: MemoryMatchCard[] = [];
  candidates.forEach((word) => {
    cards.push({
      uid: `h_${word.id}`,
      pairId: word.id,
      side: 'hanzi',
      text: word.hanzi,
      word,
    });
    cards.push({
      uid: `m_${word.id}`,
      pairId: word.id,
      side: 'meaning',
      text: word.meaning,
      subText: word.pinyin,
      word,
    });
  });
  return cards.sort(() => Math.random() - 0.5);
}

export function evaluatePinyinWordleGuess(
  guess: string,
  target: string,
): WordleCellStatus[] {
  const gChars = Array.from(normalizePinyinForGame(guess));
  const tChars = Array.from(normalizePinyinForGame(target));
  const result: WordleCellStatus[] = Array(tChars.length).fill('absent');
  const remaining: Record<string, number> = {};

  for (let i = 0; i < tChars.length; i += 1) {
    if (gChars[i] === tChars[i]) {
      result[i] = 'correct';
    } else {
      const ch = tChars[i];
      remaining[ch] = (remaining[ch] || 0) + 1;
    }
  }

  for (let i = 0; i < tChars.length; i += 1) {
    if (result[i] === 'correct') continue;
    const ch = gChars[i];
    if (ch && remaining[ch] && remaining[ch] > 0) {
      result[i] = 'present';
      remaining[ch] -= 1;
    }
  }

  return result;
}

export function calculateDuelEloDelta(playerScore: number, botScore: number): number {
  if (playerScore > botScore) return 18;
  if (playerScore === botScore) return 2;
  return -10;
}

export function getEloRankLabel(elo: number): string {
  if (elo >= 1450) return 'Kiện tướng HSK';
  if (elo >= 1250) return 'Tinh anh';
  if (elo >= 1100) return 'Thành thạo';
  if (elo >= 1020) return 'Tăng tốc';
  return 'Tập sự';
}

export function checkDictationAnswer(
  userInput: string,
  targetHanzi: string,
  targetPinyin: string,
): boolean {
  const clean = userInput.trim();
  if (!clean) return false;
  const cleanHanziInput = clean.replace(/[\s，。！？,.!?]/g, '');
  const cleanTargetHanzi = targetHanzi.replace(/[\s，。！？,.!?]/g, '');
  if (cleanHanziInput === cleanTargetHanzi) return true;
  const normInput = normalizePinyinForGame(clean);
  const normTarget = normalizePinyinForGame(targetPinyin);
  return normInput.length > 0 && normInput === normTarget;
}

const TONE_MARK_MAP: Record<string, number> = {
  ā: 1, ē: 1, ī: 1, ō: 1, ū: 1, ǖ: 1,
  á: 2, é: 2, í: 2, ó: 2, ú: 2, ǘ: 2,
  ǎ: 3, ě: 3, ǐ: 3, ǒ: 3, ǔ: 3, ǚ: 3,
  à: 4, è: 4, ì: 4, ò: 4, ù: 4, ǜ: 4,
};

export function extractTonePattern(pinyin: string): string {
  const syllables = pinyin
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  if (syllables.length === 0) return '';
  return syllables
    .map((syl) => {
      for (const ch of Array.from(syl)) {
        if (TONE_MARK_MAP[ch]) return String(TONE_MARK_MAP[ch]);
      }
      return '5';
    })
    .join('-');
}

export function evaluateShortWriting(
  text: string,
  targetHanziList: readonly string[],
): {
  charCount: number;
  hanziCount: number;
  matchedTargets: string[];
  passed: boolean;
} {
  const trimmed = text.trim();
  const hanziChars = trimmed.match(/[\u4E00-\u9FFF]/g) || [];
  const matchedTargets = targetHanziList.filter(
    (target) => target.trim() && trimmed.includes(target.trim()),
  );
  return {
    charCount: Array.from(trimmed).length,
    hanziCount: hanziChars.length,
    matchedTargets,
    passed: hanziChars.length >= 4 && matchedTargets.length >= 1,
  };
}
