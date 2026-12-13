import assert from 'node:assert/strict';
import test from 'node:test';
import type { VocabWord } from '../types/hsk';
import {
  findInitialVocabIndex,
  findNextVocabIndex,
  isMeaningAnswerCorrect,
  validateVocabReadConfirmation,
} from './vocabCheck';

const SAMPLE_WORD: VocabWord = {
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
};

const MULTI_MEANING_WORD: VocabWord = {
  ...SAMPLE_WORD,
  id: 'w2',
  hanzi: '你',
  pinyin: 'nǐ',
  meaning: 'Bạn, anh, chị',
};

const WORD_LIST: VocabWord[] = [
  SAMPLE_WORD,
  MULTI_MEANING_WORD,
  { ...SAMPLE_WORD, id: 'w3', order: 3, hanzi: '谢谢', pinyin: 'xièxie', meaning: 'Cảm ơn' },
  { ...SAMPLE_WORD, id: 'w4', order: 4, hanzi: '再见', pinyin: 'zàijiàn', meaning: 'Tạm biệt' },
];

test('isMeaningAnswerCorrect matches exact phrase, synonym segments, and diacritic-tolerant input', () => {
  assert.equal(isMeaningAnswerCorrect('Xin chào', 'Xin chào'), true);
  assert.equal(isMeaningAnswerCorrect('xin chao', 'Xin chào'), true);
  assert.equal(isMeaningAnswerCorrect('bạn', MULTI_MEANING_WORD.meaning), true);
  assert.equal(isMeaningAnswerCorrect('anh', MULTI_MEANING_WORD.meaning), true);
  assert.equal(isMeaningAnswerCorrect('tạm biệt', 'Xin chào'), false);
  assert.equal(isMeaningAnswerCorrect('', 'Xin chào'), false);
});

test('validateVocabReadConfirmation requires listening plus both word and meaning', () => {
  assert.deepEqual(
    validateVocabReadConfirmation({
      hasListened: false,
      wordInput: '你好',
      meaningInput: 'Xin chào',
      word: SAMPLE_WORD,
    }),
    { ok: false, reason: 'not_listened' },
  );

  assert.deepEqual(
    validateVocabReadConfirmation({
      hasListened: true,
      wordInput: '再见',
      meaningInput: 'Xin chào',
      word: SAMPLE_WORD,
    }),
    { ok: false, reason: 'wrong_word' },
  );

  assert.deepEqual(
    validateVocabReadConfirmation({
      hasListened: true,
      wordInput: 'ni hao',
      meaningInput: 'Cảm ơn',
      word: SAMPLE_WORD,
    }),
    { ok: false, reason: 'wrong_meaning' },
  );

  assert.deepEqual(
    validateVocabReadConfirmation({
      hasListened: true,
      wordInput: '你好',
      meaningInput: 'xin chào',
      word: SAMPLE_WORD,
    }),
    { ok: true },
  );
});

test('findInitialVocabIndex and findNextVocabIndex step through unconfirmed words one by one', () => {
  assert.equal(findInitialVocabIndex(WORD_LIST, { w1: true }), 1);
  assert.equal(findInitialVocabIndex(WORD_LIST, { w1: true, w2: true, w3: true, w4: true }), 0);
  assert.equal(findInitialVocabIndex(WORD_LIST, { w1: true }, true), 0);

  // Confirming w1 advances to w2
  assert.equal(findNextVocabIndex(WORD_LIST, { w1: true }, 0), 1);
  // Confirming w3 when w2 is still unconfirmed checks forward (w4) first, then wraps around
  assert.equal(findNextVocabIndex(WORD_LIST, { w1: true, w3: true }, 2), 3);
  assert.equal(findNextVocabIndex(WORD_LIST, { w1: true, w3: true, w4: true }, 3), 1);
  // All confirmed stays cleanly on current word
  assert.equal(
    findNextVocabIndex(WORD_LIST, { w1: true, w2: true, w3: true, w4: true }, 1),
    1,
  );
});

