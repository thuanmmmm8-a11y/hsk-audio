import test from 'node:test';
import assert from 'node:assert/strict';
import type { Lesson, VocabWord } from '../types/hsk';
import { getCumulativePriorWords } from './curriculumPool';

function makeLesson(id: string, hskLevel: number, order: number): Lesson {
  return {
    id,
    hskLevel,
    order,
    title: id,
    description: '',
    readingTitle: '',
    readingHanzi: '',
    readingPinyin: '',
    readingMeaning: '',
    grammars: [],
    isPublished: true,
    createdBy: 'admin',
  };
}

function makeWord(id: string, lessonId: string, hskLevel: number, hanzi: string): VocabWord {
  return {
    id,
    lessonId,
    hskLevel,
    order: 1,
    hanzi,
    pinyin: hanzi,
    meaning: hanzi,
    exampleHanzi: '',
    examplePinyin: '',
    exampleMeaning: '',
    sentenceTokens: [hanzi],
    isPublished: true,
  };
}

test('getCumulativePriorWords gathers earlier lessons in same level and all lower HSK levels', () => {
  const l1_1 = makeLesson('l1_1', 1, 1);
  const l1_2 = makeLesson('l1_2', 1, 2);
  const l1_10 = makeLesson('l1_10', 1, 10);
  const l2_1 = makeLesson('l2_1', 2, 1);
  const l2_2 = makeLesson('l2_2', 2, 2);
  const allLessons = [l1_1, l1_2, l1_10, l2_1, l2_2];

  const allWords = [
    makeWord('w1', 'l1_1', 1, '你好'),
    makeWord('w2', 'l1_2', 1, '谢谢'),
    makeWord('w3', 'l1_10', 1, '医生'),
    makeWord('w4', 'l2_1', 2, '旅游'),
    makeWord('w5', 'l2_2', 2, '机场'),
  ];

  // Studying HSK 1 Lesson 10 -> includes HSK 1 Lesson 1 & 2, excludes HSK 1 Lesson 10 & HSK 2
  const priorForL1_10 = getCumulativePriorWords(l1_10, allLessons, allWords);
  assert.deepEqual(
    priorForL1_10.map((w) => w.hanzi),
    ['你好', '谢谢'],
  );

  // Studying HSK 2 Lesson 1 -> includes all HSK 1 lessons, excludes HSK 2 Lesson 1 & 2
  const priorForL2_1 = getCumulativePriorWords(l2_1, allLessons, allWords);
  assert.deepEqual(
    priorForL2_1.map((w) => w.hanzi),
    ['你好', '谢谢', '医生'],
  );

  // Studying HSK 2 Lesson 2 -> includes all HSK 1 + HSK 2 Lesson 1
  const priorForL2_2 = getCumulativePriorWords(l2_2, allLessons, allWords);
  assert.deepEqual(
    priorForL2_2.map((w) => w.hanzi),
    ['你好', '谢谢', '医生', '旅游'],
  );
});
