import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildMemoryMatchDeck,
  calculateDuelEloDelta,
  checkDictationAnswer,
  createInitialGameHubStats,
  evaluatePinyinWordleGuess,
  evaluateShortWriting,
  extractTonePattern,
  GAME_TRIO_BONUS_POINTS,
  normalizePinyinForGame,
  recordGameSessionResult,
} from './gamesEngine.ts';
import { SEED_WORDS_HSK1_1 } from '../data/seedHsk1.ts';

test('normalizePinyinForGame strips tones, spaces, and punctuation consistently', () => {
  assert.equal(normalizePinyinForGame('Nǐ hǎo!'), 'nihao');
  assert.equal(normalizePinyinForGame('Xièxie'), 'xiexie');
  assert.equal(normalizePinyinForGame('lǚyóu'), 'luyou');
});

test('evaluatePinyinWordleGuess scores exact, present, and absent positions accurately', () => {
  assert.deepEqual(evaluatePinyinWordleGuess('nihao', 'nihao'), [
    'correct',
    'correct',
    'correct',
    'correct',
    'correct',
  ]);
  assert.deepEqual(evaluatePinyinWordleGuess('haoaa', 'nihao'), [
    'present',
    'absent',
    'present',
    'correct',
    'absent',
  ]);
});

test('recordGameSessionResult updates daily trio up to bonus threshold once per day', () => {
  let stats = createInitialGameHubStats('2026-12-11');
  const r1 = recordGameSessionResult(stats, {
    gameId: 'pinyin_rain',
    score: 120,
    todayDateKey: '2026-12-11',
  });
  assert.equal(r1.nextStats.dailyRoundsPlayed, 1);
  assert.equal(r1.newlyCompletedTrio, false);
  assert.equal(r1.trioBonusPoints, 0);

  const r2 = recordGameSessionResult(r1.nextStats, {
    gameId: 'pair_match',
    score: 90,
    todayDateKey: '2026-12-11',
  });
  assert.equal(r2.nextStats.dailyRoundsPlayed, 2);
  assert.equal(r2.newlyCompletedTrio, false);

  const r3 = recordGameSessionResult(r2.nextStats, {
    gameId: 'duel_1v1',
    score: 80,
    todayDateKey: '2026-12-11',
    eloDelta: calculateDuelEloDelta(8, 6),
  });
  assert.equal(r3.nextStats.dailyRoundsPlayed, 3);
  assert.equal(r3.newlyCompletedTrio, true);
  assert.equal(r3.trioBonusPoints, GAME_TRIO_BONUS_POINTS);
  assert.equal(r3.nextStats.elo, 1018);

  // Subsequent 4th round does not re-award bonus
  const r4 = recordGameSessionResult(r3.nextStats, {
    gameId: 'pinyin_rain',
    score: 150,
    todayDateKey: '2026-12-11',
  });
  assert.equal(r4.newlyCompletedTrio, false);
  assert.equal(r4.trioBonusPoints, 0);
  assert.equal(r4.nextStats.bestScores.pinyin_rain, 150);

  // New day resets daily counter while keeping Elo & best scores
  const nextDay = recordGameSessionResult(r4.nextStats, {
    gameId: 'wordle_hanngu',
    score: 60,
    todayDateKey: '2026-12-12',
  });
  assert.equal(nextDay.nextStats.dailyRoundsPlayed, 1);
  assert.equal(nextDay.nextStats.elo, 1018);
  assert.equal(nextDay.nextStats.bestScores.pinyin_rain, 150);
});

test('buildMemoryMatchDeck creates paired hanzi and meaning cards', () => {
  const deck = buildMemoryMatchDeck(SEED_WORDS_HSK1_1, 4);
  assert.equal(deck.length, 8);
  const hanziCount = deck.filter((c) => c.side === 'hanzi').length;
  const meaningCount = deck.filter((c) => c.side === 'meaning').length;
  assert.equal(hanziCount, 4);
  assert.equal(meaningCount, 4);
});

test('checkDictationAnswer, extractTonePattern, and evaluateShortWriting grade accurately', () => {
  assert.equal(checkDictationAnswer('谢谢', '谢谢', 'xièxie'), true);
  assert.equal(checkDictationAnswer('xie xie', '谢谢', 'xièxie'), true);
  assert.equal(checkDictationAnswer('nihao', '谢谢', 'xièxie'), false);

  assert.equal(extractTonePattern('nǐ hǎo'), '3-3');
  assert.equal(extractTonePattern('zàijiàn'), '4');
  assert.equal(extractTonePattern('lǎo shī'), '3-1');

  const writingOk = evaluateShortWriting('你好，我是越南人，谢谢！', ['你好', '谢谢']);
  assert.equal(writingOk.passed, true);
  assert.deepEqual(writingOk.matchedTargets, ['你好', '谢谢']);

  const writingShort = evaluateShortWriting('你好', ['你好']);
  assert.equal(writingShort.passed, false);
});
