import type {
  Lesson,
  LessonProgress,
  SrsProgress,
  SrsRating,
  VocabWord,
} from '../types/hsk';

export const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export function ratingToQuality(rating: SrsRating): number {
  switch (rating) {
    case 'again':
      return 1;
    case 'hard':
      return 3;
    case 'good':
      return 4;
    case 'easy':
      return 5;
  }
}

export function createInitialSrs(
  userId: string,
  word: VocabWord,
  nowMs: number = Date.now(),
): SrsProgress {
  return {
    userId,
    wordId: word.id,
    lessonId: word.lessonId,
    hskLevel: word.hskLevel,
    interval: 1,
    repetition: 0,
    easeFactor: 2.5,
    nextReviewAt: nowMs,
    lastReviewedAt: 0,
    correctCount: 0,
    wrongCount: 0,
    mastered: false,
  };
}

/**
 * Simple SM-2 spaced repetition update:
 * - Wrong (rating 'again' or quality < 3): resets repetition to 0, interval to 1 day, increments wrongCount.
 * - Correct (quality >= 3): expands interval (1 -> 6 -> round(interval * EF)), updates EF >= 1.3, increments correctCount.
 */
export function calculateNextReview(
  prev: SrsProgress,
  rating: SrsRating,
  nowMs: number = Date.now(),
): SrsProgress {
  const quality = ratingToQuality(rating);

  // Update ease factor via SM-2 formula, clamped between 1.3 and 4.0
  const delta = 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02);
  const nextEaseFactor = Math.min(4.0, Math.max(1.3, Number((prev.easeFactor + delta).toFixed(2))));

  if (quality < 3) {
    return {
      ...prev,
      repetition: 0,
      interval: 1,
      easeFactor: nextEaseFactor,
      nextReviewAt: nowMs + ONE_DAY_MS,
      lastReviewedAt: nowMs,
      wrongCount: prev.wrongCount + 1,
      mastered: false,
    };
  }

  const nextRepetition = prev.repetition + 1;
  let nextInterval: number;
  if (nextRepetition === 1) {
    nextInterval = 1;
  } else if (nextRepetition === 2) {
    nextInterval = 6;
  } else {
    const multiplier = rating === 'hard' ? 1.2 : rating === 'easy' ? 1.3 * nextEaseFactor : nextEaseFactor;
    nextInterval = Math.max(prev.interval + 1, Math.round(prev.interval * multiplier));
  }

  const nextCorrect = prev.correctCount + 1;
  const mastered = nextRepetition >= 2 && nextInterval >= 6;

  return {
    ...prev,
    repetition: nextRepetition,
    interval: Math.min(36500, nextInterval),
    easeFactor: nextEaseFactor,
    nextReviewAt: nowMs + nextInterval * ONE_DAY_MS,
    lastReviewedAt: nowMs,
    correctCount: nextCorrect,
    mastered,
  };
}

/**
 * Resolves a word in Tâm Ma Lục ("Đã nhớ") exactly once:
 * clears wrongCount so it leaves the mistake list immediately and cannot be spammed for Tu Vi.
 * If the user misses the word again later ('again'), wrongCount increments back to 1.
 */
export function resolveMistakeProgress(
  prev: SrsProgress,
  nowMs: number = Date.now(),
): { next: SrsProgress; resolved: boolean } {
  if (prev.wrongCount <= 0) {
    return { next: prev, resolved: false };
  }
  const reviewed = calculateNextReview(prev, 'good', nowMs);
  return {
    next: {
      ...reviewed,
      wrongCount: 0,
    },
    resolved: true,
  };
}

export function getDueWords(
  words: VocabWord[],
  srsMap: Record<string, SrsProgress>,
  nowMs: number = Date.now(),
): Array<{ word: VocabWord; srs: SrsProgress }> {
  const items: Array<{ word: VocabWord; srs: SrsProgress }> = [];
  for (const word of words) {
    const srs = srsMap[word.id];
    if (srs && srs.nextReviewAt <= nowMs) {
      items.push({ word, srs });
    }
  }
  return items.sort((a, b) => a.srs.nextReviewAt - b.srs.nextReviewAt);
}

export function getMistakeWords(
  words: VocabWord[],
  srsMap: Record<string, SrsProgress>,
): Array<{ word: VocabWord; srs: SrsProgress }> {
  const items: Array<{ word: VocabWord; srs: SrsProgress }> = [];
  for (const word of words) {
    const srs = srsMap[word.id];
    if (srs && srs.wrongCount > 0) {
      items.push({ word, srs });
    }
  }
  return items.sort((a, b) => {
    if (b.srs.wrongCount !== a.srs.wrongCount) {
      return b.srs.wrongCount - a.srs.wrongCount;
    }
    return b.srs.lastReviewedAt - a.srs.lastReviewedAt;
  });
}

export function getTodayISODate(nowMs: number = Date.now()): string {
  const d = new Date(nowMs);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function updateStreak(
  prevStreak: number,
  lastStudyDateISO: string,
  todayISO: string,
): { streakCount: number; lastStudyDate: string } {
  if (!lastStudyDateISO) {
    return { streakCount: 1, lastStudyDate: todayISO };
  }
  if (lastStudyDateISO === todayISO) {
    return { streakCount: Math.max(1, prevStreak), lastStudyDate: todayISO };
  }

  const prevMs = Date.parse(`${lastStudyDateISO}T00:00:00Z`);
  const todayMs = Date.parse(`${todayISO}T00:00:00Z`);
  if (Number.isNaN(prevMs) || Number.isNaN(todayMs)) {
    return { streakCount: 1, lastStudyDate: todayISO };
  }

  const diffDays = Math.round((todayMs - prevMs) / ONE_DAY_MS);
  if (diffDays === 1) {
    return { streakCount: Math.max(1, prevStreak) + 1, lastStudyDate: todayISO };
  }
  if (diffDays < 0) {
    // Do not regress if client clock shifted slightly
    return { streakCount: Math.max(1, prevStreak), lastStudyDate: lastStudyDateISO };
  }
  return { streakCount: 1, lastStudyDate: todayISO };
}

export function getLessonCompletionPercent(progress?: LessonProgress): number {
  if (!progress) return 0;
  const steps = [
    progress.vocabDone,
    progress.translateDone,
    progress.sentenceDone,
    progress.writingDone,
    progress.miniTestPassed,
  ];
  const doneCount = steps.filter(Boolean).length;
  return Math.round((doneCount / steps.length) * 100);
}

export function getLevelCompletionPercent(
  level: number,
  lessons: Lesson[],
  progressMap: Record<string, LessonProgress>,
): number {
  const levelLessons = lessons.filter((l) => l.hskLevel === level && l.isPublished);
  if (levelLessons.length === 0) return 0;
  const total = levelLessons.reduce(
    (sum, lesson) => sum + getLessonCompletionPercent(progressMap[lesson.id]),
    0,
  );
  return Math.round(total / levelLessons.length);
}

export function getMasteredWordCount(srsMap: Record<string, SrsProgress>): number {
  return Object.values(srsMap).filter((s) => s.mastered).length;
}
