import { CULTIVATION_REWARDS } from '../config/cultivation';
import type { TestResult } from '../types/hsk';

export type ExamTestType = TestResult['testType'];
export type ExamLifecyclePhase = 'confirm' | 'active' | 'submitted';

export function isExamNavigationLocked(phase: ExamLifecyclePhase): boolean {
  return phase === 'active';
}

export function resolveSubmittedTuViBreakdown(params: {
  testType: ExamTestType;
  correctCount: number;
  forcedExit?: boolean;
}): {
  answerPoints: number;
  bonusPoints: number;
  totalEarned: number;
} {
  const safeCorrect = Math.max(0, Math.floor(params.correctCount));
  const answerPoints = safeCorrect * CULTIVATION_REWARDS.CORRECT_ANSWER;
  const bonusPoints = params.forcedExit
    ? 0
    : params.testType === 'level'
      ? CULTIVATION_REWARDS.LEVEL_TEST_COMPLETE_BONUS
      : CULTIVATION_REWARDS.MINI_TEST_COMPLETE_BONUS;

  return {
    answerPoints,
    bonusPoints,
    totalEarned: answerPoints + bonusPoints,
  };
}

export function getExamConfirmationCopy(testType: ExamTestType, questionCount: number): {
  heading: string;
  subtitle: string;
  rules: string[];
} {
  if (testType === 'level') {
    return {
      heading: 'Xác nhận vào thi bài tổng hợp',
      subtitle: `Bài kiểm tra gồm ${questionCount} câu (Nghe · Đọc · Viết). Cần đúng trên 25/${questionCount} câu để hoàn thành cấp độ HSK.`,
      rules: [
        'Khi đã bấm "Xác nhận vào thi", thời gian bắt đầu tính và không thể thoát ngang.',
        'Nếu cố ý thoát ra khi chưa hoàn thành, hệ thống sẽ tự động nộp và tính điểm luôn bài thi này.',
        'Sau khi vào thi và có kết quả nộp bài, tài khoản cần chờ 30 phút mới có thể thi lại.',
      ],
    };
  }

  return {
    heading: 'Xác nhận vào thi Mini Test',
    subtitle: `Bài kiểm tra nhanh gồm ${questionCount} câu từ vựng và ghép câu của chương này (đạt từ 70% trở lên).`,
    rules: [
      'Khi đã bấm "Xác nhận vào thi", bạn không thể chuyển tab hay thoát ra giữa chừng.',
      'Nếu cố ý thoát ra, hệ thống sẽ nộp và tính điểm luôn số câu đã làm (câu chưa làm tính là sai).',
      'Mỗi lần thi cách nhau 30 phút tính từ lúc nộp bài.',
    ],
  };
}
