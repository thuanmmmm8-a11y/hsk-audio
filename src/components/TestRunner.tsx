import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  FileCheck2,
  Headphones,
  Lock,
  PenTool,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react';
import {
  LEVEL_EXAM_MIN_CORRECT,
  isLevelExamPassed,
} from '../config/cultivation';
import { formatCooldownRemaining } from '../config/hskSettings';
import type { TestResult, VocabWord } from '../types/hsk';
import {
  getExamConfirmationCopy,
  isExamNavigationLocked,
  resolveSubmittedTuViBreakdown,
  type ExamLifecyclePhase,
} from '../utils/examSession';
import {
  buildLevelComprehensiveQuestions,
  buildTestQuestions,
  gradeTestQuestions,
  type ExamSkillSection,
} from '../utils/quiz';
import { speakChinese } from '../utils/speech';
import { QiProgressBar, ScrollCard } from './XianxiaDecor';

interface TestRunnerProps {
  title: string;
  testType: 'mini' | 'level';
  hskLevel: number;
  lessonId: string;
  targetWords: VocabWord[];
  distractorPool: VocabWord[];
  userId: string;
  showPinyin?: boolean;
  cooldownRemainingMs?: number;
  externalExitRequestTick?: number;
  onExamLockChange?: (locked: boolean) => void;
  onComplete: (
    result: TestResult,
    wrongWordIds: string[],
    correctWordIds: string[],
    options?: { forcedExit?: boolean },
  ) => void;
  onExit: () => void;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const SECTION_META: Record<
  ExamSkillSection,
  { label: string; badge: string; icon: React.ReactNode }
> = {
  nghe: {
    label: 'Phần 1 · Nghe',
    badge: 'Nghe',
    icon: <Headphones className="w-3.5 h-3.5" />,
  },
  doc: {
    label: 'Phần 2 · Đọc',
    badge: 'Đọc',
    icon: <BookOpen className="w-3.5 h-3.5" />,
  },
  viet: {
    label: 'Phần 3 · Viết',
    badge: 'Viết',
    icon: <PenTool className="w-3.5 h-3.5" />,
  },
};

export const TestRunner: React.FC<TestRunnerProps> = ({
  title,
  testType,
  hskLevel,
  lessonId,
  targetWords,
  distractorPool,
  userId,
  showPinyin = true,
  cooldownRemainingMs = 0,
  externalExitRequestTick = 0,
  onExamLockChange,
  onComplete,
  onExit,
}) => {
  const [attemptKey, setAttemptKey] = useState(0);
  const questions = useMemo(
    () =>
      testType === 'level'
        ? buildLevelComprehensiveQuestions(targetWords, distractorPool)
        : buildTestQuestions(targetWords, distractorPool, 8),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [targetWords, distractorPool, testType, attemptKey],
  );

  const [phase, setPhase] = useState<ExamLifecyclePhase>('confirm');
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [sentencePickIndices, setSentencePickIndices] = useState<Record<string, number[]>>({});
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [slowAudio, setSlowAudio] = useState(false);
  const [submittedResult, setSubmittedResult] = useState<TestResult | null>(null);
  const [wasForcedExit, setWasForcedExit] = useState(false);
  const [exitPromptOpen, setExitPromptOpen] = useState(false);

  const hasSubmittedRef = useRef(false);
  const lastExitTickRef = useRef(externalExitRequestTick);

  const isLocked = isExamNavigationLocked(phase) && questions.length > 0;

  useEffect(() => {
    onExamLockChange?.(isLocked);
    return () => {
      onExamLockChange?.(false);
    };
  }, [isLocked, onExamLockChange]);

  useEffect(() => {
    if (!isLocked) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.history.pushState({ hannguExamLock: true }, '', window.location.href);
    const handlePopState = () => {
      window.history.pushState({ hannguExamLock: true }, '', window.location.href);
      setExitPromptOpen(true);
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('popstate', handlePopState);
    };
  }, [isLocked]);

  useEffect(() => {
    if (externalExitRequestTick !== lastExitTickRef.current) {
      lastExitTickRef.current = externalExitRequestTick;
      if (isLocked) {
        setExitPromptOpen(true);
      }
    }
  }, [externalExitRequestTick, isLocked]);

  useEffect(() => {
    if (phase !== 'active') return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, attemptKey]);

  const currentQuestion = questions[currentIdx];

  const sectionRanges = useMemo(() => {
    if (testType !== 'level') return [];
    const order: ExamSkillSection[] = ['nghe', 'doc', 'viet'];
    return order
      .map((sec) => {
        const indices = questions
          .map((q, idx) => (q.section === sec ? idx : -1))
          .filter((idx) => idx >= 0);
        if (indices.length === 0) return null;
        const answered = indices.filter((idx) => Boolean((answers[questions[idx].id] ?? '').trim())).length;
        return {
          section: sec,
          startIdx: indices[0],
          endIdx: indices[indices.length - 1],
          total: indices.length,
          answered,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [testType, questions, answers]);

  const totalAnswered = useMemo(
    () => questions.filter((q) => Boolean((answers[q.id] ?? '').trim())).length,
    [questions, answers],
  );

  const handleSelectOption = (questionId: string, wordId: string) => {
    setAnswers((prev) => ({ ...prev, [questionId]: wordId }));
  };

  const handleWriteInput = (questionId: string, value: string) => {
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
  };

  const handleToggleToken = (questionId: string, tokenIdx: number, shuffledTokens: string[]) => {
    setSentencePickIndices((prev) => {
      const current = prev[questionId] || [];
      const exists = current.includes(tokenIdx);
      const next = exists ? current.filter((i) => i !== tokenIdx) : [...current, tokenIdx];
      const joined = next.map((i) => shuffledTokens[i]).join('');
      setAnswers((a) => ({ ...a, [questionId]: joined }));
      return { ...prev, [questionId]: next };
    });
  };

  const handleSubmit = useCallback(
    (forcedExit: boolean = false) => {
      if (hasSubmittedRef.current) return;
      hasSubmittedRef.current = true;
      setExitPromptOpen(false);
      setWasForcedExit(forcedExit);

      const graded = gradeTestQuestions(questions, answers, showPinyin);
      const result: TestResult = {
        id: `test_${Date.now()}`,
        userId,
        testType,
        hskLevel,
        lessonId,
        score: graded.score,
        correctCount: graded.correctCount,
        totalQuestions: graded.totalQuestions,
        durationSeconds: elapsedSeconds,
        wrongItems: graded.wrongItems,
        createdAtMs: Date.now(),
      };

      const wrongWordIds = graded.wrongItems
        .map((w) => w.wordId)
        .filter((id): id is string => Boolean(id));
      const wrongSet = new Set(wrongWordIds);
      const correctWordIds = questions
        .map((q) => q.word.id)
        .filter((id) => !wrongSet.has(id));

      setSubmittedResult(result);
      setPhase('submitted');
      onComplete(result, wrongWordIds, correctWordIds, { forcedExit });
    },
    [questions, answers, showPinyin, userId, testType, hskLevel, lessonId, elapsedSeconds, onComplete],
  );

  const handleConfirmStartExam = () => {
    if (cooldownRemainingMs > 0) return;
    hasSubmittedRef.current = false;
    setWasForcedExit(false);
    setExitPromptOpen(false);
    setAnswers({});
    setSentencePickIndices({});
    setCurrentIdx(0);
    setElapsedSeconds(0);
    setSubmittedResult(null);
    setPhase('active');
  };

  const handleRetry = () => {
    if (cooldownRemainingMs > 0) return;
    hasSubmittedRef.current = false;
    setWasForcedExit(false);
    setExitPromptOpen(false);
    setAnswers({});
    setSentencePickIndices({});
    setCurrentIdx(0);
    setElapsedSeconds(0);
    setSubmittedResult(null);
    setAttemptKey((k) => k + 1);
    setPhase('confirm');
  };

  if (questions.length === 0) {
    return (
      <ScrollCard className="p-6 text-center space-y-3">
        <p className="text-sm text-[#6E5F51]">Chưa có đủ từ vựng để khai mở thử thách.</p>
        <button
          type="button"
          onClick={onExit}
          className="min-h-[44px] px-5 py-2 rounded-xl bg-[#C8282E] text-white text-sm font-semibold hover:bg-[#A91E23]"
        >
          Quay lại
        </button>
      </ScrollCard>
    );
  }

  if (phase === 'confirm') {
    const confirmCopy = getExamConfirmationCopy(testType, questions.length);
    return (
      <ScrollCard className="p-4 sm:p-7 max-w-xl mx-auto space-y-3.5 sm:space-y-5" data-testid="exam-confirm-screen">
        <div className="flex items-start gap-3 pb-3 sm:pb-4 border-b border-[#EADFCC]">
          <div className="w-10 h-10 rounded-xl bg-[#FFF3E0] border border-[#EADFCC] text-[#C8282E] flex items-center justify-center shrink-0">
            {testType === 'level' ? (
              <Award className="w-5 h-5" />
            ) : (
              <FileCheck2 className="w-5 h-5" />
            )}
          </div>
          <div className="space-y-1 min-w-0">
            <p className="text-xs font-medium text-[#6E5F51] truncate">{title}</p>
            <h3 className="font-serif-vn text-lg sm:text-2xl font-bold text-[#2B2118]">
              {confirmCopy.heading}
            </h3>
            <p className="text-xs sm:text-sm text-[#4A3A2C] leading-relaxed">
              {confirmCopy.subtitle}
            </p>
          </div>
        </div>

        <div className="p-3 sm:p-4 rounded-xl bg-[#FFF9F0] border border-[#EADFCC] space-y-2 sm:space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-[#C8282E]">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>Quy chế phòng thi</span>
          </div>
          <ul className="space-y-1.5 sm:space-y-2 text-xs sm:text-sm text-[#4A3A2C] leading-relaxed">
            {confirmCopy.rules.map((rule, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="font-mono-num text-xs font-bold text-[#C8282E] mt-0.5 shrink-0">
                  {idx + 1}.
                </span>
                <span>{rule}</span>
              </li>
            ))}
          </ul>
        </div>

        {cooldownRemainingMs > 0 && (
          <div className="p-3 rounded-xl bg-[#FCE8EC] border border-[#C8282E]/40 text-xs text-[#7A191D] flex items-center gap-2">
            <Clock className="w-4 h-4 shrink-0" />
            <span>
              Bạn cần chờ {formatCooldownRemaining(cooldownRemainingMs)} mới có thể bắt đầu lượt thi mới.
            </span>
          </div>
        )}

        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-2.5 pt-1">
          <button
            type="button"
            data-testid="exam-confirm-cancel-btn"
            onClick={onExit}
            className="min-h-[40px] sm:min-h-[44px] px-4 py-2 sm:py-2.5 rounded-xl border border-[#EADFCC] bg-[#FFF9F0] text-[#2B2118] text-xs sm:text-sm font-semibold hover:bg-[#FFF3E0] transition-colors cursor-pointer"
          >
            Quay lại
          </button>
          <button
            type="button"
            data-testid="exam-confirm-start-btn"
            disabled={cooldownRemainingMs > 0}
            onClick={handleConfirmStartExam}
            className="min-h-[42px] sm:min-h-[46px] px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl bg-[#C8282E] border border-[#C8282E] text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#A91E23] disabled:bg-[#A39382] disabled:border-[#A39382] disabled:text-white disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <Lock className="w-4 h-4 text-[#F6C453]" />
            <span>Xác nhận vào thi</span>
          </button>
        </div>
      </ScrollCard>
    );
  }

  if (submittedResult) {
    const passed =
      testType === 'level'
        ? isLevelExamPassed(submittedResult.correctCount, submittedResult.totalQuestions)
        : submittedResult.score >= 70;
    const { bonusPoints, totalEarned } = resolveSubmittedTuViBreakdown({
      testType,
      correctCount: submittedResult.correctCount,
      forcedExit: wasForcedExit,
    });

    return (
      <div className="space-y-5" data-testid="test-results-view">
        <ScrollCard className="p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#FFF3E0] border border-[#EADFCC] text-[#C8282E] flex items-center justify-center shrink-0">
                {testType === 'level' ? (
                  <Award className="w-5 h-5" />
                ) : (
                  <FileCheck2 className="w-5 h-5" />
                )}
              </div>
              <div>
                <p className="text-xs font-medium text-[#6E5F51]">{title}</p>
                <h3 className="font-serif-vn text-xl font-bold text-[#2B2118] mt-0.5">
                  {wasForcedExit
                    ? 'Đã nộp và tính điểm do thoát giữa chừng'
                    : passed
                      ? testType === 'level'
                        ? 'Hoàn thành bài kiểm tra tổng hợp Nghe · Đọc · Viết!'
                        : 'Hoàn thành xuất sắc!'
                      : 'Chưa đạt yêu cầu, hãy ôn tập thêm'}
                </h3>
              </div>
            </div>
            <div className="flex items-center gap-2 text-sm font-semibold">
              {passed ? (
                <span className="text-[#1E5B3A] flex items-center gap-1.5">
                  <CheckCircle2 className="w-5 h-5" />{' '}
                  {testType === 'level'
                    ? `Đạt (${submittedResult.correctCount}/${submittedResult.totalQuestions} > 25)`
                    : 'Đạt yêu cầu'}
                </span>
              ) : (
                <span className="text-[#C8282E] flex items-center gap-1.5">
                  <XCircle className="w-5 h-5" />{' '}
                  {testType === 'level'
                    ? `Chưa đạt (cần > 25/${submittedResult.totalQuestions} câu)`
                    : 'Chưa đạt (cần ≥ 70%)'}
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-[#EADFCC]">
            <div>
              <p className="text-xs text-[#6E5F51]">Điểm số</p>
              <p className="font-mono-num text-2xl font-bold text-[#2B2118]">
                {submittedResult.score}%
              </p>
            </div>
            <div>
              <p className="text-xs text-[#6E5F51]">Số câu đúng</p>
              <p className="font-mono-num text-2xl font-bold text-[#2B2118]">
                {submittedResult.correctCount}/{submittedResult.totalQuestions}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#6E5F51]">Thời gian</p>
              <p className="font-mono-num text-2xl font-bold text-[#2B2118]">
                {formatDuration(submittedResult.durationSeconds)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#6E5F51]">Điểm thưởng nhận được</p>
              <p className="font-mono-num text-2xl font-bold text-[#1E5B3A] flex items-center gap-1">
                <span>+{totalEarned}</span>
                <Sparkles className="w-4 h-4 text-[#F6C453]" />
              </p>
            </div>
          </div>

          <p className="text-xs text-[#6E5F51]">
            {wasForcedExit
              ? `Bài thi đã được hệ thống khóa và chấm điểm tự động ngay khi rời phòng thi (+${submittedResult.correctCount} điểm từ câu trả lời đúng; không tính thưởng hoàn thành).`
              : `Gồm +${submittedResult.correctCount} điểm (${submittedResult.correctCount} câu đúng × 1) và +${bonusPoints} điểm thưởng hoàn thành. Câu sai không bị trừ điểm.`}
            {testType === 'level' &&
              ` Điều kiện qua cấp HSK: hoàn thành đúng trên 25/50 câu (tối thiểu ${LEVEL_EXAM_MIN_CORRECT} câu) và đạt đủ điểm mốc 9/9.`}
          </p>

          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              disabled={cooldownRemainingMs > 0}
              onClick={handleRetry}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#C8282E] border border-[#C8282E] text-white text-sm font-semibold flex items-center gap-2 hover:bg-[#A91E23] disabled:bg-[#A39382] disabled:border-[#A39382] disabled:text-white disabled:opacity-100 disabled:cursor-not-allowed transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>
                {cooldownRemainingMs > 0
                  ? `Chờ ${formatCooldownRemaining(cooldownRemainingMs)} để thi lại`
                  : 'Làm lại bài kiểm tra'}
              </span>
            </button>
            <button
              type="button"
              onClick={onExit}
              className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#EADFCC] bg-[#FFF9F0] text-[#2B2118] text-sm font-semibold hover:bg-[#FFF3E0] transition-colors"
            >
              {testType === 'level' ? 'Quay lại danh sách HSK' : 'Quay lại bài học'}
            </button>
          </div>
        </ScrollCard>

        {/* Review wrong answers */}
        <ScrollCard className="p-5 space-y-4">
          <h4 className="font-serif-vn text-base font-bold text-[#2B2118]">
            Xem lại đáp án sai ({submittedResult.wrongItems.length})
          </h4>

          {submittedResult.wrongItems.length === 0 ? (
            <p className="text-sm text-[#1E5B3A] font-medium">
              Bạn đã trả lời đúng toàn bộ câu hỏi trong thử thách này!
            </p>
          ) : (
            <div className="divide-y divide-[#EADFCC]">
              {submittedResult.wrongItems.map((item, idx) => (
                <div key={idx} className="py-3.5 first:pt-0 last:pb-0 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-[#2B2118]">{item.prompt}</p>
                    <button
                      type="button"
                      aria-label={`Nghe đáp án đúng ${item.correctAnswer}`}
                      onClick={() => speakChinese(item.correctAnswer.split(' (')[0].split(' — ')[0])}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#6E5F51] hover:bg-[#FFF3E0] shrink-0"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-xs text-[#C8282E]">
                    Bạn chọn: <span className="font-medium">{item.userAnswer}</span>
                  </p>
                  <p className="text-xs text-[#1E5B3A]">
                    Đáp án đúng:{' '}
                    <span className="font-hanzi font-semibold text-base text-[#2B2118]">
                      {item.correctAnswer}
                    </span>
                    {showPinyin && item.pinyin && (
                      <span className="ml-1.5 font-mono-num text-[#6E5F51]">· {item.pinyin}</span>
                    )}
                  </p>
                </div>
              ))}
            </div>
          )}
        </ScrollCard>
      </div>
    );
  }

  const pickedIndices = sentencePickIndices[currentQuestion.id] || [];
  const pct = Math.round(((currentIdx + 1) / questions.length) * 100);
  const sectionInfo = currentQuestion.section ? SECTION_META[currentQuestion.section] : null;

  return (
    <>
    <ScrollCard className="p-4 sm:p-6 space-y-5" data-testid="exam-active-screen">
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EADFCC]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#FFF3E0] border border-[#EADFCC] text-[#C8282E] flex items-center justify-center shrink-0">
            {testType === 'level' ? (
              <Award className="w-4 h-4" />
            ) : (
              <FileCheck2 className="w-4 h-4" />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-xs text-[#6E5F51] truncate flex items-center gap-1.5">
              <Lock className="w-3 h-3 text-[#C8282E] shrink-0" />
              <span className="truncate">{title}</span>
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-mono-num text-sm font-semibold text-[#2B2118]">
                Câu {currentIdx + 1} / {questions.length}
              </p>
              {sectionInfo && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#2B2118] text-[#F6C453] text-[11px] font-semibold">
                  {sectionInfo.icon}
                  <span>{sectionInfo.label}</span>
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <span className="hidden sm:inline font-mono-num text-xs text-[#6E5F51]">
            Đã làm {totalAnswered}/{questions.length}
          </span>
          <div className="flex items-center gap-1.5 font-mono-num text-sm text-[#4A3A2C]">
            <Clock className="w-4 h-4 text-[#6E5F51]" />
            <span>{formatDuration(elapsedSeconds)}</span>
          </div>
          {testType === 'level' && (
            <button
              type="button"
              onClick={() => handleSubmit(false)}
              className="min-h-[40px] px-3 rounded-lg bg-[#C8282E] text-white text-xs font-semibold hover:bg-[#A91E23] cursor-pointer"
            >
              Nộp bài ({totalAnswered}/50)
            </button>
          )}
          <button
            type="button"
            data-testid="exam-exit-btn"
            onClick={() => setExitPromptOpen(true)}
            className="min-h-[40px] px-3 rounded-lg border border-[#C8282E]/40 text-xs font-semibold text-[#C8282E] hover:bg-[#FCE8EC] flex items-center gap-1 cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Thoát</span>
          </button>
        </div>
      </div>

      {/* Section jump bar for 50-question comprehensive exam */}
      {testType === 'level' && sectionRanges.length > 0 && (
        <div className="space-y-2">
          <div className="grid grid-cols-3 gap-2">
            {sectionRanges.map((item) => {
              const meta = SECTION_META[item.section];
              const isCurrentSection = currentQuestion.section === item.section;
              return (
                <button
                  key={item.section}
                  type="button"
                  onClick={() => setCurrentIdx(item.startIdx)}
                  className={`min-h-[44px] px-2.5 py-2 rounded-xl border text-left transition-colors ${
                    isCurrentSection
                      ? 'bg-[#FFF3E0] border-[#C8282E] text-[#2B2118]'
                      : 'bg-[#FFF9F0] border-[#EADFCC] text-[#4A3A2C] hover:bg-[#FFF3E0]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-xs font-semibold">
                    <span className="flex items-center gap-1">
                      {meta.icon}
                      <span>{meta.badge}</span>
                    </span>
                    <span className="font-mono-num text-[11px] text-[#1E5B3A]">
                      {item.answered}/{item.total}
                    </span>
                  </div>
                  <p className="font-mono-num text-[11px] text-[#6E5F51] mt-0.5">
                    Câu {item.startIdx + 1}–{item.endIdx + 1}
                  </p>
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-[#6E5F51]">
            Mục tiêu đạt chuẩn: hoàn thành đúng <span className="font-semibold text-[#C8282E]">trên 25/50 câu</span> (tối thiểu 26 câu).
          </p>
        </div>
      )}

      {/* Progress strip */}
      <QiProgressBar percent={pct} heightClass="h-2" variant="crimson" />

      {/* Question content */}
      {currentQuestion.kind === 'listen_to_meaning' && (
        <div className="space-y-4">
          <div className="space-y-2">
            <p className="text-xs text-[#6E5F51]">{currentQuestion.prompt}</p>
            <div className="p-4 rounded-xl bg-[#FFF9F0] border border-[#EADFCC] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => speakChinese(currentQuestion.audioText, { slow: slowAudio })}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#C8282E] border border-[#C8282E] text-white text-sm font-semibold flex items-center gap-2 hover:bg-[#A91E23]"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>Nghe phát âm</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSlowAudio((s) => !s)}
                  className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold transition-colors ${
                    slowAudio
                      ? 'bg-[#2B2118] text-[#F6C453] border-[#2B2118]'
                      : 'bg-[#FFF3E0] text-[#4A3A2C] border-[#EADFCC]'
                  }`}
                >
                  {slowAudio ? 'Tốc độ 0.6x' : 'Chậm 0.6x'}
                </button>
              </div>
              <span className="text-xs text-[#6E5F51]">Nghe kỹ và chọn nghĩa đúng bên dưới</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {currentQuestion.options.map((opt) => {
              const selected = answers[currentQuestion.id] === opt.wordId;
              return (
                <button
                  key={opt.wordId}
                  type="button"
                  onClick={() => handleSelectOption(currentQuestion.id, opt.wordId)}
                  className={`min-h-[60px] p-3.5 rounded-xl border text-left transition-colors flex items-center justify-between gap-3 ${
                    selected
                      ? 'bg-[#FFF3E0] border-[#C8282E] text-[#2B2118] shadow-[0_0_0_2px_rgba(200,40,46,0.18)]'
                      : 'bg-[#FFF9F0] border-[#EADFCC] hover:border-[#C8282E] text-[#2B2118]'
                  }`}
                >
                  <span className="text-sm font-semibold">{opt.meaning}</span>
                  <span
                    className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                      selected ? 'border-[#C8282E] bg-[#C8282E]' : 'border-[#C8B9A2]'
                    }`}
                  >
                    {selected && <span className="w-2 h-2 rounded-full bg-white" />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {currentQuestion.kind === 'zh_to_vi' && (
        <div className="space-y-4">
          <div>
            <p className="text-xs text-[#6E5F51] mb-1">Đọc chữ Hán sau và chọn nghĩa tiếng Việt đúng:</p>
            <div className="p-4 rounded-xl bg-[#FFF9F0] border border-[#EADFCC] inline-block min-w-[140px]">
              <h3 className="font-hanzi text-3xl sm:text-4xl font-bold text-[#2B2118]">
                {currentQuestion.prompt}
              </h3>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {currentQuestion.options.map((opt) => {
              const selected = answers[currentQuestion.id] === opt.wordId;
              return (
                <button
                  key={opt.wordId}
                  type="button"
                  onClick={() => handleSelectOption(currentQuestion.id, opt.wordId)}
                  className={`min-h-[60px] p-3.5 rounded-xl border text-left transition-colors flex items-center justify-between gap-3 ${
                    selected
                      ? 'bg-[#FFF3E0] border-[#C8282E] text-[#2B2118] shadow-[0_0_0_2px_rgba(200,40,46,0.18)]'
                      : 'bg-[#FFF9F0] border-[#EADFCC] hover:border-[#C8282E] text-[#2B2118]'
                  }`}
                >
                  <span className="text-sm font-semibold">{opt.meaning}</span>
                  <span
                    className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                      selected ? 'border-[#C8282E] bg-[#C8282E]' : 'border-[#C8B9A2]'
                    }`}
                  >
                    {selected && <span className="w-2 h-2 rounded-full bg-white" />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {currentQuestion.kind === 'vi_to_zh' && (
        <div className="space-y-4">
          <div>
            <p className="text-xs text-[#6E5F51] mb-1">Chọn chữ Hán đúng với nghĩa tiếng Việt:</p>
            <h3 className="font-serif-vn text-xl font-bold text-[#2B2118]">
              {currentQuestion.prompt}
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {currentQuestion.options.map((opt) => {
              const selected = answers[currentQuestion.id] === opt.wordId;
              return (
                <button
                  key={opt.wordId}
                  type="button"
                  onClick={() => handleSelectOption(currentQuestion.id, opt.wordId)}
                  className={`min-h-[60px] p-3.5 rounded-xl border text-left transition-colors flex items-center justify-between gap-3 ${
                    selected
                      ? 'bg-[#FFF3E0] border-[#C8282E] text-[#2B2118] shadow-[0_0_0_2px_rgba(200,40,46,0.18)]'
                      : 'bg-[#FFF9F0] border-[#EADFCC] hover:border-[#C8282E] text-[#2B2118]'
                  }`}
                >
                  <div>
                    <span className="font-hanzi text-2xl font-bold block">{opt.hanzi}</span>
                    {testType === 'mini' && showPinyin && (
                      <span className="font-mono-num text-xs text-[#6E5F51]">{opt.pinyin}</span>
                    )}
                  </div>
                  <span
                    className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                      selected ? 'border-[#C8282E] bg-[#C8282E]' : 'border-[#C8B9A2]'
                    }`}
                  >
                    {selected && <span className="w-2 h-2 rounded-full bg-white" />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {currentQuestion.kind === 'write_recall' && (
        <div className="space-y-4">
          <div>
            <p className="text-xs text-[#6E5F51] mb-1">
              Viết chữ Hán hoặc gõ Pinyin đúng với nghĩa tiếng Việt:
            </p>
            <h3 className="font-serif-vn text-xl font-bold text-[#2B2118]">
              {currentQuestion.prompt}
            </h3>
            <p className="text-xs text-[#6E5F51] mt-1">
              Gợi ý độ dài: {Array.from(currentQuestion.word.hanzi).length} chữ Hán
            </p>
          </div>

          <div className="space-y-2">
            <label htmlFor={`write-input-${currentQuestion.id}`} className="sr-only">
              Nhập chữ Hán hoặc Pinyin
            </label>
            <input
              id={`write-input-${currentQuestion.id}`}
              type="text"
              value={answers[currentQuestion.id] ?? ''}
              onChange={(e) => handleWriteInput(currentQuestion.id, e.target.value)}
              placeholder="Nhập chữ Hán (VD: 你好) hoặc Pinyin (VD: ni hao)"
              className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-[#EADFCC] bg-[#FFF9F0] text-[#2B2118] font-hanzi text-base focus:outline-none focus:ring-2 focus:ring-[#C8282E]/30 focus:border-[#C8282E]"
            />
            <p className="text-[11px] text-[#6E5F51]">
              Chấp nhận gõ chữ Hán chuẩn hoặc Pinyin (có thanh điệu hoặc không dấu thanh).
            </p>
          </div>
        </div>
      )}

      {currentQuestion.kind === 'sentence_order' && (
        <div className="space-y-4">
          <div>
            <p className="text-xs text-[#6E5F51] mb-1">Ghép các từ sau thành câu đúng nghĩa:</p>
            <h3 className="font-serif-vn text-lg font-bold text-[#2B2118]">
              {currentQuestion.prompt}
            </h3>
          </div>

          <div className="min-h-[64px] p-3 rounded-xl bg-[#FFF9F0] border border-[#EADFCC] flex flex-wrap gap-2 items-center">
            {pickedIndices.length === 0 ? (
              <span className="text-xs text-[#6E5F51]">
                Chạm vào các thẻ từ bên dưới để xếp câu...
              </span>
            ) : (
              pickedIndices.map((tokIdx) => (
                <button
                  key={`picked-${tokIdx}`}
                  type="button"
                  onClick={() =>
                    handleToggleToken(
                      currentQuestion.id,
                      tokIdx,
                      currentQuestion.shuffledTokens,
                    )
                  }
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#2B2118] border border-[#2B2118] text-white font-hanzi text-xl font-semibold"
                >
                  {currentQuestion.shuffledTokens[tokIdx]}
                </button>
              ))
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {currentQuestion.shuffledTokens.map((tok, tokIdx) => {
              const isUsed = pickedIndices.includes(tokIdx);
              return (
                <button
                  key={`pool-${tokIdx}`}
                  type="button"
                  disabled={isUsed}
                  onClick={() =>
                    handleToggleToken(
                      currentQuestion.id,
                      tokIdx,
                      currentQuestion.shuffledTokens,
                    )
                  }
                  className={`min-h-[44px] px-3.5 py-2 rounded-xl border font-hanzi text-xl font-semibold transition-colors ${
                    isUsed
                      ? 'bg-[#FFF3E0] text-[#8C7A68] border-[#EADFCC]'
                      : 'bg-[#FFF9F0] text-[#2B2118] border-[#EADFCC] hover:border-[#C8282E]'
                  }`}
                >
                  {tok}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Navigation controls */}
      <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#EADFCC]">
        <button
          type="button"
          disabled={currentIdx === 0}
          onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
          className="min-h-[44px] px-4 py-2 rounded-xl border border-[#EADFCC] bg-[#FFF9F0] text-sm font-semibold text-[#2B2118] disabled:opacity-40"
        >
          Câu trước
        </button>

        {currentIdx < questions.length - 1 ? (
          <button
            type="button"
            onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-[#2B2118] border border-[#2B2118] text-white text-sm font-semibold hover:bg-[#423326]"
          >
            Câu tiếp theo
          </button>
        ) : (
          <button
            type="button"
            onClick={() => handleSubmit(false)}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-[#C8282E] border border-[#C8282E] text-white text-sm font-semibold hover:bg-[#A91E23] cursor-pointer"
          >
            Nộp bài kiểm tra
          </button>
        )}
      </div>
    </ScrollCard>

    {exitPromptOpen && (
      <div
        className="fixed inset-0 z-50 bg-[#2B2118]/60 backdrop-blur-[2px] flex items-center justify-center p-4"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="exam-exit-lock-title"
        data-testid="exam-exit-lock-dialog"
      >
        <ScrollCard className="w-full max-w-[336px] sm:max-w-md bg-[#FFFDF9] border-2 border-[#C8282E] p-4 sm:p-6 space-y-3 sm:space-y-4 max-h-[84dvh] overflow-y-auto shadow-2xl">
          <div className="flex items-start gap-2.5 sm:gap-3">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#FCE8EC] border border-[#C8282E]/40 text-[#C8282E] flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="space-y-1 min-w-0">
              <h3
                id="exam-exit-lock-title"
                className="font-serif-vn text-base sm:text-lg font-bold text-[#2B2118]"
              >
                Không thể thoát giữa chừng
              </h3>
              <p className="text-xs sm:text-sm text-[#4A3A2C] leading-relaxed">
                Bạn đang trong giờ thi ({totalAnswered}/{questions.length} câu đã trả lời). Nếu cố ý thoát ra, hệ thống sẽ{' '}
                <strong className="text-[#C8282E]">nộp và tính điểm luôn</strong> bài thi này.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2 sm:gap-2.5 pt-1">
            <button
              type="button"
              data-testid="exam-stay-btn"
              onClick={() => setExitPromptOpen(false)}
              className="flex-1 min-h-[40px] sm:min-h-[44px] px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-[#2B2118] border border-[#2B2118] text-white text-xs sm:text-sm font-semibold hover:bg-[#423326] transition-colors cursor-pointer"
            >
              Ở lại tiếp tục thi
            </button>
            <button
              type="button"
              data-testid="exam-force-submit-btn"
              onClick={() => handleSubmit(true)}
              className="flex-1 min-h-[40px] sm:min-h-[44px] px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-[#C8282E] border border-[#C8282E] text-white text-xs sm:text-sm font-semibold hover:bg-[#A91E23] transition-colors cursor-pointer"
            >
              Cố ý thoát · Nộp &amp; tính điểm luôn
            </button>
          </div>
        </ScrollCard>
      </div>
    )}
    </>
  );
};
