import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CULTIVATION_REALMS,
  CULTIVATION_STAGES,
  LEVEL_EXAM_TOTAL_QUESTIONS,
  REALM_HONOR_TITLES,
  checkBreakthrough,
  evaluateExamCelebration,
  getCultivationStatus,
  getCultivationTitleInfo,
  getHskRealmLabel,
  hasPassedRealmBreakthroughExam,
  isExcellentExamScore,
  isLevelExamPassed,
  resolveHighestRealmIndex,
} from './cultivation';
import type { TestResult } from '../types/hsk';

function makeLevelExam(
  hskLevel: number,
  correctCount: number,
  totalQuestions: number = LEVEL_EXAM_TOTAL_QUESTIONS,
): TestResult {
  return {
    id: `exam_${hskLevel}_${correctCount}`,
    userId: 'u1',
    testType: 'level',
    hskLevel,
    lessonId: `hsk${hskLevel}_tong_hop`,
    score: Math.round((correctCount / totalQuestions) * 100),
    correctCount,
    totalQuestions,
    durationSeconds: 300,
    wrongItems: [],
    createdAtMs: Date.now(),
  };
}

test('cultivation config defines 9 major realms with 9 tiers each (81 stages)', () => {
  assert.equal(CULTIVATION_REALMS.length, 9);
  assert.equal(CULTIVATION_STAGES.length, 81);
  for (let r = 0; r < CULTIVATION_REALMS.length; r++) {
    const realm = CULTIVATION_REALMS[r];
    assert.equal(realm.thresholds.length, 9);
    for (let t = 1; t < 9; t++) {
      assert.ok(
        realm.thresholds[t] > realm.thresholds[t - 1],
        `${realm.name} Tầng ${t + 1} must be strictly greater than Tầng ${t}`,
      );
    }
    assert.ok(
      realm.peakTuVi > realm.thresholds[8],
      `${realm.name} peakTuVi must be strictly greater than Tầng 9 threshold`,
    );
    if (r < CULTIVATION_REALMS.length - 1) {
      assert.equal(
        realm.peakTuVi,
        CULTIVATION_REALMS[r + 1].thresholds[0],
        `${realm.name} peakTuVi should align with next realm Tầng 1`,
      );
    }
  }
});

test('Luyện Khí paces 15 lessons (300 words) across Tầng 1..9 before Trúc Cơ', () => {
  const start = getCultivationStatus(0);
  assert.equal(start.currentStage.fullName, 'Luyện Khí · Tầng 1');
  assert.equal(start.nextStage?.fullName, 'Luyện Khí · Tầng 2');
  assert.equal(start.tuViNeededForNext, 100);

  // Finishing 1 full lesson (~90 tu vi) keeps learner in Luyện Khí · Tầng 1, not Trúc Cơ
  const afterOneLesson = getCultivationStatus(90);
  assert.equal(afterOneLesson.currentStage.majorIndex, 1);
  assert.equal(afterOneLesson.currentStage.fullName, 'Luyện Khí · Tầng 1');
  assert.equal(afterOneLesson.isNearBreakthrough, true); // 90%

  const tier2 = getCultivationStatus(100);
  assert.equal(tier2.currentStage.fullName, 'Luyện Khí · Tầng 2');
  assert.equal(tier2.isNearBreakthrough, false);

  const tier9 = getCultivationStatus(1140);
  assert.equal(tier9.currentStage.fullName, 'Luyện Khí · Tầng 9');
  assert.equal(tier9.progressPercent, 50); // halfway between 1080 and 1200
  assert.equal(tier9.tuViNeededForNext, 60);
  assert.equal(tier9.isAtRealmPeak, false);
});

test('Trúc Cơ breakthrough requires BOTH Tầng 9 Đỉnh phong (1200 tu vi) AND >25/50 comprehensive exam', () => {
  // Reaching 1200+ tu vi without passing the 50-question HSK 1 exam stays at Tầng 9 Đỉnh phong
  const blockedNoExam = getCultivationStatus(1250, []);
  assert.equal(blockedNoExam.currentStage.majorIndex, 1);
  assert.equal(blockedNoExam.currentStage.fullName, 'Luyện Khí · Tầng 9');
  assert.equal(blockedNoExam.displayFullName, 'Luyện Khí · Tầng 9 (Đỉnh phong)');
  assert.equal(blockedNoExam.isAtRealmPeak, true);
  assert.equal(blockedNoExam.isBreakthroughBlockedByExam, true);
  assert.equal(blockedNoExam.missingExamLevel, 1);

  // 25/50 is NOT strictly > 25, so still blocked
  const failed25 = makeLevelExam(1, 25, 50);
  assert.equal(isLevelExamPassed(25, 50), false);
  assert.equal(hasPassedRealmBreakthroughExam(1, [failed25]), false);
  const blockedAt25 = getCultivationStatus(1250, [failed25]);
  assert.equal(blockedAt25.currentStage.majorIndex, 1);
  assert.equal(blockedAt25.isBreakthroughBlockedByExam, true);

  // 26/50 (> 25) satisfies the exam requirement, but if tu vi < 1200 still stays in Luyện Khí
  const passed26 = makeLevelExam(1, 26, 50);
  assert.equal(isLevelExamPassed(26, 50), true);
  assert.equal(hasPassedRealmBreakthroughExam(1, [passed26]), true);
  const examDoneLowTuVi = getCultivationStatus(1150, [passed26]);
  assert.equal(examDoneLowTuVi.currentStage.fullName, 'Luyện Khí · Tầng 9');
  assert.equal(examDoneLowTuVi.hasPassedCurrentRealmExam, true);

  // Once BOTH tuVi >= 1200 AND exam > 25/50 are met -> ascends to Trúc Cơ!
  const trucCo = getCultivationStatus(1250, [passed26]);
  assert.equal(trucCo.currentStage.majorIndex, 2);
  assert.equal(trucCo.currentStage.fullName, 'Trúc Cơ · Tầng 1');
  assert.equal(trucCo.isBreakthroughBlockedByExam, false);

  // Subsequent realms also gate at Tầng 9 Đỉnh phong without their level exam
  const blockedTrucCoPeak = getCultivationStatus(3200, [passed26]);
  assert.equal(blockedTrucCoPeak.currentStage.majorIndex, 2);
  assert.equal(blockedTrucCoPeak.displayFullName, 'Trúc Cơ · Tầng 9 (Đỉnh phong)');
  assert.equal(blockedTrucCoPeak.isBreakthroughBlockedByExam, true);
  assert.equal(blockedTrucCoPeak.missingExamLevel, 2);

  const passedHsk2 = makeLevelExam(2, 30, 50);
  const kimDan = getCultivationStatus(3200, [passed26, passedHsk2]);
  assert.equal(kimDan.currentStage.fullName, 'Kim Đan · Tầng 1');
});

test('checkBreakthrough detects minor tier ups and major realm ascension when exam passes', () => {
  assert.equal(checkBreakthrough(10, 50, []), null);

  const minor = checkBreakthrough(95, 102, []);
  assert.ok(minor);
  assert.equal(minor.fromStage.fullName, 'Luyện Khí · Tầng 1');
  assert.equal(minor.toStage.fullName, 'Luyện Khí · Tầng 2');
  assert.equal(minor.isMajorBreakthrough, false);

  // Reaching 1200 without exam does NOT trigger major breakthrough
  assert.equal(checkBreakthrough(1190, 1210, [], []), null);

  // Passing the 50-question HSK 1 exam while at peak triggers major breakthrough to Trúc Cơ!
  const passedHsk1 = makeLevelExam(1, 28, 50);
  const major = checkBreakthrough(1200, 1243, [], [passedHsk1]);
  assert.ok(major);
  assert.equal(major.fromStage.fullName, 'Luyện Khí · Tầng 9');
  assert.equal(major.toStage.fullName, 'Trúc Cơ · Tầng 1');
  assert.equal(major.isMajorBreakthrough, true);
});

test('getHskRealmLabel formats HSK levels with cultivation realm names', () => {
  assert.equal(getHskRealmLabel(1), 'HSK 1 · Luyện Khí');
  assert.equal(getHskRealmLabel(2), 'HSK 2 · Trúc Cơ');
  assert.equal(getHskRealmLabel(9), 'HSK 9 · Độ Kiếp');
});

test('max stage Độ Kiếp · Tầng 9 (Đỉnh phong) resolves cleanly when all exams passed', () => {
  const allExams = [1, 2, 3, 4, 5, 6, 7, 8].map((lvl) => makeLevelExam(lvl, 30, 50));
  const max = getCultivationStatus(60000, allExams);
  assert.equal(max.currentStage.fullName, 'Độ Kiếp · Tầng 9');
  assert.equal(max.displayFullName, 'Độ Kiếp · Tầng 9 (Đỉnh phong)');
  assert.equal(max.isMaxStage, true);
  assert.equal(max.progressPercent, 100);
  assert.equal(max.isNearBreakthrough, false);
});

test('isExcellentExamScore enforces strictly greater than 90% accuracy', () => {
  assert.equal(isExcellentExamScore(9, 10), false); // exactly 90%
  assert.equal(isExcellentExamScore(10, 10), true); // 100%
  assert.equal(isExcellentExamScore(45, 50), false); // exactly 90%
  assert.equal(isExcellentExamScore(46, 50), true); // 92%
  assert.equal(isExcellentExamScore(7, 8), false); // 87.5%
  assert.equal(isExcellentExamScore(8, 8), true); // 100%
  assert.equal(isExcellentExamScore(0, 0), false);
});

test('evaluateExamCelebration returns major_realm, tier_up, or tuvi_boost only above 90%', () => {
  // <= 90% produces null
  const notExcellent = evaluateExamCelebration({
    result: { testType: 'mini', hskLevel: 1, correctCount: 9, totalQuestions: 10 },
    prevTuVi: 95,
    nextTuVi: 112,
  });
  assert.equal(notExcellent, null);

  // > 90% without crossing tier -> tuvi_boost
  const boost = evaluateExamCelebration({
    result: { testType: 'mini', hskLevel: 1, correctCount: 8, totalQuestions: 8 },
    prevTuVi: 10,
    nextTuVi: 26,
  });
  assert.ok(boost);
  assert.equal(boost.kind, 'tuvi_boost');
  assert.equal(boost.accuracyPercent, 100);
  assert.equal(boost.tuViGained, 16);
  assert.equal(boost.toStage.fullName, 'Luyện Khí · Tầng 1');

  // > 90% crossing tier -> tier_up
  const tierUp = evaluateExamCelebration({
    result: { testType: 'mini', hskLevel: 1, correctCount: 8, totalQuestions: 8 },
    prevTuVi: 90,
    nextTuVi: 106,
  });
  assert.ok(tierUp);
  assert.equal(tierUp.kind, 'tier_up');
  assert.equal(tierUp.fromStage.fullName, 'Luyện Khí · Tầng 1');
  assert.equal(tierUp.toStage.fullName, 'Luyện Khí · Tầng 2');

  // > 90% on comprehensive exam ascending to Trúc Cơ -> major_realm
  const passedLevelExam = makeLevelExam(1, 47, 50);
  const major = evaluateExamCelebration({
    result: { testType: 'level', hskLevel: 1, correctCount: 47, totalQuestions: 50 },
    prevTuVi: 1200,
    nextTuVi: 1262,
    prevTestResults: [],
    nextTestResults: [passedLevelExam],
  });
  assert.ok(major);
  assert.equal(major.kind, 'major_realm');
  assert.equal(major.accuracyPercent, 94);
  assert.equal(major.fromStage.fullName, 'Luyện Khí · Tầng 9');
  assert.equal(major.toStage.fullName, 'Trúc Cơ · Tầng 1');
});

test('honor title system maps all 9 realms monotonically to highest attained realm', () => {
  assert.equal(REALM_HONOR_TITLES.length, 9);
  for (let i = 1; i <= 9; i++) {
    const info = getCultivationTitleInfo(i, 1);
    assert.equal(info.realmIndex, i);
    assert.ok(info.title.length > 0);
  }

  // Preserves higher historical realm even if currentMajorIndex is lower
  assert.equal(resolveHighestRealmIndex(4, 2), 4);
  assert.equal(getCultivationTitleInfo(4, 2).title, 'Nguyên Anh Lão Tổ');

  // Promotes highest realm when currentMajorIndex advances higher
  assert.equal(resolveHighestRealmIndex(2, 5), 5);
  assert.equal(getCultivationTitleInfo(2, 5).title, 'Hóa Thần Đế Quân');

  // Clamps out-of-range inputs cleanly
  assert.equal(resolveHighestRealmIndex(-3, 0), 1);
  assert.equal(resolveHighestRealmIndex(99, 3), 9);
});


