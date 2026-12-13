import assert from 'node:assert/strict';
import test from 'node:test';
import {
  TEST_COOLDOWN_MS,
  checkLevelExamEligibility,
  createDefaultHskConfigsMap,
  formatCooldownRemaining,
  getCumulativeLevelExamWords,
  getTestCooldownRemainingMs,
  isPinyinEnabledForLevel,
} from './hskSettings';
import type { Lesson, LessonProgress, VocabWord } from '../types/hsk';

const makeWord = (id: string, level: number, order: number, published = true): VocabWord => ({
  id,
  lessonId: `l_${level}`,
  hskLevel: level,
  order,
  hanzi: `词${id}`,
  pinyin: `ci${id}`,
  meaning: `nghia ${id}`,
  exampleHanzi: '',
  examplePinyin: '',
  exampleMeaning: '',
  sentenceTokens: [],
  isPublished: published,
});

const makeLesson = (id: string, level: number, order: number): Lesson => ({
  id,
  hskLevel: level,
  order,
  title: `Bài ${order}`,
  description: '',
  readingTitle: '',
  readingHanzi: '',
  readingPinyin: '',
  readingMeaning: '',
  grammars: [],
  isPublished: true,
  createdBy: 'admin',
});

test('getCumulativeLevelExamWords gathers published words from current and all lower HSK levels', () => {
  const words = [
    makeWord('w1', 1, 1),
    makeWord('w2', 1, 2),
    makeWord('w3', 2, 1),
    makeWord('w4', 2, 2, false), // unpublished excluded
    makeWord('w5', 3, 1),
  ];

  const hsk1Pool = getCumulativeLevelExamWords(1, words);
  assert.deepEqual(
    hsk1Pool.map((w) => w.id),
    ['w1', 'w2'],
  );

  const hsk2Pool = getCumulativeLevelExamWords(2, words);
  assert.deepEqual(
    hsk2Pool.map((w) => w.id),
    ['w1', 'w2', 'w3'],
  );
});

test('per-account 30-minute cooldown applies independently to mini and level tests', () => {
  const now = 1_700_000_000_000;
  const results = [
    { userId: 'u1', testType: 'mini' as const, createdAtMs: now - 10 * 60 * 1000 },
    { userId: 'u1', testType: 'level' as const, createdAtMs: now - 35 * 60 * 1000 },
    { userId: 'u2', testType: 'level' as const, createdAtMs: now - 2 * 60 * 1000 },
  ];

  const u1MiniRem = getTestCooldownRemainingMs({
    testType: 'mini',
    userId: 'u1',
    testResults: results,
    nowMs: now,
  });
  assert.equal(u1MiniRem, 20 * 60 * 1000);
  assert.equal(formatCooldownRemaining(u1MiniRem), '20:00');

  const u1LevelRem = getTestCooldownRemainingMs({
    testType: 'level',
    userId: 'u1',
    testResults: results,
    nowMs: now,
  });
  assert.equal(u1LevelRem, 0);

  const u2LevelRem = getTestCooldownRemainingMs({
    testType: 'level',
    userId: 'u2',
    testResults: results,
    nowMs: now,
  });
  assert.equal(u2LevelRem, TEST_COOLDOWN_MS - 2 * 60 * 1000);
});

test('checkLevelExamEligibility requires Tầng 9 Đỉnh phong, all published lessons dynamically, and locks HSK 2-9', () => {
  const sixLessons = [1, 2, 3, 4, 5, 6].map((n) => makeLesson(`b${n}`, 1, n));
  const makeDone = (lessonId: string): LessonProgress => ({
    userId: 'u1',
    lessonId,
    hskLevel: 1,
    vocabDone: true,
    translateDone: false,
    sentenceDone: false,
    writingDone: false,
    miniTestPassed: true,
    bestScore: 90,
  });

  const sixDoneMap = Object.fromEntries(sixLessons.map((l) => [l.id, makeDone(l.id)]));
  const legacyZeroCfg = {
    id: 'hsk_1',
    hskLevel: 1,
    showPinyin: false,
    requiredStageIndex: 0, // even if an older Firestore doc saved 0, Tầng 9 Đỉnh phong still applies
    minCompletedLessons: 0,
    updatedBy: 'admin',
  };

  // At Tầng 9 threshold (1080 tu vi) but NOT Đỉnh phong (1200 tu vi) -> still blocked
  const notPeakYet = checkLevelExamEligibility({
    hskLevel: 1,
    config: legacyZeroCfg,
    currentStageIndex: 8,
    currentMajorIndex: 1,
    tuVi: 1100,
    lessons: sixLessons,
    lessonProgressMap: sixDoneMap,
    testResults: [],
    userId: 'u1',
    nowMs: 1_700_000_000_000,
  });
  assert.equal(notPeakYet.allowed, false);
  assert.equal(notPeakYet.meetsStage, false);
  assert.equal(notPeakYet.requiredLessons, 6);

  // At Tầng 9 Đỉnh phong (1200 tu vi) AND passed all 6/6 lessons -> UNLOCKED
  const unlockedAt6 = checkLevelExamEligibility({
    hskLevel: 1,
    config: legacyZeroCfg,
    currentStageIndex: 8,
    currentMajorIndex: 1,
    tuVi: 1200,
    lessons: sixLessons,
    lessonProgressMap: sixDoneMap,
    testResults: [],
    userId: 'u1',
    nowMs: 1_700_000_000_000,
  });
  assert.equal(unlockedAt6.allowed, true);
  assert.equal(unlockedAt6.requiredLessons, 6);
  assert.equal(unlockedAt6.completedLessons, 6);

  // Admin adds Bài 7 -> requiredLessons auto-updates to 7 and exam locks until Bài 7 is passed
  const sevenLessons = [...sixLessons, makeLesson('b7', 1, 7)];
  const lockedAfterAdding7 = checkLevelExamEligibility({
    hskLevel: 1,
    config: legacyZeroCfg,
    currentStageIndex: 8,
    currentMajorIndex: 1,
    tuVi: 1200,
    lessons: sevenLessons,
    lessonProgressMap: sixDoneMap,
    testResults: [],
    userId: 'u1',
    nowMs: 1_700_000_000_000,
  });
  assert.equal(lockedAfterAdding7.allowed, false);
  assert.equal(lockedAfterAdding7.meetsLessons, false);
  assert.equal(lockedAfterAdding7.requiredLessons, 7);
  assert.equal(lockedAfterAdding7.completedLessons, 6);

  // HSK 2..9 must stay locked when empty or when learner is still in HSK 1
  const defaultConfigs = createDefaultHskConfigsMap();
  for (let lvl = 2; lvl <= 9; lvl += 1) {
    const emptyRes = checkLevelExamEligibility({
      hskLevel: lvl,
      config: defaultConfigs[lvl],
      currentStageIndex: 8,
      currentMajorIndex: 1,
      tuVi: 1200,
      lessons: sevenLessons,
      lessonProgressMap: sixDoneMap,
      testResults: [],
      userId: 'u1',
      nowMs: 1_700_000_000_000,
    });
    assert.equal(emptyRes.allowed, false);
    assert.equal(emptyRes.hasLessons, false);
    assert.equal(emptyRes.meetsStage, false);
  }

  assert.equal(isPinyinEnabledForLevel(1, { 1: legacyZeroCfg }), false);
  assert.equal(isPinyinEnabledForLevel(2, defaultConfigs), true);
});
