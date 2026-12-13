import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLevelComprehensiveQuestions,
  buildTestQuestions,
  checkSentenceOrder,
  generateVocabChoices,
  gradeTestQuestions,
  isWriteRecallAnswerCorrect,
  shuffleTokensNonIdentical,
} from './quiz';
import { SEED_WORDS_HSK1_1 } from '../data/seedHsk1';

test('generateVocabChoices always includes target word and 3 unique distractors', () => {
  const target = SEED_WORDS_HSK1_1[0];
  const choices = generateVocabChoices(target, SEED_WORDS_HSK1_1, [], 4);
  assert.equal(choices.length, 4);
  assert.equal(choices.filter((c) => c.isCorrect).length, 1);
  assert.equal(new Set(choices.map((c) => c.wordId)).size, 4);
  assert.ok(choices.some((c) => c.wordId === target.id));
});

test('shuffleTokensNonIdentical changes order for multi-token sentences', () => {
  const tokens = ['你好，', '很', '高兴', '认识', '你。'];
  const shuffled = shuffleTokensNonIdentical(tokens);
  assert.equal(shuffled.length, tokens.length);
  assert.notEqual(shuffled.join('|'), tokens.join('|'));
  assert.equal(checkSentenceOrder(tokens, tokens), true);
  assert.equal(checkSentenceOrder(shuffled, tokens), false);
});

test('buildTestQuestions and gradeTestQuestions score and collect wrong items accurately', () => {
  const questions = buildTestQuestions(SEED_WORDS_HSK1_1, SEED_WORDS_HSK1_1, 6);
  assert.equal(questions.length, 6);

  const answers: Record<string, string> = {};
  questions.forEach((q, idx) => {
    if (idx < 4) {
      answers[q.id] = q.kind === 'vi_to_zh' ? q.word.id : q.kind === 'sentence_order' ? q.targetTokens.join('') : '';
    } else {
      if (q.kind === 'vi_to_zh') {
        const wrong = q.options.find((o) => !o.isCorrect)!;
        answers[q.id] = wrong.wordId;
      } else {
        answers[q.id] = 'sai';
      }
    }
  });

  const graded = gradeTestQuestions(questions, answers);
  assert.equal(graded.correctCount, 4);
  assert.equal(graded.totalQuestions, 6);
  assert.equal(graded.score, 67);
  assert.equal(graded.wrongItems.length, 2);
});

test('isWriteRecallAnswerCorrect accepts Hanzi, toned Pinyin, and untoned Pinyin', () => {
  const niHao = SEED_WORDS_HSK1_1[0]; // 你好 / nǐ hǎo
  assert.equal(isWriteRecallAnswerCorrect('你好', niHao), true);
  assert.equal(isWriteRecallAnswerCorrect('nǐ hǎo', niHao), true);
  assert.equal(isWriteRecallAnswerCorrect('ni hao', niHao), true);
  assert.equal(isWriteRecallAnswerCorrect('nihao', niHao), true);
  assert.equal(isWriteRecallAnswerCorrect('xiexie', niHao), false);
  assert.equal(isWriteRecallAnswerCorrect('', niHao), false);
});

test('buildLevelComprehensiveQuestions generates exact 50 questions across Nghe (17), Đọc (17), Viết (16)', () => {
  const questions = buildLevelComprehensiveQuestions(SEED_WORDS_HSK1_1, SEED_WORDS_HSK1_1);
  assert.equal(questions.length, 50);

  const nghe = questions.filter((q) => q.section === 'nghe');
  const doc = questions.filter((q) => q.section === 'doc');
  const viet = questions.filter((q) => q.section === 'viet');

  assert.equal(nghe.length, 17);
  assert.equal(doc.length, 17);
  assert.equal(viet.length, 16);

  // Answer 26 questions correctly (> 25) and leave rest blank
  const answers: Record<string, string> = {};
  questions.slice(0, 26).forEach((q) => {
    if (q.kind === 'listen_to_meaning' || q.kind === 'zh_to_vi' || q.kind === 'vi_to_zh') {
      answers[q.id] = q.word.id;
    } else if (q.kind === 'sentence_order') {
      answers[q.id] = q.targetTokens.join('');
    } else if (q.kind === 'write_recall') {
      answers[q.id] = q.word.hanzi;
    }
  });

  const graded = gradeTestQuestions(questions, answers);
  assert.equal(graded.correctCount, 26);
  assert.equal(graded.totalQuestions, 50);
  assert.equal(graded.wrongItems.length, 24);
});

test('gradeTestQuestions hides pinyin from wrongItems when includePinyin is false', () => {
  const questions = buildTestQuestions(SEED_WORDS_HSK1_1, SEED_WORDS_HSK1_1, 4);
  const wrongAnswers: Record<string, string> = {};
  for (const q of questions) {
    wrongAnswers[q.id] = 'khong-dung';
  }
  const gradedNoPinyin = gradeTestQuestions(questions, wrongAnswers, false);
  assert.equal(gradedNoPinyin.wrongItems.length, 4);
  for (const item of gradedNoPinyin.wrongItems) {
    assert.equal(item.pinyin, '');
    assert.equal(item.correctAnswer.includes('('), false);
  }
});

