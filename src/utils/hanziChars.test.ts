import test from 'node:test';
import assert from 'node:assert/strict';
import {
  areAllCharsCompleted,
  extractHanziChars,
  getPadBoxSize,
  getPadBoxSizeClass,
  getPadPadding,
  getPadStrokeWidth,
} from './hanziChars';

test('extractHanziChars preserves all characters of compound words and strips punctuation', () => {
  assert.deepEqual(extractHanziChars('好'), ['好']);
  assert.deepEqual(extractHanziChars('你好'), ['你', '好']);
  assert.deepEqual(extractHanziChars('对不起'), ['对', '不', '起']);
  assert.deepEqual(extractHanziChars('没关系！ '), ['没', '关', '系']);
});

test('extractHanziChars falls back cleanly when input has no CJK characters', () => {
  assert.deepEqual(extractHanziChars(''), ['好']);
  assert.deepEqual(extractHanziChars('   '), ['好']);
  assert.deepEqual(extractHanziChars('A1'), ['A']);
});

test('getPadBoxSize fits 2 compound boxes side by side on 390px mobile without overflow', () => {
  const mobileSingle = getPadBoxSize(1, false);
  const mobileDouble = getPadBoxSize(2, false);
  const mobileTriple = getPadBoxSize(3, false);

  assert.equal(mobileSingle, 220);
  assert.equal(mobileDouble, 148);
  assert.equal(mobileTriple, 136);

  // Two 148px boxes + 12px gap = 308px, comfortably inside ~326px mobile inner container width
  assert.ok(mobileDouble * 2 + 12 <= 326);

  assert.equal(getPadBoxSize(1, true), 240);
  assert.equal(getPadBoxSize(2, true), 200);
  assert.equal(getPadBoxSize(3, true), 168);
});

test('getPadBoxSizeClass matches responsive pixel dimensions', () => {
  assert.equal(getPadBoxSizeClass(1), 'w-[220px] h-[220px] sm:w-[240px] sm:h-[240px]');
  assert.equal(getPadBoxSizeClass(2), 'w-[148px] h-[148px] sm:w-[200px] sm:h-[200px]');
  assert.equal(getPadBoxSizeClass(4), 'w-[136px] h-[136px] sm:w-[168px] sm:h-[168px]');
});

test('getPadPadding and getPadStrokeWidth scale proportionally with box size', () => {
  assert.ok(getPadPadding(148) >= 8);
  assert.ok(getPadPadding(240) > getPadPadding(148));
  assert.ok(getPadStrokeWidth(148) >= 10);
  assert.ok(getPadStrokeWidth(240) >= getPadStrokeWidth(148));
});

test('areAllCharsCompleted requires every character index in the compound word', () => {
  assert.equal(areAllCharsCompleted({}, 0), false);
  assert.equal(areAllCharsCompleted({ 0: true }, 2), false);
  assert.equal(areAllCharsCompleted({ 1: true }, 2), false);
  assert.equal(areAllCharsCompleted({ 0: true, 1: true }, 2), true);
  assert.equal(areAllCharsCompleted({ 0: true, 1: true, 2: false }, 3), false);
  assert.equal(areAllCharsCompleted({ 0: true, 1: true, 2: true }, 3), true);
});
