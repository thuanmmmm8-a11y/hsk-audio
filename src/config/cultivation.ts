import type { TestResult } from '../types/hsk';

export type TierNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export type SubRealmName =
  | 'Tầng 1'
  | 'Tầng 2'
  | 'Tầng 3'
  | 'Tầng 4'
  | 'Tầng 5'
  | 'Tầng 6'
  | 'Tầng 7'
  | 'Tầng 8'
  | 'Tầng 9';

export interface MajorRealmConfig {
  id: number; // 1..9 matching HSK 1..9
  name: string;
  hanziTitle: string;
  sealChar: string;
  subtitle: string;
  /** Tu vi thresholds for [Tầng 1 .. Tầng 9] */
  thresholds: readonly [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  /** Tu vi required to reach Tầng 9 Đỉnh phong (and minimum tu vi to ascend to next realm) */
  peakTuVi: number;
}

export interface CultivationStage {
  stageIndex: number; // 0..80 (9 realms * 9 tiers)
  majorIndex: number; // 1..9
  tierIndex: number; // 1..9
  majorName: string;
  hanziTitle: string;
  sealChar: string;
  subRealm: SubRealmName;
  fullName: string;
  minTuVi: number;
}

export interface CultivationStatus {
  tuVi: number;
  currentStage: CultivationStage;
  nextStage: CultivationStage | null;
  currentRealm: MajorRealmConfig;
  realmPeakTuVi: number;
  displayFullName: string;
  progressPercent: number;
  tuViInStage: number;
  tuViNeededForNext: number;
  isAtRealmPeak: boolean;
  isBreakthroughBlockedByExam: boolean;
  hasPassedCurrentRealmExam: boolean;
  missingExamLevel: number | null;
  isMaxStage: boolean;
  isNearBreakthrough: boolean;
}

export interface BreakthroughEvent {
  fromStage: CultivationStage;
  toStage: CultivationStage;
  isMajorBreakthrough: boolean;
}

export const LEVEL_EXAM_TOTAL_QUESTIONS = 50;
export const LEVEL_EXAM_MIN_CORRECT = 26; // Phải hoàn thành ít nhất trên 25 câu (> 25/50)
export const LEVEL_LESSONS_TARGET = 15; // Mỗi cấp chuẩn 15 bài

/**
 * Bảng cấu hình ngưỡng Tu Vi & Phần thưởng Tu Tiên.
 * Mỗi đại cảnh giới chia thành 9 tầng (Tầng 1 -> Tầng 9 Đỉnh phong).
 * HSK 1 (Luyện Khí) gồm 15 bài (~300 từ mới), cần 1.200 tu vi để đạt Tầng 9 Đỉnh phong
 * và vượt qua bài kiểm tra tổng hợp Nghe - Đọc - Viết 50 câu (> 25 câu đúng) để đột phá Trúc Cơ.
 */
export const CULTIVATION_REWARDS = {
  CORRECT_ANSWER: 1, // Mọi câu trả lời đúng: +1 tu vi
  EXERCISE_COMPLETE_BONUS: 5, // Hoàn thành một phần bài tập trong chương
  MINI_TEST_COMPLETE_BONUS: 8, // Hoàn thành Mini Test cuối chương
  LEVEL_TEST_COMPLETE_BONUS: 15, // Hoàn thành Thiên Kiếp tổng hợp 50 câu cuối cấp HSK
  COMBO_THRESHOLD: 3, // Từ 3 câu đúng liên tiếp hiện "Linh khí cuồn cuộn x3!"
  NEAR_BREAKTHROUGH_THRESHOLD: 80, // Ngưỡng % tu vi kích hoạt pháp trận sắp đột phá
} as const;

export const SUB_REALMS: readonly SubRealmName[] = [
  'Tầng 1',
  'Tầng 2',
  'Tầng 3',
  'Tầng 4',
  'Tầng 5',
  'Tầng 6',
  'Tầng 7',
  'Tầng 8',
  'Tầng 9',
] as const;

export const CULTIVATION_REALMS: readonly MajorRealmConfig[] = [
  {
    id: 1,
    name: 'Luyện Khí',
    hanziTitle: '炼气',
    sealChar: '气',
    subtitle: 'Dẫn khí nhập thể · Nhập môn giao tiếp HSK 3.0',
    thresholds: [0, 100, 210, 330, 460, 600, 750, 910, 1080],
    peakTuVi: 1200,
  },
  {
    id: 2,
    name: 'Trúc Cơ',
    hanziTitle: '筑基',
    sealChar: '基',
    subtitle: 'Vững chắc đạo cơ · Giao tiếp sinh hoạt hằng ngày',
    thresholds: [1200, 1350, 1520, 1700, 1890, 2090, 2300, 2520, 2750],
    peakTuVi: 3000,
  },
  {
    id: 3,
    name: 'Kim Đan',
    hanziTitle: '金丹',
    sealChar: '丹',
    subtitle: 'Ngưng tụ kim đan · Trao đổi công việc và học tập',
    thresholds: [3000, 3240, 3500, 3780, 4070, 4370, 4680, 5000, 5340],
    peakTuVi: 5700,
  },
  {
    id: 4,
    name: 'Nguyên Anh',
    hanziTitle: '元婴',
    sealChar: '婴',
    subtitle: 'Nguyên thần sơ thành · Thảo luận chủ đề đa dạng, lưu loát',
    thresholds: [5700, 6050, 6420, 6810, 7220, 7650, 8100, 8560, 9020],
    peakTuVi: 9500,
  },
  {
    id: 5,
    name: 'Hóa Thần',
    hanziTitle: '化神',
    sealChar: '神',
    subtitle: 'Thần thức thông huyền · Đọc báo, diễn đạt chuyên sâu',
    thresholds: [9500, 9980, 10480, 11000, 11540, 12100, 12680, 13270, 13880],
    peakTuVi: 14500,
  },
  {
    id: 6,
    name: 'Luyện Hư',
    hanziTitle: '炼虚',
    sealChar: '虚',
    subtitle: 'Phản phác quy chân · Thành thạo học thuật & công việc',
    thresholds: [14500, 15120, 15770, 16450, 17160, 17900, 18660, 19430, 20210],
    peakTuVi: 21000,
  },
  {
    id: 7,
    name: 'Hợp Thể',
    hanziTitle: '合体',
    sealChar: '合',
    subtitle: 'Thiên nhân hợp nhất · Cao cấp I, văn phong tinh tế',
    thresholds: [21000, 21820, 22670, 23560, 24480, 25440, 26430, 27440, 28460],
    peakTuVi: 29500,
  },
  {
    id: 8,
    name: 'Đại Thừa',
    hanziTitle: '大乘',
    sealChar: '乘',
    subtitle: 'Công đức viên mãn · Cao cấp II, biên phiên dịch chuyên sâu',
    thresholds: [29500, 30580, 31700, 32860, 34060, 35300, 36580, 37880, 39180],
    peakTuVi: 40500,
  },
  {
    id: 9,
    name: 'Độ Kiếp',
    hanziTitle: '渡劫',
    sealChar: '劫',
    subtitle: 'Nghịch thiên phi thăng · Cao cấp III, trình độ bản ngữ toàn diện',
    thresholds: [40500, 41950, 43450, 45000, 46600, 48250, 49950, 51650, 53350],
    peakTuVi: 55000,
  },
] as const;

export const CULTIVATION_STAGES: readonly CultivationStage[] = CULTIVATION_REALMS.flatMap(
  (realm, realmIdx) =>
    SUB_REALMS.map((subRealm, subIdx) => ({
      stageIndex: realmIdx * 9 + subIdx,
      majorIndex: realm.id,
      tierIndex: subIdx + 1,
      majorName: realm.name,
      hanziTitle: realm.hanziTitle,
      sealChar: realm.sealChar,
      subRealm,
      fullName: `${realm.name} · ${subRealm}`,
      minTuVi: realm.thresholds[subIdx],
    })),
);

export function getHskRealmInfo(level: number): MajorRealmConfig {
  return CULTIVATION_REALMS.find((r) => r.id === level) || CULTIVATION_REALMS[0];
}

export function getHskRealmLabel(level: number): string {
  const realm = getHskRealmInfo(level);
  return `HSK ${level} · ${realm.name}`;
}

export interface RealmHonorTitle {
  realmIndex: number; // 1..9 matching HSK 1..9 major realms
  realmName: string;
  title: string;
  hanziBadge: string;
  tone: 'emerald' | 'azure' | 'amber' | 'crimson' | 'imperial';
}

export const REALM_HONOR_TITLES: readonly RealmHonorTitle[] = [
  { realmIndex: 1, realmName: 'Luyện Khí', title: 'Sơ Nhập Tiên Đồ', hanziBadge: '初', tone: 'emerald' },
  { realmIndex: 2, realmName: 'Trúc Cơ', title: 'Trúc Cơ Đạo Tử', hanziBadge: '基', tone: 'emerald' },
  { realmIndex: 3, realmName: 'Kim Đan', title: 'Kim Đan Chân Nhân', hanziBadge: '丹', tone: 'azure' },
  { realmIndex: 4, realmName: 'Nguyên Anh', title: 'Nguyên Anh Lão Tổ', hanziBadge: '婴', tone: 'azure' },
  { realmIndex: 5, realmName: 'Hóa Thần', title: 'Hóa Thần Đế Quân', hanziBadge: '神', tone: 'amber' },
  { realmIndex: 6, realmName: 'Luyện Hư', title: 'Luyện Hư Tôn Giả', hanziBadge: '虚', tone: 'amber' },
  { realmIndex: 7, realmName: 'Hợp Thể', title: 'Hợp Thể Đại Năng', hanziBadge: '尊', tone: 'crimson' },
  { realmIndex: 8, realmName: 'Đại Thừa', title: 'Đại Thừa Thánh Tôn', hanziBadge: '圣', tone: 'crimson' },
  { realmIndex: 9, realmName: 'Độ Kiếp', title: 'Độ Kiếp Tiên Đế', hanziBadge: '帝', tone: 'imperial' },
] as const;

export function normalizeRealmIndex(raw: unknown): number {
  const n = Math.floor(Number(raw));
  if (!Number.isFinite(n) || n < 1) return 1;
  if (n > 9) return 9;
  return n;
}

export function getRealmPeakStageIndex(hskLevel: number): number {
  const lvl = normalizeRealmIndex(hskLevel);
  return (lvl - 1) * 9 + 8;
}

export function resolveHighestRealmIndex(
  storedHighestRealm?: number | null,
  currentMajorIndex?: number | null,
): number {
  return Math.max(
    normalizeRealmIndex(storedHighestRealm ?? 1),
    normalizeRealmIndex(currentMajorIndex ?? 1),
  );
}

export function getCultivationTitleInfo(
  highestRealmIndex?: number | null,
  currentMajorIndex?: number | null,
): RealmHonorTitle {
  const idx = resolveHighestRealmIndex(highestRealmIndex, currentMajorIndex);
  return REALM_HONOR_TITLES.find((t) => t.realmIndex === idx) || REALM_HONOR_TITLES[0];
}

/**
 * Kiểm tra điều kiện vượt qua bài kiểm tra tổng hợp cuối cấp (50 câu Nghe - Đọc - Viết):
 * phải trả lời đúng trên 25 câu (tức >= 26/50 câu).
 */
export function isLevelExamPassed(correctCount: number, totalQuestions: number): boolean {
  if (totalQuestions >= LEVEL_EXAM_TOTAL_QUESTIONS) {
    return correctCount > 25;
  }
  return totalQuestions > 0 && correctCount / totalQuestions > 0.5;
}

export function hasPassedRealmBreakthroughExam(
  hskLevel: number,
  testResults: readonly Pick<TestResult, 'testType' | 'hskLevel' | 'correctCount' | 'totalQuestions'>[] = [],
): boolean {
  return testResults.some(
    (tr) =>
      tr.testType === 'level' &&
      tr.hskLevel === hskLevel &&
      tr.totalQuestions >= LEVEL_EXAM_TOTAL_QUESTIONS &&
      tr.correctCount > 25,
  );
}

export function getBestRealmExamResult(
  hskLevel: number,
  testResults: readonly Pick<TestResult, 'testType' | 'hskLevel' | 'correctCount' | 'totalQuestions' | 'score'>[] = [],
): Pick<TestResult, 'correctCount' | 'totalQuestions' | 'score'> | null {
  const matching = testResults.filter(
    (tr) =>
      tr.testType === 'level' &&
      tr.hskLevel === hskLevel &&
      tr.totalQuestions >= LEVEL_EXAM_TOTAL_QUESTIONS,
  );
  if (matching.length === 0) return null;
  return matching.reduce((best, cur) =>
    cur.correctCount > best.correctCount ? cur : best,
  );
}

export function getCultivationStatus(
  rawTuVi: number,
  testResults: readonly Pick<TestResult, 'testType' | 'hskLevel' | 'correctCount' | 'totalQuestions'>[] = [],
): CultivationStatus {
  const tuVi = Math.max(0, Math.floor(Number.isFinite(rawTuVi) ? rawTuVi : 0));

  // Xác định đại cảnh giới cao nhất đã mở khóa:
  // Muốn từ cảnh giới K lên K+1 bắt buộc đạt tu vi Tầng 9 Đỉnh phong (peakTuVi)
  // VÀ vượt qua bài kiểm tra tổng hợp 50 câu (Nghe - Đọc - Viết) đạt > 25 câu đúng.
  let maxUnlockedRealm = 1;
  while (maxUnlockedRealm < CULTIVATION_REALMS.length) {
    const realmCfg = CULTIVATION_REALMS[maxUnlockedRealm - 1];
    const hasPeakTuVi = tuVi >= realmCfg.peakTuVi;
    const passedExam = hasPassedRealmBreakthroughExam(maxUnlockedRealm, testResults);
    if (hasPeakTuVi && passedExam) {
      maxUnlockedRealm++;
    } else {
      break;
    }
  }

  let currentStage = CULTIVATION_STAGES[0];
  for (let i = 0; i < CULTIVATION_STAGES.length; i++) {
    const st = CULTIVATION_STAGES[i];
    if (st.majorIndex > maxUnlockedRealm) {
      break;
    }
    if (tuVi >= st.minTuVi) {
      currentStage = st;
    } else {
      break;
    }
  }

  const currentRealm = getHskRealmInfo(currentStage.majorIndex);
  const nextStage =
    currentStage.stageIndex + 1 < CULTIVATION_STAGES.length
      ? CULTIVATION_STAGES[currentStage.stageIndex + 1]
      : null;

  const hasPassedCurrentRealmExam = hasPassedRealmBreakthroughExam(
    currentStage.majorIndex,
    testResults,
  );

  // Tầng 9 của mỗi cảnh giới: tính tiến độ hướng tới mốc Tầng 9 Đỉnh phong (peakTuVi)
  const isFinalTierOfRealm = currentStage.tierIndex === 9;
  const targetThreshold = isFinalTierOfRealm
    ? currentRealm.peakTuVi
    : nextStage
      ? nextStage.minTuVi
      : currentRealm.peakTuVi;

  const isAtRealmPeak = isFinalTierOfRealm && tuVi >= currentRealm.peakTuVi;
  const isBreakthroughBlockedByExam =
    Boolean(nextStage) && isAtRealmPeak && !hasPassedCurrentRealmExam;

  // Đỉnh tối cao Độ Kiếp · Tầng 9 Đỉnh phong
  if (!nextStage && isAtRealmPeak) {
    return {
      tuVi,
      currentStage,
      nextStage: null,
      currentRealm,
      realmPeakTuVi: currentRealm.peakTuVi,
      displayFullName: `${currentStage.fullName} (Đỉnh phong)`,
      progressPercent: 100,
      tuViInStage: tuVi - currentStage.minTuVi,
      tuViNeededForNext: 0,
      isAtRealmPeak: true,
      isBreakthroughBlockedByExam: false,
      hasPassedCurrentRealmExam,
      missingExamLevel: null,
      isMaxStage: true,
      isNearBreakthrough: false,
    };
  }

  const span = Math.max(1, targetThreshold - currentStage.minTuVi);
  const gained = Math.max(0, tuVi - currentStage.minTuVi);
  const progressPercent = isAtRealmPeak
    ? 100
    : Math.min(100, Math.max(0, Math.round((gained / span) * 100)));

  const displayFullName = isAtRealmPeak
    ? `${currentStage.fullName} (Đỉnh phong)`
    : currentStage.fullName;

  return {
    tuVi,
    currentStage,
    nextStage,
    currentRealm,
    realmPeakTuVi: currentRealm.peakTuVi,
    displayFullName,
    progressPercent,
    tuViInStage: gained,
    tuViNeededForNext: Math.max(0, targetThreshold - tuVi),
    isAtRealmPeak,
    isBreakthroughBlockedByExam,
    hasPassedCurrentRealmExam,
    missingExamLevel: isBreakthroughBlockedByExam ? currentStage.majorIndex : null,
    isMaxStage: false,
    isNearBreakthrough:
      !isBreakthroughBlockedByExam &&
      progressPercent >= CULTIVATION_REWARDS.NEAR_BREAKTHROUGH_THRESHOLD,
  };
}

export const EXCELLENT_EXAM_RATIO = 0.9;

export type ExamCelebrationKind = 'major_realm' | 'tier_up' | 'tuvi_boost';

export interface ExamCelebrationEvent {
  kind: ExamCelebrationKind;
  testType: 'mini' | 'level';
  hskLevel: number;
  correctCount: number;
  totalQuestions: number;
  accuracyPercent: number;
  tuViGained: number;
  fromStage: CultivationStage;
  toStage: CultivationStage;
  nextStatus: CultivationStatus;
}

export function isExcellentExamScore(correctCount: number, totalQuestions: number): boolean {
  if (!Number.isFinite(correctCount) || !Number.isFinite(totalQuestions) || totalQuestions <= 0) {
    return false;
  }
  return correctCount / totalQuestions > EXCELLENT_EXAM_RATIO;
}

export function evaluateExamCelebration(params: {
  result: Pick<TestResult, 'testType' | 'hskLevel' | 'correctCount' | 'totalQuestions'>;
  prevTuVi: number;
  nextTuVi: number;
  prevTestResults?: readonly Pick<TestResult, 'testType' | 'hskLevel' | 'correctCount' | 'totalQuestions'>[];
  nextTestResults?: readonly Pick<TestResult, 'testType' | 'hskLevel' | 'correctCount' | 'totalQuestions'>[];
}): ExamCelebrationEvent | null {
  const { result, prevTuVi, nextTuVi, prevTestResults = [], nextTestResults = prevTestResults } = params;
  if (!isExcellentExamScore(result.correctCount, result.totalQuestions)) {
    return null;
  }

  const prevStatus = getCultivationStatus(prevTuVi, prevTestResults);
  const nextStatus = getCultivationStatus(nextTuVi, nextTestResults);
  const bt = checkBreakthrough(prevTuVi, nextTuVi, prevTestResults, nextTestResults);
  const kind: ExamCelebrationKind = bt
    ? bt.isMajorBreakthrough
      ? 'major_realm'
      : 'tier_up'
    : 'tuvi_boost';

  return {
    kind,
    testType: result.testType,
    hskLevel: result.hskLevel,
    correctCount: result.correctCount,
    totalQuestions: result.totalQuestions,
    accuracyPercent: Math.round((result.correctCount / result.totalQuestions) * 100),
    tuViGained: Math.max(0, nextTuVi - prevTuVi),
    fromStage: bt ? bt.fromStage : prevStatus.currentStage,
    toStage: bt ? bt.toStage : nextStatus.currentStage,
    nextStatus,
  };
}

export function checkBreakthrough(
  prevTuVi: number,
  nextTuVi: number,
  prevTestResults: readonly Pick<TestResult, 'testType' | 'hskLevel' | 'correctCount' | 'totalQuestions'>[] = [],
  nextTestResults: readonly Pick<TestResult, 'testType' | 'hskLevel' | 'correctCount' | 'totalQuestions'>[] = prevTestResults,
): BreakthroughEvent | null {
  const before = getCultivationStatus(prevTuVi, prevTestResults).currentStage;
  const after = getCultivationStatus(nextTuVi, nextTestResults).currentStage;
  if (after.stageIndex > before.stageIndex) {
    return {
      fromStage: before,
      toStage: after,
      isMajorBreakthrough: after.majorIndex > before.majorIndex,
    };
  }
  return null;
}

