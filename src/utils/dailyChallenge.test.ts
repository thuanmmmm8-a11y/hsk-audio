import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DAILY_CHALLENGE_BONUS_POINTS,
  completeDailyChallengeTask,
  createInitialDailyChallenge,
  getDailyChallengeSummary,
  normalizeDailyChallengeState,
} from './dailyChallenge';

test('dailyChallenge tracks 0/3 to 3/3 and grants bonus points exactly once when all 3 tasks complete', () => {
  const today = '2026-12-11';
  let state = createInitialDailyChallenge(today);
  assert.equal(getDailyChallengeSummary(state).progressLabel, '0/3');
  assert.equal(getDailyChallengeSummary(state).isAllDone, false);

  const step1 = completeDailyChallengeTask(state, 'quiz', today);
  state = step1.nextState;
  assert.equal(step1.changed, true);
  assert.equal(step1.newlyCompletedAll, false);
  assert.equal(step1.bonusPoints, 0);
  assert.equal(getDailyChallengeSummary(state).progressLabel, '1/3');

  // Repeating same task does not change progress or re-award
  const repeatQuiz = completeDailyChallengeTask(state, 'quiz', today);
  assert.equal(repeatQuiz.changed, false);
  assert.equal(getDailyChallengeSummary(repeatQuiz.nextState).progressLabel, '1/3');

  const step2 = completeDailyChallengeTask(state, 'sentence', today);
  state = step2.nextState;
  assert.equal(getDailyChallengeSummary(state).progressLabel, '2/3');
  assert.equal(step2.newlyCompletedAll, false);

  const step3 = completeDailyChallengeTask(state, 'mistake', today);
  state = step3.nextState;
  assert.equal(step3.changed, true);
  assert.equal(step3.newlyCompletedAll, true);
  assert.equal(step3.bonusPoints, DAILY_CHALLENGE_BONUS_POINTS);
  assert.equal(getDailyChallengeSummary(state).progressLabel, '3/3');
  assert.equal(getDailyChallengeSummary(state).isAllDone, true);

  // Subsequent tasks on the same day cannot double-claim reward
  const repeatMistake = completeDailyChallengeTask(state, 'mistake', today);
  assert.equal(repeatMistake.newlyCompletedAll, false);
  assert.equal(repeatMistake.bonusPoints, 0);
});

test('dailyChallenge automatically resets when dateKey changes to a new day', () => {
  const yesterdayState = {
    dateKey: '2026-12-10',
    quizDone: true,
    sentenceDone: true,
    mistakeDone: true,
    rewardClaimed: true,
  };

  const reset = normalizeDailyChallengeState(yesterdayState, '2026-12-11');
  assert.equal(reset.dateKey, '2026-12-11');
  assert.equal(reset.quizDone, false);
  assert.equal(reset.sentenceDone, false);
  assert.equal(reset.mistakeDone, false);
  assert.equal(reset.rewardClaimed, false);
  assert.equal(getDailyChallengeSummary(reset).progressLabel, '0/3');

  const nextDayTask = completeDailyChallengeTask(yesterdayState, 'quiz', '2026-12-11');
  assert.equal(nextDayTask.nextState.dateKey, '2026-12-11');
  assert.equal(nextDayTask.nextState.quizDone, true);
  assert.equal(nextDayTask.nextState.sentenceDone, false);
  assert.equal(getDailyChallengeSummary(nextDayTask.nextState).progressLabel, '1/3');
});
