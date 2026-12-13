import test from 'node:test';
import assert from 'node:assert/strict';
import type { Lesson, LessonProgress, VocabWord } from '../types/hsk';
import {
  buildLevelBandStats,
  getBandForLevel,
  getNeutralHskLevelLabel,
  getNeutralStageLabel,
  getNeutralTitleInfo,
  pickContinueLesson,
} from './dashboard';

const sampleLessons: Lesson[] = [
  {
    id: 'l1',
    hskLevel: 1,
    order: 1,
    title: 'Chào hỏi',
    description: 'Bài 1',
    readingTitle: 'Đọc',
    readingHanzi: '你好',
    readingPinyin: 'Nǐ hǎo',
    readingMeaning: 'Xin chào',
    grammars: [],
    isPublished: true,
    createdBy: 'admin',
  },
  {
    id: 'l2',
    hskLevel: 1,
    order: 2,
    title: 'Gia đình',
    description: 'Bài 2',
    readingTitle: 'Đọc',
    readingHanzi: '爸爸妈妈',
    readingPinyin: 'Bàba māma',
    readingMeaning: 'Bố mẹ',
    grammars: [],
    isPublished: true,
    createdBy: 'admin',
  },
  {
    id: 'l4',
    hskLevel: 4,
    order: 1,
    title: 'Công việc',
    description: 'HSK 4',
    readingTitle: 'Đọc',
    readingHanzi: '工作',
    readingPinyin: 'Gōngzuò',
    readingMeaning: 'Công việc',
    grammars: [],
    isPublished: true,
    createdBy: 'admin',
  },
];

const sampleWords: VocabWord[] = [
  {
    id: 'w1',
    lessonId: 'l1',
    hskLevel: 1,
    order: 1,
    hanzi: '你好',
    pinyin: 'nǐ hǎo',
    meaning: 'Xin chào',
    exampleHanzi: '',
    examplePinyin: '',
    exampleMeaning: '',
    sentenceTokens: [],
    isPublished: true,
  },
  {
    id: 'w2',
    lessonId: 'l4',
    hskLevel: 4,
    order: 1,
    hanzi: '工作',
    pinyin: 'gōngzuò',
    meaning: 'Công việc',
    exampleHanzi: '',
    examplePinyin: '',
    exampleMeaning: '',
    sentenceTokens: [],
    isPublished: true,
  },
];

test('pickContinueLesson prioritizes in-progress lesson then next unstarted lesson', () => {
  const noProgress = pickContinueLesson(sampleLessons, {});
  assert.equal(noProgress?.lesson.id, 'l1');
  assert.equal(noProgress?.statusLabel, 'Bài tiếp theo');
  assert.equal(noProgress?.nextTab, 'vocab');

  const partialMap: Record<string, LessonProgress> = {
    l1: {
      userId: 'u1',
      lessonId: 'l1',
      hskLevel: 1,
      vocabDone: true,
      translateDone: true,
      sentenceDone: true,
      writingDone: true,
      miniTestPassed: true,
      bestScore: 100,
    },
    l2: {
      userId: 'u1',
      lessonId: 'l2',
      hskLevel: 1,
      vocabDone: true,
      translateDone: false,
      sentenceDone: false,
      writingDone: false,
      miniTestPassed: false,
      bestScore: 0,
    },
  };

  const inProgress = pickContinueLesson(sampleLessons, partialMap);
  assert.equal(inProgress?.lesson.id, 'l2');
  assert.equal(inProgress?.statusLabel, 'Đang học dở');
  assert.equal(inProgress?.nextTab, 'translate');
  assert.equal(inProgress?.completionPercent, 20);
});

test('buildLevelBandStats groups HSK 1-3, 4-6, and 7-9 accurately', () => {
  const stats = buildLevelBandStats(sampleLessons, sampleWords, {
    l1: {
      userId: 'u1',
      lessonId: 'l1',
      hskLevel: 1,
      vocabDone: true,
      translateDone: true,
      sentenceDone: true,
      writingDone: true,
      miniTestPassed: true,
      bestScore: 95,
    },
  });

  assert.equal(stats.length, 3);
  assert.equal(stats[0].band.title, 'HSK 1–3');
  assert.equal(stats[0].lessonCount, 2);
  assert.equal(stats[0].wordCount, 1);
  assert.equal(stats[0].completedLessonCount, 1);
  assert.equal(stats[0].completionPercent, 50);

  assert.equal(stats[1].band.title, 'HSK 4–6');
  assert.equal(stats[1].lessonCount, 1);
  assert.equal(stats[1].wordCount, 1);

  assert.equal(stats[2].band.title, 'HSK 7–9');
  assert.equal(stats[2].lessonCount, 0);

  assert.equal(getBandForLevel(5).id, '4-6');
  assert.equal(getBandForLevel(9).id, '7-9');
});

test('neutral HSK display helpers produce clean labels without cultivation terms', () => {
  assert.equal(getNeutralHskLevelLabel(1), 'HSK 1 · Sơ cấp 1');
  assert.equal(getNeutralStageLabel(2, 4, false), 'HSK 2 · Mốc 4/9');
  assert.equal(getNeutralStageLabel(1, 9, true), 'HSK 1 · Đạt mốc 9/9');
  const titleInfo = getNeutralTitleInfo(4, 2);
  assert.equal(titleInfo.levelIndex, 4);
  assert.equal(titleInfo.title, 'Trung cấp HSK 4');
});
