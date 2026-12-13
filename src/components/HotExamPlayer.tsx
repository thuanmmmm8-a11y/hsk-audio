import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  FileCheck2,
  Headphones,
  Loader2,
  RotateCcw,
  ShieldAlert,
  Volume2,
  XCircle,
} from 'lucide-react';
import { fetchHotExamQuestions } from '../services/firestoreService';
import type {
  HotExamOptionKey,
  HotExamQuestion,
  ManagedHotExam,
  TestResult,
  WrongTestItem,
} from '../types/hsk';
import { isExamNavigationLocked, type ExamLifecyclePhase } from '../utils/examSession';
import { QiProgressBar, ScrollCard } from './XianxiaDecor';

interface HotExamPlayerProps {
  exam: ManagedHotExam;
  userId: string;
  initialShowPinyin?: boolean;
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
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function summarizeOption(q: HotExamQuestion, key?: HotExamOptionKey): string {
  if (!key) return '(Bỏ trống)';
  const opt = q.options.find((o) => o.key === key);
  if (!opt) return key;
  return opt.text ? `${opt.key}. ${opt.text}` : `${opt.key} (Hình ảnh)`;
}

export const HotExamPlayer: React.FC<HotExamPlayerProps> = ({
  exam,
  userId,
  initialShowPinyin = true,
  externalExitRequestTick = 0,
  onExamLockChange,
  onComplete,
  onExit,
}) => {
  const [questions, setQuestions] = useState<HotExamQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [phase, setPhase] = useState<ExamLifecyclePhase>('confirm');
  const [currentIdx, setCurrentIdx] = useState(0);
  const [skillFilter, setSkillFilter] = useState<'all' | 'listening' | 'reading'>('all');
  const [showPinyin, setShowPinyin] = useState(initialShowPinyin);
  const [answers, setAnswers] = useState<Record<string, HotExamOptionKey>>({});
  const [remainingSeconds, setRemainingSeconds] = useState(exam.durationMinutes * 60);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [submittedResult, setSubmittedResult] = useState<TestResult | null>(null);
  const [wasForcedExit, setWasForcedExit] = useState(false);
  const [exitPromptOpen, setExitPromptOpen] = useState(false);

  const hasSubmittedRef = useRef(false);
  const lastExitTickRef = useRef(externalExitRequestTick);

  const loadExamQuestions = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const items = await fetchHotExamQuestions(exam.id);
      setQuestions(items);
      if (items.length === 0) {
        setLoadError('Bộ đề này chưa có câu hỏi nào trên Firestore.');
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Không thể tải danh sách câu hỏi đề thi.');
    } finally {
      setLoading(false);
    }
  }, [exam.id]);

  useEffect(() => {
    void loadExamQuestions();
  }, [loadExamQuestions]);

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
    window.history.pushState({ hannguHotExamLock: true }, '', window.location.href);
    const handlePopState = () => {
      window.history.pushState({ hannguHotExamLock: true }, '', window.location.href);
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

  const handleSubmit = useCallback(
    (forcedExit: boolean = false) => {
      if (hasSubmittedRef.current || questions.length === 0) return;
      hasSubmittedRef.current = true;
      setExitPromptOpen(false);
      setWasForcedExit(forcedExit);

      let correctCount = 0;
      const wrongItems: WrongTestItem[] = [];

      for (const q of questions) {
        const picked = answers[q.id];
        if (picked === q.correct) {
          correctCount += 1;
        } else if (wrongItems.length < 50) {
          const promptText = [q.stem, q.question].filter(Boolean).join(' · ') || `Câu ${q.questionNo}`;
          wrongItems.push({
            prompt: `Câu ${q.questionNo}: ${promptText}`.slice(0, 300),
            userAnswer: summarizeOption(q, picked).slice(0, 200),
            correctAnswer: summarizeOption(q, q.correct).slice(0, 200),
            pinyin: showPinyin ? q.stemPinyin.slice(0, 200) : '',
            wordId: q.id.slice(0, 128),
          });
        }
      }

      const totalQuestions = Math.min(300, questions.length);
      const boundedCorrect = Math.min(totalQuestions, correctCount);
      const score = totalQuestions > 0 ? Math.round((boundedCorrect / totalQuestions) * 100) : 0;

      const result: TestResult = {
        id: `test_${Date.now()}`,
        userId,
        testType: 'level',
        hskLevel: exam.hskLevel,
        lessonId: exam.id,
        score,
        correctCount: boundedCorrect,
        totalQuestions,
        durationSeconds: Math.min(86400, Math.max(0, elapsedSeconds)),
        wrongItems,
        createdAtMs: Date.now(),
      };

      setSubmittedResult(result);
      setPhase('submitted');
      onComplete(result, [], [], { forcedExit });
    },
    [answers, elapsedSeconds, exam.hskLevel, exam.id, onComplete, questions, showPinyin, userId],
  );

  useEffect(() => {
    if (phase !== 'active') return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          handleSubmit(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, handleSubmit]);

  const listeningCount = useMemo(
    () => questions.filter((q) => q.skill === 'listening').length,
    [questions],
  );
  const readingCount = useMemo(
    () => questions.filter((q) => q.skill === 'reading').length,
    [questions],
  );
  const answeredCount = useMemo(
    () => questions.filter((q) => Boolean(answers[q.id])).length,
    [questions, answers],
  );

  const visibleIndices = useMemo(() => {
    const out: number[] = [];
    questions.forEach((q, idx) => {
      if (skillFilter === 'all' || q.skill === skillFilter) out.push(idx);
    });
    return out;
  }, [questions, skillFilter]);

  const currentQuestion = questions[currentIdx] || null;

  const handleRestart = () => {
    hasSubmittedRef.current = false;
    setAnswers({});
    setCurrentIdx(0);
    setSkillFilter('all');
    setElapsedSeconds(0);
    setRemainingSeconds(exam.durationMinutes * 60);
    setSubmittedResult(null);
    setWasForcedExit(false);
    setPhase('active');
  };

  if (loading) {
    return (
      <ScrollCard className="p-8 bg-white border border-[#EADFCC] text-center space-y-3">
        <Loader2 className="w-8 h-8 text-[#1E5B3A] animate-spin mx-auto" />
        <p className="font-serif-vn text-base font-extrabold text-[#2B2118]">
          Đang tải đề thi {exam.code}...
        </p>
      </ScrollCard>
    );
  }

  if (loadError || questions.length === 0) {
    return (
      <ScrollCard className="p-8 bg-white border border-[#EADFCC] text-center space-y-4">
        <AlertTriangle className="w-10 h-10 text-[#C8282E] mx-auto" />
        <h3 className="font-serif-vn text-lg font-extrabold text-[#2B2118]">
          Không thể mở đề thi {exam.code}
        </h3>
        <p className="text-sm text-[#6E5F51]">{loadError}</p>
        <div className="flex justify-center gap-2">
          <button
            type="button"
            onClick={() => void loadExamQuestions()}
            className="min-h-[40px] px-4 rounded-full bg-[#1E5B3A] text-white text-xs font-extrabold cursor-pointer"
          >
            Thử tải lại
          </button>
          <button
            type="button"
            onClick={onExit}
            className="min-h-[40px] px-4 rounded-full border border-[#EADFCC] text-xs font-bold text-[#2B2118] cursor-pointer"
          >
            Quay lại
          </button>
        </div>
      </ScrollCard>
    );
  }

  /* -------------------- PHASE 1: CONFIRMATION -------------------- */
  if (phase === 'confirm') {
    return (
      <ScrollCard className="p-6 sm:p-8 bg-white border border-[#EADFCC] space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-[#FCE8EC] text-[#C8282E] text-xs font-extrabold">
              HSK {exam.hskLevel}
            </span>
            <span className="px-3 py-1 rounded-full bg-[#E3F2DC] text-[#1E5B3A] text-xs font-extrabold font-mono-num">
              {exam.code}
            </span>
          </div>
          <button
            type="button"
            onClick={onExit}
            className="min-h-[36px] px-3.5 rounded-full border border-[#EADFCC] text-xs font-bold text-[#2B2118] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Quay lại</span>
          </button>
        </div>

        <div className="space-y-2">
          <h2 className="font-serif-vn text-xl sm:text-2xl font-extrabold text-[#2B2118]">
            {exam.title || `Đề thi mô phỏng HSK ${exam.hskLevel} · ${exam.code}`}
          </h2>
          <p className="text-sm text-[#6E5F51]">
            {exam.publisher} · Phiên bản {exam.versionTag} · Chế độ thi máy trực tuyến
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-4 rounded-2xl bg-[#FFFDF9] border border-[#EADFCC]">
            <p className="text-xs font-bold text-[#6E5F51]">Tổng số câu hỏi</p>
            <p className="font-mono-num text-xl font-extrabold text-[#2B2118] mt-1">
              {questions.length} câu
            </p>
            <p className="text-[11px] text-[#6E5F51] mt-0.5">
              Nghe: {listeningCount} · Đọc: {readingCount}
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-[#FFFDF9] border border-[#EADFCC]">
            <p className="text-xs font-bold text-[#6E5F51]">Thời gian làm bài</p>
            <p className="font-mono-num text-xl font-extrabold text-[#C8282E] mt-1">
              {exam.durationMinutes} phút
            </p>
            <p className="text-[11px] text-[#6E5F51] mt-0.5">
              Tự động nộp bài khi hết giờ
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-[#FFFDF9] border border-[#EADFCC]">
            <p className="text-xs font-bold text-[#6E5F51]">Điều kiện đạt mốc</p>
            <p className="font-mono-num text-xl font-extrabold text-[#1E5B3A] mt-1">
              ≥ 60%
            </p>
            <p className="text-[11px] text-[#6E5F51] mt-0.5">
              Lưu điểm vào hồ sơ &amp; bảng xếp hạng
            </p>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#FFF9F0] border border-[#F6C453] text-xs text-[#6B4315] space-y-1">
          <p className="font-extrabold">Lưu ý phòng thi:</p>
          <p>
            Khi bắt đầu làm bài, hệ thống sẽ khóa chuyển tab cho đến khi bạn bấm nộp bài. Câu có file nghe sẽ hiển thị trình phát âm thanh trực tiếp.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onExit}
            className="min-h-[42px] px-5 rounded-full border border-[#EADFCC] text-xs font-bold text-[#2B2118] cursor-pointer"
          >
            Để sau
          </button>
          <button
            type="button"
            onClick={() => {
              hasSubmittedRef.current = false;
              setRemainingSeconds(exam.durationMinutes * 60);
              setElapsedSeconds(0);
              setPhase('active');
            }}
            className="min-h-[42px] px-6 rounded-full bg-[#C8282E] hover:bg-[#A91E23] text-white text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer"
          >
            <FileCheck2 className="w-4 h-4" />
            <span>Bắt đầu làm bài ngay</span>
          </button>
        </div>
      </ScrollCard>
    );
  }

  /* -------------------- PHASE 3: SUBMITTED REVIEW -------------------- */
  if (phase === 'submitted' && submittedResult) {
    const passed = submittedResult.score >= 60;
    return (
      <div className="space-y-5">
        <ScrollCard className="p-6 sm:p-8 bg-white border border-[#EADFCC] space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
                  passed ? 'bg-[#E3F2DC] text-[#1E5B3A]' : 'bg-[#FCE8EC] text-[#C8282E]'
                }`}
              >
                <Award className="w-7 h-7" />
              </div>
              <div>
                <h2 className="font-serif-vn text-xl font-extrabold text-[#2B2118]">
                  {wasForcedExit ? 'Đã nộp bài sớm' : 'Hoàn thành bài thi'}: {exam.code}
                </h2>
                <p className="text-xs text-[#6E5F51]">
                  {exam.title || `Đề thi HSK ${exam.hskLevel}`} · Thời gian làm:{' '}
                  {formatDuration(submittedResult.durationSeconds)}
                </p>
              </div>
            </div>

            <div className="text-right">
              <p className="font-mono-num text-3xl font-extrabold text-[#C8282E]">
                {submittedResult.score}/100
              </p>
              <p className="text-xs font-bold text-[#1E5B3A]">
                Đúng {submittedResult.correctCount}/{submittedResult.totalQuestions} câu
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#EADFCC]">
            <button
              type="button"
              onClick={handleRestart}
              className="min-h-[40px] px-4 rounded-full border border-[#EADFCC] bg-white hover:bg-[#FFF3E0] text-xs font-bold text-[#2B2118] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Làm lại đề này</span>
            </button>
            <button
              type="button"
              onClick={onExit}
              className="min-h-[40px] px-5 rounded-full bg-[#1E5B3A] hover:bg-[#17462C] text-white text-xs font-extrabold cursor-pointer"
            >
              Về trang chủ
            </button>
          </div>
        </ScrollCard>

        {/* Detailed review list */}
        <ScrollCard className="p-5 sm:p-6 bg-white border border-[#EADFCC] space-y-4">
          <h3 className="font-serif-vn text-base font-extrabold text-[#2B2118]">
            Chi tiết đáp án &amp; giải thích ({questions.length} câu)
          </h3>

          <div className="space-y-4">
            {questions.map((q) => {
              const userPick = answers[q.id];
              const isCorrect = userPick === q.correct;
              return (
                <div
                  key={q.id}
                  className={`p-4 rounded-2xl border space-y-3 ${
                    isCorrect
                      ? 'bg-[#F8FCF5] border-[#B7DFBA]'
                      : 'bg-[#FFFDF9] border-[#F3BFC4]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-[#2B2118] text-white">
                        Câu {q.questionNo}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[#FFF3E0] text-[#8E5B24] text-[11px] font-bold">
                        {q.skill === 'listening' ? 'Nghe' : 'Đọc'} · Part {q.part}
                      </span>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-extrabold ${
                        isCorrect ? 'text-[#1E5B3A]' : 'text-[#C8282E]'
                      }`}
                    >
                      {isCorrect ? (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Đúng ({q.correct})</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-4 h-4" />
                          <span>
                            Bạn chọn {userPick || 'trống'} · Đáp án đúng: {q.correct}
                          </span>
                        </>
                      )}
                    </span>
                  </div>

                  {q.audioUrl && (
                    <audio
                      key={`${q.id}_review`}
                      controls
                      preload="none"
                      src={q.audioUrl}
                      className="w-full h-9"
                    />
                  )}

                  {q.stem && (
                    <p className="font-hanzi text-base text-[#2B2118] whitespace-pre-line">
                      {q.stem}
                    </p>
                  )}
                  {q.stemPinyin && (
                    <p className="text-xs text-[#6E5F51] whitespace-pre-line">{q.stemPinyin}</p>
                  )}
                  {q.question && (
                    <p className="text-sm font-bold text-[#2B2118] whitespace-pre-line">
                      {q.question}
                    </p>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {q.options.map((opt) => {
                      const pickedThis = userPick === opt.key;
                      const correctThis = q.correct === opt.key;
                      return (
                        <div
                          key={opt.key}
                          className={`p-2.5 rounded-xl border text-xs ${
                            correctThis
                              ? 'bg-[#E3F2DC] border-[#1E5B3A] font-bold text-[#1E5B3A]'
                              : pickedThis
                                ? 'bg-[#FCE8EC] border-[#C8282E] font-bold text-[#C8282E]'
                                : 'bg-white border-[#EADFCC] text-[#2B2118]'
                          }`}
                        >
                          <div className="flex items-start gap-2">
                            <span className="font-mono-num font-extrabold shrink-0">{opt.key}.</span>
                            <div className="space-y-1.5 min-w-0 flex-1">
                              {opt.imageUrl && (
                                <img
                                  src={opt.imageUrl}
                                  alt={opt.text || `Đáp án ${opt.key}`}
                                  referrerPolicy="no-referrer"
                                  className="max-h-28 rounded-lg border border-[#EADFCC] object-contain bg-white"
                                />
                              )}
                              {opt.text && <p className="whitespace-pre-line">{opt.text}</p>}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {q.explanation && (
                    <div className="p-3 rounded-xl bg-white border border-[#EADFCC] text-xs text-[#2B2118]">
                      <span className="font-extrabold text-[#1E5B3A]">Giải thích: </span>
                      <span className="whitespace-pre-line">{q.explanation}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </ScrollCard>
      </div>
    );
  }

  /* -------------------- PHASE 2: ACTIVE EXAM -------------------- */
  if (!currentQuestion) return null;

  const progressPercent =
    questions.length > 0 ? Math.round((answeredCount / questions.length) * 100) : 0;

  return (
    <div className="space-y-4">
      {/* Top Sticky Exam Bar */}
      <ScrollCard className="p-4 bg-white border border-[#EADFCC] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full bg-[#FCE8EC] text-[#C8282E] text-[11px] font-extrabold">
                HSK {exam.hskLevel}
              </span>
              <span className="font-mono-num text-sm font-extrabold text-[#2B2118]">
                {exam.code}
              </span>
              {exam.title && (
                <span className="text-xs font-bold text-[#6E5F51] truncate">{exam.title}</span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowPinyin((v) => !v)}
              className="min-h-[34px] px-3 rounded-full border border-[#EADFCC] bg-[#FFFDF9] text-xs font-bold text-[#2B2118] inline-flex items-center gap-1 cursor-pointer"
            >
              {showPinyin ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>{showPinyin ? 'Ẩn Pinyin' : 'Hiện Pinyin'}</span>
            </button>

            <div
              className={`min-h-[34px] px-3 rounded-full font-mono-num text-xs font-extrabold inline-flex items-center gap-1.5 ${
                remainingSeconds <= 300
                  ? 'bg-[#FCE8EC] text-[#C8282E]'
                  : 'bg-[#FFF3E0] text-[#8E5B24]'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>{formatDuration(remainingSeconds)}</span>
            </div>

            <button
              type="button"
              onClick={() => setExitPromptOpen(true)}
              className="min-h-[34px] px-3 rounded-full border border-[#EADFCC] bg-white hover:bg-[#FFF3E0] text-xs font-bold text-[#6E5F51] cursor-pointer"
            >
              Thoát
            </button>

            <button
              type="button"
              onClick={() => handleSubmit(false)}
              className="min-h-[34px] px-4 rounded-full bg-[#C8282E] hover:bg-[#A91E23] text-white text-xs font-extrabold cursor-pointer"
            >
              Nộp bài ({answeredCount}/{questions.length})
            </button>
          </div>
        </div>

        <QiProgressBar percent={progressPercent} />
      </ScrollCard>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left: Active Question */}
        <div className="lg:col-span-8">
          <ScrollCard className="p-5 sm:p-6 bg-white border border-[#EADFCC] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EADFCC]">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-3 py-1 rounded-full bg-[#2B2118] text-white font-mono-num text-xs font-extrabold">
                  Câu {currentQuestion.questionNo}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-[#E3F2DC] text-[#1E5B3A] text-xs font-extrabold inline-flex items-center gap-1">
                  {currentQuestion.skill === 'listening' ? (
                    <Headphones className="w-3.5 h-3.5" />
                  ) : (
                    <BookOpen className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {currentQuestion.skill === 'listening' ? 'Nghe' : 'Đọc'} · Part{' '}
                    {currentQuestion.part}
                  </span>
                </span>
              </div>
              <span className="text-xs font-bold text-[#6E5F51] font-mono-num">
                {currentIdx + 1} / {questions.length}
              </span>
            </div>

            {/* Audio Player */}
            {currentQuestion.audioUrl ? (
              <div className="p-3.5 rounded-2xl bg-[#FFFDF9] border border-[#EADFCC] space-y-2">
                <p className="text-xs font-extrabold text-[#1E5B3A] flex items-center gap-1.5">
                  <Volume2 className="w-4 h-4" />
                  <span>File nghe câu {currentQuestion.questionNo}</span>
                </p>
                <audio
                  key={currentQuestion.id}
                  controls
                  preload="none"
                  src={currentQuestion.audioUrl}
                  className="w-full"
                />
              </div>
            ) : currentQuestion.skill === 'listening' ? (
              <div className="p-3 rounded-2xl bg-[#FFF4D6] border border-[#F6C453] text-xs font-bold text-[#8E5B24] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Thiếu file nghe cho câu hỏi này.</span>
              </div>
            ) : null}

            {/* Prompt Image */}
            {currentQuestion.imageUrl && (
              <div className="rounded-2xl border border-[#EADFCC] bg-[#FFFDF9] p-3 flex justify-center">
                <img
                  src={currentQuestion.imageUrl}
                  alt={`Hình minh họa câu ${currentQuestion.questionNo}`}
                  referrerPolicy="no-referrer"
                  className="max-h-72 rounded-xl object-contain"
                />
              </div>
            )}

            {/* Stem / Pinyin / Question */}
            {currentQuestion.stem && (
              <div className="p-4 rounded-2xl bg-[#FFFDF9] border border-[#EADFCC] space-y-2">
                <p className="font-hanzi text-lg sm:text-xl leading-relaxed text-[#2B2118] whitespace-pre-line">
                  {currentQuestion.stem}
                </p>
                {showPinyin && currentQuestion.stemPinyin && (
                  <p className="text-sm text-[#6E5F51] leading-relaxed whitespace-pre-line">
                    {currentQuestion.stemPinyin}
                  </p>
                )}
              </div>
            )}

            {!currentQuestion.stem && showPinyin && currentQuestion.stemPinyin && (
              <p className="text-sm text-[#6E5F51] whitespace-pre-line">
                {currentQuestion.stemPinyin}
              </p>
            )}

            {currentQuestion.question && (
              <p className="text-base font-extrabold text-[#2B2118] leading-relaxed whitespace-pre-line">
                {currentQuestion.question}
              </p>
            )}

            {/* Options A-F */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              {currentQuestion.options.map((opt) => {
                const selected = answers[currentQuestion.id] === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() =>
                      setAnswers((prev) => ({
                        ...prev,
                        [currentQuestion.id]: opt.key,
                      }))
                    }
                    className={`p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                      selected
                        ? 'border-[#C8282E] bg-[#FCE8EC]/70 shadow-xs'
                        : 'border-[#EADFCC] bg-white hover:border-[#F6C453] hover:bg-[#FFFDF9]'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <span
                        className={`w-7 h-7 rounded-full font-mono-num text-xs font-extrabold flex items-center justify-center shrink-0 ${
                          selected
                            ? 'bg-[#C8282E] text-white'
                            : 'bg-[#FFF3E0] text-[#8E5B24]'
                        }`}
                      >
                        {opt.key}
                      </span>
                      <div className="min-w-0 flex-1 space-y-2">
                        {opt.imageUrl && (
                          <img
                            src={opt.imageUrl}
                            alt={opt.text || `Lựa chọn ${opt.key}`}
                            referrerPolicy="no-referrer"
                            className="max-h-40 w-full rounded-xl border border-[#EADFCC] object-contain bg-white"
                          />
                        )}
                        {opt.text && (
                          <p
                            className={`text-sm leading-snug whitespace-pre-line ${
                              opt.imageUrl
                                ? 'text-xs font-bold text-[#6E5F51]'
                                : 'font-bold text-[#2B2118]'
                            }`}
                          >
                            {opt.text}
                          </p>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Bottom Prev / Next */}
            <div className="flex items-center justify-between pt-3 border-t border-[#EADFCC]">
              <button
                type="button"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                className="min-h-[40px] px-4 rounded-full border border-[#EADFCC] bg-white hover:bg-[#FFF3E0] text-xs font-bold text-[#2B2118] inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Câu trước</span>
              </button>

              {currentIdx < questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                  className="min-h-[40px] px-5 rounded-full bg-[#1E5B3A] hover:bg-[#17462C] text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>Câu tiếp theo</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleSubmit(false)}
                  className="min-h-[40px] px-5 rounded-full bg-[#C8282E] hover:bg-[#A91E23] text-white text-xs font-extrabold cursor-pointer"
                >
                  Nộp bài ngay
                </button>
              )}
            </div>
          </ScrollCard>
        </div>

        {/* Right: Question Palette */}
        <div className="lg:col-span-4">
          <ScrollCard className="p-4 bg-white border border-[#EADFCC] space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#2B2118]">Danh sách câu hỏi</h3>
              <span className="text-xs font-bold text-[#1E5B3A] font-mono-num">
                Đã làm {answeredCount}/{questions.length}
              </span>
            </div>

            {listeningCount > 0 && readingCount > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'all', label: `Tất cả (${questions.length})` },
                    { id: 'listening', label: `Nghe (${listeningCount})` },
                    { id: 'reading', label: `Đọc (${readingCount})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSkillFilter(tab.id)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer ${
                      skillFilter === tab.id
                        ? 'bg-[#1E5B3A] text-white border-[#1E5B3A]'
                        : 'bg-[#FFF9F0] text-[#2B2118] border-[#EADFCC]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-5 sm:grid-cols-6 lg:grid-cols-5 gap-1.5 max-h-[340px] overflow-y-auto pr-0.5">
              {visibleIndices.map((idx) => {
                const q = questions[idx];
                const isCurrent = idx === currentIdx;
                const isAnswered = Boolean(answers[q.id]);
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentIdx(idx)}
                    className={`h-9 rounded-xl font-mono-num text-xs font-extrabold border cursor-pointer transition-colors ${
                      isCurrent
                        ? 'bg-[#C8282E] text-white border-[#C8282E]'
                        : isAnswered
                          ? 'bg-[#E3F2DC] text-[#1E5B3A] border-[#1E5B3A]/40'
                          : 'bg-[#FFFDF9] text-[#2B2118] border-[#EADFCC] hover:bg-[#FFF3E0]'
                    }`}
                  >
                    {q.questionNo}
                  </button>
                );
              })}
            </div>
          </ScrollCard>
        </div>
      </div>

      {/* Exit Guard Modal */}
      {exitPromptOpen && (
        <div className="fixed inset-0 z-50 bg-[#2B2118]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-3xl border border-[#EADFCC] p-5 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2.5 text-[#C8282E]">
              <ShieldAlert className="w-6 h-6 shrink-0" />
              <h3 className="font-serif-vn text-lg font-extrabold text-[#2B2118]">
                Bạn đang trong giờ làm bài!
              </h3>
            </div>
            <p className="text-xs text-[#6E5F51] leading-relaxed">
              Nếu rời khỏi lúc này, hệ thống sẽ chấm điểm các câu bạn đã chọn. Bạn có muốn tiếp tục làm bài hay nộp bài ngay?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setExitPromptOpen(false)}
                className="min-h-[38px] px-4 rounded-full bg-[#1E5B3A] text-white text-xs font-extrabold cursor-pointer"
              >
                Tiếp tục làm bài
              </button>
              <button
                type="button"
                onClick={() => handleSubmit(true)}
                className="min-h-[38px] px-4 rounded-full border border-[#C8282E]/40 bg-[#FCE8EC] text-[#C8282E] text-xs font-extrabold cursor-pointer"
              >
                Nộp bài &amp; Thoát
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
