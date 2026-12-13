import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getExamConfirmationCopy,
  isExamNavigationLocked,
  resolveSubmittedTuViBreakdown,
} from './examSession.ts';

test('isExamNavigationLocked is true only while exam is actively running', () => {
  assert.equal(isExamNavigationLocked('confirm'), false);
  assert.equal(isExamNavigationLocked('active'), true);
  assert.equal(isExamNavigationLocked('submitted'), false);
});

test('forced exit awards only correct-answer Tu Vi and suppresses completion bonus', () => {
  const normalMini = resolveSubmittedTuViBreakdown({
    testType: 'mini',
    correctCount: 6,
    forcedExit: false,
  });
  assert.deepEqual(normalMini, {
    answerPoints: 6,
    bonusPoints: 8,
    totalEarned: 14,
  });

  const forcedMini = resolveSubmittedTuViBreakdown({
    testType: 'mini',
    correctCount: 2,
    forcedExit: true,
  });
  assert.deepEqual(forcedMini, {
    answerPoints: 2,
    bonusPoints: 0,
    totalEarned: 2,
  });

  const forcedLevelZero = resolveSubmittedTuViBreakdown({
    testType: 'level',
    correctCount: 0,
    forcedExit: true,
  });
  assert.deepEqual(forcedLevelZero, {
    answerPoints: 0,
    bonusPoints: 0,
    totalEarned: 0,
  });
});

test('confirmation copy clearly communicates entry confirmation and forced-submit rule', () => {
  const miniCopy = getExamConfirmationCopy('mini', 8);
  assert.match(miniCopy.heading, /Xác nhận vào thi/i);
  assert.ok(miniCopy.rules.some((r) => r.includes('nộp và tính điểm luôn')));

  const levelCopy = getExamConfirmationCopy('level', 50);
  assert.match(levelCopy.heading, /Xác nhận vào thi/i);
  assert.ok(levelCopy.rules.some((r) => r.includes('nộp và tính điểm luôn')));
});
