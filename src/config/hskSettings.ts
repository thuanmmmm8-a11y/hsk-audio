import {
  CULTIVATION_STAGES,
  getHskRealmInfo,
  getRealmPeakStageIndex,
  type CultivationStage,
} from './cultivation';
import type {
  HskLevelConfig,
  Lesson,
  LessonProgress,
  TestResult,
  VocabWord,
} from '../types/hsk';

export const TEST_COOLDOWN_MS = 30 * 60 * 1000; // 30 phút

export function getHskConfigDocId(hskLevel: number): string {
  return `hsk_${hskLevel}`;
}

export function createDefaultHskLevelConfig(hskLevel: number): HskLevelConfig {
  return {
    id: getHskConfigDocId(hskLevel),
    hskLevel,
    showPinyin: true,
    requiredStageIndex: getRealmPeakStageIndex(hskLevel),
    minCompletedLessons: 0,
    updatedBy: '',
  };
}

export function createDefaultHskConfigsMap(): Record<number, HskLevelConfig> {
  const map: Record<number, HskLevelConfig> = {};
  for (let lvl = 1; lvl <= 9; lvl += 1) {
    map[lvl] = createDefaultHskLevelConfig(lvl);
  }
  return map;
}

export function isPinyinEnabledForLevel(
  hskLevel: number,
  configsMap: Record<number, HskLevelConfig>,
): boolean {
  const cfg = configsMap[hskLevel];
  return cfg ? cfg.showPinyin : true;
}

/**
 * Thu thập toàn bộ từ mới đã xuất bản của cấp HSK được chọn VÀ tất cả cấp HSK thấp hơn.
 */
export function getCumulativeLevelExamWords(
  hskLevel: number,
  allWords: readonly VocabWord[],
): VocabWord[] {
  const seenIds = new Set<string>();
  return [...allWords]
    .filter((w) => w.isPublished && w.hskLevel >= 1 && w.hskLevel <= hskLevel)
    .sort((a, b) => a.hskLevel - b.hskLevel || a.order - b.order)
    .filter((w) => {
      if (seenIds.has(w.id)) return false;
      seenIds.add(w.id);
      return true;
    });
}

export function isLessonCompleted(progress?: LessonProgress): boolean {
  if (!progress) return false;
  return Boolean(
    progress.miniTestPassed ||
      (progress.vocabDone &&
        progress.translateDone &&
        progress.sentenceDone &&
        progress.writingDone),
  );
}

export function getPublishedLessonCountForLevel(
  hskLevel: number,
  lessons: readonly Lesson[],
): number {
  return lessons.filter((l) => l.isPublished && l.hskLevel === hskLevel).length;
}

export function getCompletedLessonCountForLevel(
  hskLevel: number,
  lessons: readonly Lesson[],
  lessonProgressMap: Record<string, LessonProgress>,
): number {
  return lessons.filter(
    (l) => l.isPublished && l.hskLevel === hskLevel && isLessonCompleted(lessonProgressMap[l.id]),
  ).length;
}

export function getTestCooldownRemainingMs(params: {
  testType: 'mini' | 'level';
  userId: string;
  testResults: readonly Pick<TestResult, 'userId' | 'testType' | 'createdAtMs'>[];
  nowMs?: number;
  cooldownMs?: number;
}): number {
  const {
    testType,
    userId,
    testResults,
    nowMs = Date.now(),
    cooldownMs = TEST_COOLDOWN_MS,
  } = params;

  let latestMs = 0;
  for (const r of testResults) {
    if (r.testType !== testType) continue;
    if (r.userId && userId && r.userId !== userId) continue;
    if (r.createdAtMs > latestMs) {
      latestMs = r.createdAtMs;
    }
  }

  if (latestMs <= 0) return 0;
  const elapsed = Math.max(0, nowMs - latestMs);
  return Math.max(0, cooldownMs - elapsed);
}

export function formatCooldownRemaining(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export interface LevelExamEligibility {
  allowed: boolean;
  hasLessons: boolean;
  meetsStage: boolean;
  meetsLessons: boolean;
  meetsCooldown: boolean;
  requiredStage: CultivationStage;
  requiredPeakTuVi: number;
  publishedLessonsCount: number;
  requiredLessons: number;
  completedLessons: number;
  cooldownRemainingMs: number;
}

export function checkLevelExamEligibility(params: {
  hskLevel: number;
  config?: HskLevelConfig;
  currentStageIndex: number;
  currentMajorIndex?: number;
  tuVi?: number;
  lessons: readonly Lesson[];
  lessonProgressMap: Record<string, LessonProgress>;
  testResults: readonly Pick<TestResult, 'userId' | 'testType' | 'createdAtMs'>[];
  userId: string;
  nowMs?: number;
}): LevelExamEligibility {
  const cfg = params.config || createDefaultHskLevelConfig(params.hskLevel);
  const realmPeakStageIdx = getRealmPeakStageIndex(params.hskLevel);
  const configuredStageIdx = Math.max(
    0,
    Math.min(CULTIVATION_STAGES.length - 1, Math.round(cfg.requiredStageIndex || 0)),
  );
  const effectiveStageIdx = Math.max(realmPeakStageIdx, configuredStageIdx);
  const requiredStage = CULTIVATION_STAGES[effectiveStageIdx];
  const requiredPeakTuVi = getHskRealmInfo(params.hskLevel).peakTuVi;

  const publishedLessonsCount = getPublishedLessonCountForLevel(params.hskLevel, params.lessons);
  const hasLessons = publishedLessonsCount > 0;
  const adminFloor = Math.max(0, Math.round(cfg.minCompletedLessons || 0));
  const requiredLessons = Math.max(publishedLessonsCount, adminFloor);
  const completedLessons = getCompletedLessonCountForLevel(
    params.hskLevel,
    params.lessons,
    params.lessonProgressMap,
  );
  const cooldownRemainingMs = getTestCooldownRemainingMs({
    testType: 'level',
    userId: params.userId,
    testResults: params.testResults,
    nowMs: params.nowMs,
  });

  const derivedMajor =
    params.currentMajorIndex ?? CULTIVATION_STAGES[Math.max(0, Math.min(CULTIVATION_STAGES.length - 1, params.currentStageIndex))]?.majorIndex ?? 1;
  const meetsTuViPeak = params.tuVi === undefined ? true : params.tuVi >= requiredPeakTuVi;
  const meetsStage =
    params.currentStageIndex >= effectiveStageIdx &&
    derivedMajor >= params.hskLevel &&
    meetsTuViPeak;
  const meetsLessons = hasLessons && completedLessons >= requiredLessons;
  const meetsCooldown = cooldownRemainingMs === 0;

  return {
    allowed: hasLessons && meetsStage && meetsLessons && meetsCooldown,
    hasLessons,
    meetsStage,
    meetsLessons,
    meetsCooldown,
    requiredStage,
    requiredPeakTuVi,
    publishedLessonsCount,
    requiredLessons,
    completedLessons,
    cooldownRemainingMs,
  };
}
