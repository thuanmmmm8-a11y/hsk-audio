export type DailyChallengeTask = 'quiz' | 'sentence' | 'mistake';

export interface DailyChallengeState {
  dateKey: string;
  quizDone: boolean;
  sentenceDone: boolean;
  mistakeDone: boolean;
  rewardClaimed: boolean;
}

export const DAILY_CHALLENGE_BONUS_POINTS = 15;

export function getDailyChallengeStorageKey(userId: string): string {
  return `hanngu_daily_challenge_v1_${userId || 'guest'}`;
}

export function createInitialDailyChallenge(dateKey: string): DailyChallengeState {
  return {
    dateKey,
    quizDone: false,
    sentenceDone: false,
    mistakeDone: false,
    rewardClaimed: false,
  };
}

export function normalizeDailyChallengeState(
  raw: Partial<DailyChallengeState> | null | undefined,
  todayDateKey: string,
): DailyChallengeState {
  if (!raw || raw.dateKey !== todayDateKey) {
    return createInitialDailyChallenge(todayDateKey);
  }
  return {
    dateKey: todayDateKey,
    quizDone: Boolean(raw.quizDone),
    sentenceDone: Boolean(raw.sentenceDone),
    mistakeDone: Boolean(raw.mistakeDone),
    rewardClaimed: Boolean(raw.rewardClaimed),
  };
}

export function loadDailyChallenge(userId: string, todayDateKey: string): DailyChallengeState {
  if (typeof localStorage === 'undefined') {
    return createInitialDailyChallenge(todayDateKey);
  }
  try {
    const raw = localStorage.getItem(getDailyChallengeStorageKey(userId));
    if (!raw) return createInitialDailyChallenge(todayDateKey);
    const parsed = JSON.parse(raw) as Partial<DailyChallengeState>;
    return normalizeDailyChallengeState(parsed, todayDateKey);
  } catch {
    return createInitialDailyChallenge(todayDateKey);
  }
}

export function saveDailyChallenge(userId: string, state: DailyChallengeState): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(getDailyChallengeStorageKey(userId), JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export interface DailyChallengeSummary {
  completedCount: number;
  totalCount: number;
  isAllDone: boolean;
  progressLabel: string;
}

export function getDailyChallengeSummary(state: DailyChallengeState): DailyChallengeSummary {
  const completedCount =
    (state.quizDone ? 1 : 0) +
    (state.sentenceDone ? 1 : 0) +
    (state.mistakeDone ? 1 : 0);
  const totalCount = 3;
  const isAllDone = completedCount === totalCount;
  return {
    completedCount,
    totalCount,
    isAllDone,
    progressLabel: `${completedCount}/${totalCount}`,
  };
}

export function completeDailyChallengeTask(
  prevState: DailyChallengeState,
  task: DailyChallengeTask,
  todayDateKey: string,
): {
  nextState: DailyChallengeState;
  changed: boolean;
  newlyCompletedAll: boolean;
  bonusPoints: number;
} {
  const current = normalizeDailyChallengeState(prevState, todayDateKey);
  const taskField: keyof Pick<DailyChallengeState, 'quizDone' | 'sentenceDone' | 'mistakeDone'> =
    task === 'quiz'
      ? 'quizDone'
      : task === 'sentence'
        ? 'sentenceDone'
        : 'mistakeDone';

  if (current[taskField]) {
    return {
      nextState: current,
      changed: false,
      newlyCompletedAll: false,
      bonusPoints: 0,
    };
  }

  const updated: DailyChallengeState = {
    ...current,
    [taskField]: true,
  };

  const allCompleted = updated.quizDone && updated.sentenceDone && updated.mistakeDone;
  const newlyCompletedAll = allCompleted && !updated.rewardClaimed;

  if (newlyCompletedAll) {
    updated.rewardClaimed = true;
  }

  return {
    nextState: updated,
    changed: true,
    newlyCompletedAll,
    bonusPoints: newlyCompletedAll ? DAILY_CHALLENGE_BONUS_POINTS : 0,
  };
}
