import test from 'node:test';
import assert from 'node:assert/strict';
import type { Lesson, VocabWord } from '../types/hsk';
import { searchCurriculum } from './searchCurriculum';

const lessons: Lesson[] = [
  {
    id: 'l1',
    hskLevel: 1,
    order: 1,
    title: 'Chào hỏi & Làm quen',
    description: 'Giao tiếp cơ bản',
    readingTitle: 'Làm quen',
    readingHanzi: '你好。',
    readingPinyin: 'Nǐ hǎo.',
    readingMeaning: 'Xin chào.',
    grammars: [
      {
        id: 'g1',
        title: 'Động từ 叫 (gọi là)',
        structure: 'Chủ ngữ + 叫 + Tên',
        explanation: 'Dùng để giới thiệu tên của bản thân hoặc hỏi tên người khác.',
        exampleHanzi: '我叫小芳。',
        examplePinyin: 'Wǒ jiào Xiǎofāng.',
        exampleMeaning: 'Tôi tên là Tiểu Phương.',
      },
    ],
    isPublished: true,
    createdBy: 'admin',
  },
  {
    id: 'l2',
    hskLevel: 2,
    order: 1,
    title: 'Ẩm thực bản nháp',
    description: 'Nháp',
    readingTitle: '',
    readingHanzi: '',
    readingPinyin: '',
    readingMeaning: '',
    grammars: [
      {
        id: 'g_draft',
        title: 'Ngữ pháp nháp',
        structure: 'Nháp',
        explanation: 'Không hiển thị bản nháp',
        exampleHanzi: '',
        examplePinyin: '',
        exampleMeaning: '',
      },
    ],
    isPublished: false,
    createdBy: 'admin',
  },
];

const words: VocabWord[] = [
  {
    id: 'w1',
    lessonId: 'l1',
    hskLevel: 1,
    order: 1,
    hanzi: '你好',
    pinyin: 'nǐ hǎo',
    meaning: 'Xin chào',
    exampleHanzi: '你好！',
    examplePinyin: 'Nǐ hǎo!',
    exampleMeaning: 'Xin chào!',
    sentenceTokens: ['你', '好'],
    isPublished: true,
  },
  {
    id: 'w2',
    lessonId: 'l1',
    hskLevel: 1,
    order: 2,
    hanzi: '谢谢',
    pinyin: 'xièxie',
    meaning: 'Cảm ơn',
    exampleHanzi: '谢谢你！',
    examplePinyin: 'Xièxie nǐ!',
    exampleMeaning: 'Cảm ơn bạn!',
    sentenceTokens: ['谢谢', '你'],
    isPublished: true,
  },
  {
    id: 'w3',
    lessonId: 'l2',
    hskLevel: 2,
    order: 1,
    hanzi: '吃饭',
    pinyin: 'chīfàn',
    meaning: 'Ăn cơm',
    exampleHanzi: '',
    examplePinyin: '',
    exampleMeaning: '',
    sentenceTokens: [],
    isPublished: false,
  },
];

test('searchCurriculum filters published lessons, words, and grammar points', () => {
  const byHanzi = searchCurriculum('谢谢', lessons, words);
  assert.equal(byHanzi.words.length, 1);
  assert.equal(byHanzi.words[0].id, 'w2');

  const byUntonedPinyin = searchCurriculum('ni hao', lessons, words);
  assert.equal(byUntonedPinyin.words.length, 1);
  assert.equal(byUntonedPinyin.words[0].id, 'w1');

  const byVietnameseNoAccent = searchCurriculum('cam on', lessons, words);
  assert.equal(byVietnameseNoAccent.words.length, 1);
  assert.equal(byVietnameseNoAccent.words[0].id, 'w2');

  const byLessonTitle = searchCurriculum('chao hoi', lessons, words);
  assert.equal(byLessonTitle.lessons.length, 1);
  assert.equal(byLessonTitle.lessons[0].id, 'l1');

  const byGrammarTitle = searchCurriculum('goi la', lessons, words);
  assert.equal(byGrammarTitle.grammars.length, 1);
  assert.equal(byGrammarTitle.grammars[0].grammar.id, 'g1');
  assert.equal(byGrammarTitle.grammars[0].lesson.id, 'l1');

  const byGrammarHanzi = searchCurriculum('叫', lessons, words);
  assert.equal(byGrammarHanzi.grammars.length, 1);
  assert.equal(byGrammarHanzi.grammars[0].grammar.id, 'g1');

  // Draft / unpublished items are excluded
  const draftCheck = searchCurriculum('吃饭', lessons, words);
  assert.equal(draftCheck.words.length, 0);

  const draftGrammarCheck = searchCurriculum('ngữ pháp nháp', lessons, words);
  assert.equal(draftGrammarCheck.grammars.length, 0);
});
