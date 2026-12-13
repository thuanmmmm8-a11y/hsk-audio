import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ONE_DAY_MS,
  calculateNextReview,
  createInitialSrs,
  getDueWords,
  getLessonCompletionPercent,
  getLevelCompletionPercent,
  getMistakeWords,
  resolveMistakeProgress,
  updateStreak,
} from './srs';
import { SEED_LESSON_HSK1_1, SEED_WORDS_HSK1_1 } from '../data/seedHsk1';

test('SM-2 expands interval on consecutive correct answers and resets to 1 day on wrong answer', () => {
  const now = 1_700_000_000_000;
  const word = SEED_WORDS_HSK1_1[0];
  let state = createInitialSrs('u1', word, now);

  // 1st review: good -> interval 1 day
  state = calculateNextReview(state, 'good', now);
  assert.equal(state.repetition, 1);
  assert.equal(state.interval, 1);
  assert.equal(state.correctCount, 1);
  assert.equal(state.wrongCount, 0);
  assert.equal(state.nextReviewAt, now + ONE_DAY_MS);

  // 2nd review: good -> interval 6 days, mastered = true
  const t2 = now + ONE_DAY_MS;
  state = calculateNextReview(state, 'good', t2);
  assert.equal(state.repetition, 2);
  assert.equal(state.interval, 6);
  assert.equal(state.mastered, true);
  assert.equal(state.nextReviewAt, t2 + 6 * ONE_DAY_MS);

  // 3rd review: easy -> interval grows beyond 6
  const t3 = t2 + 6 * ONE_DAY_MS;
  state = calculateNextReview(state, 'easy', t3);
  assert.equal(state.repetition, 3);
  assert.ok(state.interval > 6);

  // Wrong answer ('again') -> resets repetition to 0 and interval to 1 day
  const t4 = t3 + ONE_DAY_MS;
  state = calculateNextReview(state, 'again', t4);
  assert.equal(state.repetition, 0);
  assert.equal(state.interval, 1);
  assert.equal(state.wrongCount, 1);
  assert.equal(state.mastered, false);
  assert.equal(state.nextReviewAt, t4 + ONE_DAY_MS);
});

test('getDueWords and getMistakeWords filter and sort accurately', () => {
  const now = 1_700_000_000_000;
  const w1 = SEED_WORDS_HSK1_1[0];
  const w2 = SEED_WORDS_HSK1_1[1];
  const w3 = SEED_WORDS_HSK1_1[2];

  const srsMap = {
    [w1.id]: { ...createInitialSrs('u1', w1, now), nextReviewAt: now - 1000, wrongCount: 1 },
    [w2.id]: { ...createInitialSrs('u1', w2, now), nextReviewAt: now + 50000, wrongCount: 4 },
    [w3.id]: { ...createInitialSrs('u1', w3, now), nextReviewAt: now - 5000, wrongCount: 0 },
  };

  const due = getDueWords(SEED_WORDS_HSK1_1, srsMap, now);
  assert.deepEqual(
    due.map((d) => d.word.id),
    [w3.id, w1.id],
  );

  const mistakes = getMistakeWords(SEED_WORDS_HSK1_1, srsMap);
  assert.deepEqual(
    mistakes.map((m) => m.word.id),
    [w2.id, w1.id],
  );
});

test('updateStreak handles first day, same day, consecutive day, and missed gap', () => {
  assert.deepEqual(updateStreak(0, '', '2026-12-05'), {
    streakCount: 1,
    lastStudyDate: '2026-12-05',
  });
  assert.deepEqual(updateStreak(3, '2026-12-05', '2026-12-05'), {
    streakCount: 3,
    lastStudyDate: '2026-12-05',
  });
  assert.deepEqual(updateStreak(3, '2026-12-04', '2026-12-05'), {
    streakCount: 4,
    lastStudyDate: '2026-12-05',
  });
  assert.deepEqual(updateStreak(5, '2026-12-01', '2026-12-05'), {
    streakCount: 1,
    lastStudyDate: '2026-12-05',
  });
});

test('lesson and level completion percentages compute accurately', () => {
  const pct = getLessonCompletionPercent({
    userId: 'u1',
    lessonId: SEED_LESSON_HSK1_1.id,
    hskLevel: 1,
    vocabDone: true,
    translateDone: true,
    sentenceDone: false,
    writingDone: false,
    miniTestPassed: false,
    bestScore: 0,
  });
  assert.equal(pct, 40);

  const levelPct = getLevelCompletionPercent(1, [SEED_LESSON_HSK1_1], {
    [SEED_LESSON_HSK1_1.id]: {
      userId: 'u1',
      lessonId: SEED_LESSON_HSK1_1.id,
      hskLevel: 1,
      vocabDone: true,
      translateDone: true,
      sentenceDone: true,
      writingDone: true,
      miniTestPassed: false,
      bestScore: 70,
    },
  });
  assert.equal(levelPct, 80);
});

test('resolveMistakeProgress clears wrongCount once and prevents repeated resolution rewards', () => {
  const now = 1_700_000_000_000;
  const word = SEED_WORDS_HSK1_1[0];
  let progress = createInitialSrs('u1', word, now);

  // Wrong answer puts word into Tâm Ma Lục
  progress = calculateNextReview(progress, 'again', now);
  assert.equal(progress.wrongCount, 1);
  assert.equal(getMistakeWords([word], { [word.id]: progress }).length, 1);

  // First click on "Đã nhớ (+1)" resolves the mistake and advances SM-2 good interval
  const firstAttempt = resolveMistakeProgress(progress, now + 10_000);
  assert.equal(firstAttempt.resolved, true);
  assert.equal(firstAttempt.next.wrongCount, 0);
  assert.equal(firstAttempt.next.correctCount, 1);
  assert.equal(getMistakeWords([word], { [word.id]: firstAttempt.next }).length, 0);

  // Rapid duplicate call on already-resolved entry is a no-op
  const duplicateAttempt = resolveMistakeProgress(firstAttempt.next, now + 10_100);
  assert.equal(duplicateAttempt.resolved, false);
  assert.deepEqual(duplicateAttempt.next, firstAttempt.next);

  // Getting the word wrong again later puts it back into Tâm Ma Lục
  const relapsed = calculateNextReview(firstAttempt.next, 'again', now + ONE_DAY_MS);
  assert.equal(relapsed.wrongCount, 1);
  assert.equal(getMistakeWords([word], { [word.id]: relapsed }).length, 1);
});

