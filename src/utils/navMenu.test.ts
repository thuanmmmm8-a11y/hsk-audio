import test from 'node:test';
import assert from 'node:assert/strict';
import type { Lesson, SrsProgress, TestResult, VocabWord } from '../types/hsk';
import { buildMenuDescriptions, buildTopNavStats } from './navMenu';

const makeLesson = (overrides: Partial<Lesson> = {}): Lesson => ({
  id: 'l1',
  hskLevel: 1,
  order: 1,
  title: 'Bài 1',
  description: 'Mô tả',
  readingTitle: 'Bài đọc',
  readingHanzi: '你好。',
  readingPinyin: 'Nǐ hǎo.',
  readingMeaning: 'Xin chào.',
  grammars: [
    {
      id: 'g1',
      title: 'Cấu trúc',
      structure: 'A + B',
      explanation: 'Giải thích',
      exampleHanzi: '你好',
      examplePinyin: 'Nǐ hǎo',
      exampleMeaning: 'Xin chào',
    },
  ],
  isPublished: true,
  createdBy: 'admin',
  ...overrides,
});

const makeWord = (overrides: Partial<VocabWord> = {}): VocabWord => ({
  id: 'w1',
  lessonId: 'l1',
  hskLevel: 1,
  order: 1,
  hanzi: '你好',
  pinyin: 'nǐ hǎo',
  meaning: 'Xin chào',
  exampleHanzi: '你好吗？',
  examplePinyin: 'Nǐ hǎo ma?',
  exampleMeaning: 'Bạn khỏe không?',
  sentenceTokens: ['你', '好', '吗'],
  isPublished: true,
  ...overrides,
});

test('buildTopNavStats computes live published curriculum, SRS due, mistakes, and exam stats', () => {
  const now = 1_700_000_000_000;
  const lessons = [
    makeLesson({ id: 'l1', hskLevel: 1, isPublished: true }),
    makeLesson({ id: 'l2', hskLevel: 2, isPublished: true, grammars: [], readingHanzi: '' }),
    makeLesson({ id: 'l3', hskLevel: 1, isPublished: false }),
  ];
  const words = [
    makeWord({ id: 'w1', isPublished: true }),
    makeWord({ id: 'w2', isPublished: true, exampleHanzi: '' }),
    makeWord({ id: 'w3', isPublished: false }),
  ];
  const srsMap: Record<string, SrsProgress> = {
    w1: {
      userId: 'u1',
      wordId: 'w1',
      lessonId: 'l1',
      hskLevel: 1,
      repetition: 3,
      interval: 7,
      easeFactor: 2.5,
      nextReviewAt: now - 1000,
      lastReviewedAt: now - 10_000,
      correctCount: 3,
      wrongCount: 2,
      mastered: true,
    },
    w2: {
      userId: 'u1',
      wordId: 'w2',
      lessonId: 'l1',
      hskLevel: 1,
      repetition: 1,
      interval: 1,
      easeFactor: 2.5,
      nextReviewAt: now + 86_400_000,
      lastReviewedAt: now - 10_000,
      correctCount: 1,
      wrongCount: 0,
      mastered: false,
    },
  };
  const testResults: TestResult[] = [
    {
      id: 't1',
      userId: 'u1',
      testType: 'mini',
      hskLevel: 1,
      lessonId: 'l1',
      score: 80,
      correctCount: 8,
      totalQuestions: 10,
      durationSeconds: 45,
      wrongItems: [],
      createdAtMs: now,
    },
    {
      id: 't2',
      userId: 'u1',
      testType: 'level',
      hskLevel: 1,
      lessonId: 'hsk1_tong_hop',
      score: 40,
      correctCount: 20,
      totalQuestions: 50,
      durationSeconds: 300,
      wrongItems: [],
      createdAtMs: now,
    },
  ];

  const stats = buildTopNavStats({
    lessons,
    words,
    srsMap,
    testResults,
    selectedLevel: 1,
    nowMs: now,
  });

  assert.equal(stats.publishedLessonCount, 2);
  assert.equal(stats.selectedLevelLessonCount, 1);
  assert.equal(stats.publishedWordCount, 2);
  assert.equal(stats.masteredWordCount, 1);
  assert.equal(stats.grammarLessonCount, 1);
  assert.equal(stats.readingLessonCount, 1);
  assert.equal(stats.dueWordCount, 1);
  assert.equal(stats.mistakeWordCount, 1);
  assert.equal(stats.sentenceExerciseCount, 1);
  assert.equal(stats.passedExamCount, 1);
  assert.equal(stats.totalTestCount, 2);

  const desc = buildMenuDescriptions(stats, 1);
  assert.equal(desc.vocab, 'Từ vựng: 2 từ · Đã thuộc 1 từ');
  assert.equal(desc.mistakes, 'Sổ từ sai: 1 từ cần ôn lại');
  assert.equal(desc.reviewToday, 'Ôn hôm nay: 1 từ đến hạn SRS');
  assert.equal(desc.stories, 'Kho truyện: 8 truyện phân cấp HSK 1–6 có Audio');
  assert.equal(desc.games, 'Kho trò chơi: 8 trò chơi phản xạ, viết chữ & đấu 1v1');
});
