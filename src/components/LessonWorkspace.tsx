import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  FileCheck2,
  FolderOpen,
  Gauge,
  Languages,
  Loader2,
  PenTool,
  Puzzle,
  RotateCcw,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react';
import { getNeutralHskLevelLabel } from '../utils/dashboard';
import {
  formatCooldownRemaining,
  isPinyinEnabledForLevel,
} from '../config/hskSettings';
import type {
  HskLevelConfig,
  Lesson,
  LessonProgress,
  SrsProgress,
  SrsRating,
  TestResult,
  VocabWord,
} from '../types/hsk';
import { getCumulativePriorWords } from '../utils/curriculumPool';
import {
  generateAiSentenceExercises,
  type GeneratedSentenceExercise,
} from '../services/geminiSentenceService';
import {
  checkSentenceOrder,
  generateVocabChoices,
  getSentenceTokensForWord,
  shuffleTokensNonIdentical,
} from '../utils/quiz';
import { speakChinese } from '../utils/speech';
import { buildInterleavedReadingLines } from '../utils/readingLines';
import {
  findInitialVocabIndex,
  findNextVocabIndex,
  validateVocabReadConfirmation,
} from '../utils/vocabCheck';
import { HanziWriterPad } from './HanziWriterPad';
import { TestRunner } from './TestRunner';
import { QiProgressBar, ScrollCard } from './XianxiaDecor';

export type LessonTab = 'vocab' | 'reading' | 'translate' | 'sentence' | 'writing' | 'minitest';

export interface LessonTabRequest {
  tab: LessonTab;
  readingSubTab?: 'all' | 'text' | 'grammar';
  grammarIndex?: number;
  wordId?: string;
  nonce: number;
}

interface LessonWorkspaceProps {
  lesson: Lesson;
  lessonWords: VocabWord[];
  levelWords: VocabWord[];
  allLessons: Lesson[];
  allWords: VocabWord[];
  progress?: LessonProgress;
  srsMap: Record<string, SrsProgress>;
  hskConfigs: Record<number, HskLevelConfig>;
  miniCooldownRemainingMs: number;
  userId: string;
  externalExitRequestTick?: number;
  requestedTab?: LessonTabRequest | null;
  onActiveTabChange?: (tab: LessonTab, readingSubTab: 'all' | 'text' | 'grammar') => void;
  onExamLockChange?: (locked: boolean) => void;
  onBack: () => void;
  onMarkSectionDone: (
    lessonId: string,
    hskLevel: number,
    patch: Partial<LessonProgress>,
    bonusLabel?: string,
  ) => void;
  onRecordWordReview: (
    word: VocabWord,
    rating: SrsRating,
    options?: { awardTuVi?: boolean; resetComboOnWrong?: boolean },
  ) => void;
  onAwardCorrect: () => void;
  onRecordWrong: () => void;
  onTestComplete: (
    result: TestResult,
    wrongWordIds: string[],
    correctWordIds: string[],
    options?: { forcedExit?: boolean },
  ) => void;
  onCompleteQuizStep?: () => void;
  onCompleteSentenceStep?: () => void;
}

function getVocabConfirmStorageKey(userId: string, lessonId: string): string {
  return `hanngu_vocab_confirmed_v1_${userId}_${lessonId}`;
}

function loadConfirmedVocabMap(
  userId: string,
  lessonId: string,
  words: VocabWord[],
  vocabDone?: boolean,
): Record<string, boolean> {
  const result: Record<string, boolean> = {};
  if (vocabDone) {
    words.forEach((w) => {
      result[w.id] = true;
    });
    return result;
  }
  if (typeof localStorage === 'undefined') return result;
  try {
    const raw = localStorage.getItem(getVocabConfirmStorageKey(userId, lessonId));
    if (!raw) return result;
    const parsed = JSON.parse(raw) as Record<string, boolean>;
    words.forEach((w) => {
      if (parsed[w.id]) result[w.id] = true;
    });
  } catch {
    // Ignore storage errors
  }
  return result;
}

interface ActiveSentenceItem {
  id: string;
  meaning: string;
  pinyin: string;
  hanzi: string;
  targetTokens: string[];
  sourceWord?: VocabWord;
  usedWords?: string[];
  isAi: boolean;
}

export const LessonWorkspace: React.FC<LessonWorkspaceProps> = ({
  lesson,
  lessonWords,
  levelWords,
  allLessons,
  allWords,
  progress,
  srsMap,
  hskConfigs,
  miniCooldownRemainingMs,
  userId,
  externalExitRequestTick = 0,
  requestedTab = null,
  onActiveTabChange,
  onExamLockChange,
  onBack,
  onMarkSectionDone,
  onRecordWordReview,
  onAwardCorrect,
  onRecordWrong,
  onTestComplete,
  onCompleteQuizStep,
  onCompleteSentenceStep,
}) => {
  const [activeTab, setActiveTab] = useState<LessonTab>(() => requestedTab?.tab ?? 'vocab');
  const [miniSessionActive, setMiniSessionActive] = useState(
    () => requestedTab?.tab === 'minitest' && miniCooldownRemainingMs === 0,
  );
  const [miniExamLocked, setMiniExamLocked] = useState(false);
  const [localMiniExitTick, setLocalMiniExitTick] = useState(0);
  const [slowMode, setSlowMode] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [showPinyin, setShowPinyin] = useState(true);
  const [showMeaning, setShowMeaning] = useState(true);

  const handleMiniExamLockChange = useCallback(
    (locked: boolean) => {
      setMiniExamLocked(locked);
      onExamLockChange?.(locked);
    },
    [onExamLockChange],
  );

  const allowLevelPinyin = isPinyinEnabledForLevel(lesson.hskLevel, hskConfigs);

  // Per-word listen + type word + type meaning confirmation state in Từ mới tab (1 word at a time)
  const [listenedWords, setListenedWords] = useState<Record<string, boolean>>({});
  const [wordInputs, setWordInputs] = useState<Record<string, string>>({});
  const [meaningInputs, setMeaningInputs] = useState<Record<string, string>>({});
  const [vocabErrors, setVocabErrors] = useState<Record<string, string>>({});
  const [confirmedWords, setConfirmedWords] = useState<Record<string, boolean>>(() =>
    loadConfirmedVocabMap(userId, lesson.id, lessonWords, progress?.vocabDone),
  );
  const [vocabIdx, setVocabIdx] = useState<number>(() => {
    if (requestedTab?.wordId) {
      const found = lessonWords.findIndex((w) => w.id === requestedTab.wordId);
      if (found >= 0) return found;
    }
    return findInitialVocabIndex(
      lessonWords,
      loadConfirmedVocabMap(userId, lesson.id, lessonWords, progress?.vocabDone),
      progress?.vocabDone,
    );
  });
  const [vocabDrawerOpen, setVocabDrawerOpen] = useState(false);
  const [vocabStepNotice, setVocabStepNotice] = useState('');
  const [expandedGrammarIdx, setExpandedGrammarIdx] = useState<number | 'all' | null>(0);
  const [readingDrawerTab, setReadingDrawerTab] = useState<'all' | 'text' | 'grammar'>(
    () => requestedTab?.readingSubTab ?? 'all',
  );

  useEffect(() => {
    if (!requestedTab) return;
    if (miniExamLocked && requestedTab.tab !== 'minitest') {
      setLocalMiniExitTick((t) => t + 1);
      return;
    }
    setActiveTab(requestedTab.tab);
    if (requestedTab.readingSubTab) {
      setReadingDrawerTab(requestedTab.readingSubTab);
      if (requestedTab.readingSubTab === 'grammar') {
        setExpandedGrammarIdx(
          typeof requestedTab.grammarIndex === 'number' ? requestedTab.grammarIndex : 'all',
        );
      }
    }
    if (requestedTab.tab === 'minitest') {
      if (miniCooldownRemainingMs === 0) {
        setMiniSessionActive(true);
      }
    } else {
      setMiniSessionActive(false);
    }
    if (requestedTab.wordId) {
      const idx = lessonWords.findIndex((w) => w.id === requestedTab.wordId);
      if (idx >= 0) {
        setVocabIdx(idx);
        setVocabStepNotice('');
      }
    }
  }, [requestedTab, lessonWords, miniCooldownRemainingMs, miniExamLocked]);

  const onActiveTabChangeRef = useRef(onActiveTabChange);
  onActiveTabChangeRef.current = onActiveTabChange;

  useEffect(() => {
    onActiveTabChangeRef.current?.(activeTab, readingDrawerTab);
  }, [activeTab, readingDrawerTab]);

  // Translate quiz state
  const [transIdx, setTransIdx] = useState(0);
  const [transSelectedId, setTransSelectedId] = useState<string | null>(null);
  const [transIsWrongShake, setTransIsWrongShake] = useState(false);
  const [transCorrectCount, setTransCorrectCount] = useState(0);

  // Sentence builder state
  const [sentenceSource, setSentenceSource] = useState<'lesson' | 'ai'>('lesson');
  const [aiSentences, setAiSentences] = useState<GeneratedSentenceExercise[]>([]);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [sentIdx, setSentIdx] = useState(0);
  const [pickedTokenIndices, setPickedTokenIndices] = useState<number[]>([]);
  const [draggedFromPoolIdx, setDraggedFromPoolIdx] = useState<number | null>(null);
  const [sentFeedback, setSentFeedback] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [sentWrongShake, setSentWrongShake] = useState(false);

  // Writing word index
  const [writeIdx, setWriteIdx] = useState(0);

  const playAudio = (text: string, id: string, listenedWordId?: string) => {
    if (listenedWordId) {
      setListenedWords((prev) => ({ ...prev, [listenedWordId]: true }));
      setVocabErrors((prev) => {
        if (!prev[listenedWordId]) return prev;
        const copy = { ...prev };
        delete copy[listenedWordId];
        return copy;
      });
    }
    speakChinese(text, {
      slow: slowMode,
      onStart: () => setSpeakingId(id),
      onEnd: () => setSpeakingId((cur) => (cur === id ? null : cur)),
    });
  };

  const confirmedWordCount = useMemo(
    () =>
      lessonWords.filter((w) => Boolean(progress?.vocabDone || confirmedWords[w.id])).length,
    [lessonWords, confirmedWords, progress?.vocabDone],
  );
  const allWordsConfirmed =
    lessonWords.length > 0 && confirmedWordCount === lessonWords.length;
  const safeVocabIdx =
    lessonWords.length > 0 ? Math.min(Math.max(0, vocabIdx), lessonWords.length - 1) : 0;
  const currentVocabWord = lessonWords[safeVocabIdx] || null;
  const unconfirmedRemainingCount = Math.max(0, lessonWords.length - confirmedWordCount);

  const handleConfirmVocabWord = (word: VocabWord) => {
    const check = validateVocabReadConfirmation({
      hasListened: Boolean(listenedWords[word.id]),
      wordInput: wordInputs[word.id] || '',
      meaningInput: meaningInputs[word.id] || '',
      word,
    });

    if (!check.ok) {
      const errMsg =
        check.reason === 'not_listened'
          ? 'Hãy bấm nút loa nghe phát âm từ này trước khi xác nhận.'
          : check.reason === 'wrong_word'
            ? 'Từ vừa điền chưa khớp (nhập đúng Chữ Hán hoặc Pinyin).'
            : 'Nghĩa tiếng Việt vừa điền chưa khớp với từ này.';
      setVocabErrors((prev) => ({ ...prev, [word.id]: errMsg }));
      setVocabStepNotice('');
      if (check.reason === 'not_listened') {
        onRecordWrong();
      } else {
        onRecordWordReview(word, 'again', { awardTuVi: true });
      }
      return;
    }

    setVocabErrors((prev) => {
      if (!prev[word.id]) return prev;
      const copy = { ...prev };
      delete copy[word.id];
      return copy;
    });

    const nextConfirmed = { ...confirmedWords, [word.id]: true };
    setConfirmedWords(nextConfirmed);
    try {
      localStorage.setItem(
        getVocabConfirmStorageKey(userId, lesson.id),
        JSON.stringify(nextConfirmed),
      );
    } catch {
      // Ignore storage quota issues
    }

    if (!srsMap[word.id]) {
      onRecordWordReview(word, 'good', { awardTuVi: true });
    } else {
      onAwardCorrect();
    }

    const allDoneNow =
      lessonWords.length > 0 && lessonWords.every((w) => Boolean(nextConfirmed[w.id]));
    if (allDoneNow && !progress?.vocabDone) {
      onMarkSectionDone(
        lesson.id,
        lesson.hskLevel,
        { vocabDone: true },
        'Hoàn thành từ mới',
      );
    }

    const nextIdx = findNextVocabIndex(lessonWords, nextConfirmed, safeVocabIdx);
    const nextWord = lessonWords[nextIdx];
    if (!allDoneNow && nextWord && nextWord.id !== word.id) {
      setVocabIdx(nextIdx);
      setVocabStepNotice(`Đã xác nhận "${word.hanzi}" ✓ · Đang hiển thị từ mới tiếp theo.`);
    } else {
      setVocabStepNotice(`Đã hoàn tất xác nhận "${word.hanzi}" ✓ (${lessonWords.length}/${lessonWords.length} từ).`);
    }
  };

  // Current translate question
  const currentTransWord = lessonWords[transIdx] || lessonWords[0];
  const transOptions = useMemo(() => {
    if (!currentTransWord) return [];
    return generateVocabChoices(currentTransWord, lessonWords, levelWords, 4);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTransWord?.id, transIdx]);

  // Prior learned words across earlier lessons in same level & lower HSK levels
  const priorWords = useMemo(
    () => getCumulativePriorWords(lesson, allLessons, allWords),
    [lesson, allLessons, allWords],
  );

  // Built-in lesson sentences & AI generated sentences normalized
  const sentenceWords = useMemo(
    () => lessonWords.filter((w) => getSentenceTokensForWord(w).length >= 2),
    [lessonWords],
  );

  const activeSentenceItems = useMemo<ActiveSentenceItem[]>(() => {
    if (sentenceSource === 'ai' && aiSentences.length > 0) {
      return aiSentences.map((item) => ({
        id: item.id,
        meaning: item.sentenceMeaning,
        pinyin: item.sentencePinyin,
        hanzi: item.sentenceHanzi,
        targetTokens: item.tokens,
        usedWords: item.usedWords,
        isAi: true,
      }));
    }
    return sentenceWords.map((w) => ({
      id: w.id,
      meaning: w.exampleMeaning,
      pinyin: w.examplePinyin,
      hanzi: w.exampleHanzi,
      targetTokens: getSentenceTokensForWord(w),
      sourceWord: w,
      isAi: false,
    }));
  }, [sentenceSource, aiSentences, sentenceWords]);

  const currentSentItem = activeSentenceItems[sentIdx] || activeSentenceItems[0];
  const targetTokens = useMemo(
    () => (currentSentItem ? currentSentItem.targetTokens : []),
    [currentSentItem],
  );
  const shuffledTokens = useMemo(
    () => shuffleTokensNonIdentical(targetTokens),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [currentSentItem?.id, sentIdx, targetTokens],
  );

  const currentWriteWord = lessonWords[writeIdx] || lessonWords[0];

  const handleChooseTranslate = (wordId: string, isCorrect: boolean) => {
    if (transSelectedId !== null) return;
    setTransSelectedId(wordId);

    if (currentTransWord) {
      onRecordWordReview(currentTransWord, isCorrect ? 'good' : 'again', {
        awardTuVi: true,
      });
      if (isCorrect) {
        setTransCorrectCount((c) => c + 1);
      } else {
        setTransIsWrongShake(true);
        window.setTimeout(() => setTransIsWrongShake(false), 420);
      }
      playAudio(currentTransWord.hanzi, `trans-${currentTransWord.id}`);
    } else if (isCorrect) {
      onAwardCorrect();
    } else {
      onRecordWrong();
    }

    onCompleteQuizStep?.();

    if (transIdx === lessonWords.length - 1) {
      onMarkSectionDone(
        lesson.id,
        lesson.hskLevel,
        { translateDone: true },
        'Xong Dịch Việt → Trung',
      );
    }
  };

  const handleNextTranslate = () => {
    setTransSelectedId(null);
    setTransIsWrongShake(false);
    if (transIdx < lessonWords.length - 1) {
      setTransIdx((i) => i + 1);
    } else {
      setTransIdx(0);
      setTransCorrectCount(0);
    }
  };

  const handleSwitchSentenceSource = (nextSource: 'lesson' | 'ai') => {
    setSentenceSource(nextSource);
    setSentIdx(0);
    setPickedTokenIndices([]);
    setDraggedFromPoolIdx(null);
    setSentFeedback('idle');
    setSentWrongShake(false);
  };

  const handleGenerateAiSentences = async () => {
    if (lessonWords.length === 0 || aiLoading) return;
    setAiLoading(true);
    setAiError('');
    try {
      const items = await generateAiSentenceExercises({
        currentWords: lessonWords,
        priorWords,
        hskLevel: lesson.hskLevel,
        lessonTitle: lesson.title,
        count: 5,
      });
      if (items.length === 0) {
        setAiError('Gemini AI chưa trả về câu ghép hợp lệ. Vui lòng thử lại.');
        return;
      }
      setAiSentences(items);
      setSentenceSource('ai');
      setSentIdx(0);
      setPickedTokenIndices([]);
      setDraggedFromPoolIdx(null);
      setSentFeedback('idle');
      setSentWrongShake(false);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Không thể tạo câu ghép từ Gemini AI.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleToggleSentenceToken = (poolIdx: number) => {
    if (sentFeedback === 'correct') return;
    setSentFeedback('idle');
    setSentWrongShake(false);
    setPickedTokenIndices((prev) =>
      prev.includes(poolIdx) ? prev.filter((i) => i !== poolIdx) : [...prev, poolIdx],
    );
  };

  const handleCheckSentence = () => {
    if (!currentSentItem || sentFeedback === 'correct') return;
    const selected = pickedTokenIndices.map((idx) => shuffledTokens[idx]);
    const ok = checkSentenceOrder(selected, targetTokens);
    setSentFeedback(ok ? 'correct' : 'wrong');

    if (currentSentItem.sourceWord) {
      onRecordWordReview(currentSentItem.sourceWord, ok ? 'good' : 'again', {
        awardTuVi: true,
      });
    } else {
      if (currentSentItem.usedWords && currentSentItem.usedWords.length > 0) {
        const usedSet = new Set(currentSentItem.usedWords);
        const matched = lessonWords.find((w) => usedSet.has(w.hanzi));
        if (matched) {
          onRecordWordReview(matched, ok ? 'good' : 'again');
        }
      }
      if (ok) {
        onAwardCorrect();
      } else {
        onRecordWrong();
      }
    }

    if (ok) {
      playAudio(currentSentItem.hanzi, `sent-${currentSentItem.id}`);
      onCompleteSentenceStep?.();
      if (sentIdx === activeSentenceItems.length - 1) {
        onMarkSectionDone(
          lesson.id,
          lesson.hskLevel,
          { sentenceDone: true },
          'Xong ghép câu',
        );
      }
    } else {
      setSentWrongShake(true);
      window.setTimeout(() => setSentWrongShake(false), 420);
    }
  };

  const handleNextSentence = () => {
    setPickedTokenIndices([]);
    setDraggedFromPoolIdx(null);
    setSentFeedback('idle');
    setSentWrongShake(false);
    if (sentIdx < activeSentenceItems.length - 1) {
      setSentIdx((i) => i + 1);
    } else {
      setSentIdx(0);
    }
  };

  const tabs: Array<{ id: LessonTab; label: string; icon: React.ReactNode; done?: boolean }> = [
    { id: 'vocab', label: 'Từ mới', icon: <Volume2 className="w-4 h-4" />, done: progress?.vocabDone },
    { id: 'reading', label: 'Bài đọc & Ngữ pháp', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'translate', label: 'Dịch Việt → Trung', icon: <Languages className="w-4 h-4" />, done: progress?.translateDone },
    { id: 'sentence', label: 'Ghép câu', icon: <Puzzle className="w-4 h-4" />, done: progress?.sentenceDone },
    { id: 'writing', label: 'Tập viết', icon: <PenTool className="w-4 h-4" />, done: progress?.writingDone },
    { id: 'minitest', label: 'Mini Test', icon: <FileCheck2 className="w-4 h-4" />, done: progress?.miniTestPassed },
  ];

  return (
    <div className="space-y-4">
      {/* Lesson Header */}
      <ScrollCard className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (miniExamLocked) {
                  setLocalMiniExitTick((t) => t + 1);
                  return;
                }
                onBack();
              }}
              aria-label="Quay lại danh sách bài học"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[#EADFCC] bg-[#FFFDF9] text-[#2B2118] hover:bg-[#FFF3E0] shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="w-9 h-9 rounded-xl bg-[#C8282E] text-white flex items-center justify-center font-bold text-xs shrink-0">
              B{lesson.order}
            </div>
            <div className="min-w-0">
              <p className="text-xs text-[#6E5F51]">
                Bài học · {getNeutralHskLevelLabel(lesson.hskLevel)} · {lessonWords.length} từ mới
              </p>
              <h2 className="font-serif-vn text-lg sm:text-xl font-bold text-[#2B2118] truncate">
                {lesson.title}
              </h2>
            </div>
          </div>

          {/* Slow Speech Toggle */}
          <button
            type="button"
            onClick={() => setSlowMode((s) => !s)}
            aria-pressed={slowMode}
            className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer ${
              slowMode
                ? 'bg-[#C8282E] border-[#C8282E] text-white'
                : 'bg-[#FFFDF9] border-[#EADFCC] text-[#2B2118] hover:bg-[#FFF3E0]'
            }`}
          >
            <Gauge className="w-4 h-4 shrink-0" />
            <span className="whitespace-nowrap">
              {slowMode ? 'Đọc chậm: Bật (0.6x)' : 'Đọc chậm: Tắt'}
            </span>
          </button>
        </div>
      </ScrollCard>

      {/* Exercise Mode Tabs */}
      <div
        className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1"
        role="tablist"
        aria-label="Các phần luyện tập trong bài học"
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                if (miniExamLocked && tab.id !== 'minitest') {
                  setLocalMiniExitTick((t) => t + 1);
                  return;
                }
                if (tab.id === 'minitest') {
                  if (miniCooldownRemainingMs === 0) {
                    setMiniSessionActive(true);
                  }
                } else {
                  setMiniSessionActive(false);
                }
                setActiveTab(tab.id);
              }}
              className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#C8282E] text-white border-[#C8282E]'
                  : 'bg-white text-[#2B2118] border-[#EADFCC] hover:border-[#F6C453] hover:bg-[#FFF3E0]'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {tab.done && (
                <CheckCircle2
                  className={`w-3.5 h-3.5 ${active ? 'text-[#F6C453]' : 'text-[#1E5B3A]'}`}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: TỪ MỚI & NGHE (Mỗi lần 1 từ · Nghe rồi điền xác nhận sẽ qua từ tiếp theo) */}
      {activeTab === 'vocab' && (
        <div className="space-y-3.5 max-w-2xl mx-auto">
          {/* Compact Archive Progress Header */}
          <div className="p-3.5 rounded-2xl bg-white border border-[#EADFCC] shadow-xs space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-[#C8282E]">
                  Nghe từng từ mới · Từ {lessonWords.length > 0 ? safeVocabIdx + 1 : 0}/{lessonWords.length}
                </p>
                <p className="text-[11px] text-[#6E5F51]">
                  Bấm Nghe, điền từ + nghĩa để xác nhận — tự động chuyển sang từ mới tiếp theo ({confirmedWordCount}/{lessonWords.length} đã xác nhận).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setVocabDrawerOpen((o) => !o)}
                  aria-expanded={vocabDrawerOpen}
                  className="min-h-[38px] px-3 rounded-xl border border-[#EADFCC] bg-[#FFFDF9] text-[#2B2118] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#FFF3E0] transition-colors cursor-pointer"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-[#1E5B3A]" />
                  <span>Kho từ ({confirmedWordCount}/{lessonWords.length})</span>
                  {vocabDrawerOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  disabled={!allWordsConfirmed && !progress?.vocabDone}
                  onClick={() => {
                    if (!allWordsConfirmed) return;
                    lessonWords.forEach((w) => {
                      if (!srsMap[w.id]) {
                        onRecordWordReview(w, 'good');
                      }
                    });
                    onMarkSectionDone(
                      lesson.id,
                      lesson.hskLevel,
                      { vocabDone: true },
                      'Hoàn thành từ mới',
                    );
                  }}
                  className="min-h-[38px] px-3.5 rounded-xl bg-[#1E5B3A] text-white text-xs font-semibold hover:bg-[#17462C] disabled:bg-[#EADFCC] disabled:text-[#6E5F51] disabled:opacity-100 disabled:cursor-not-allowed transition-colors"
                >
                  {progress?.vocabDone
                    ? 'Đã hoàn thành ✓'
                    : allWordsConfirmed
                      ? 'Đánh dấu đã học (+5 điểm)'
                      : `Còn ${unconfirmedRemainingCount} từ`}
                </button>
              </div>
            </div>

            <QiProgressBar
              percent={
                lessonWords.length > 0
                  ? Math.round((confirmedWordCount / lessonWords.length) * 100)
                  : 0
              }
              heightClass="h-1.5"
            />

            {vocabDrawerOpen && lessonWords.length > 0 && (
              <div
                data-testid="vocab-archive-drawer"
                className="pt-2 border-t border-[#EADFCC] grid grid-cols-2 sm:grid-cols-4 gap-1.5 max-h-48 overflow-y-auto pr-1"
              >
                {lessonWords.map((w, idx) => {
                  const done = Boolean(progress?.vocabDone || confirmedWords[w.id]);
                  const isCurrent = idx === safeVocabIdx;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => {
                        setVocabIdx(idx);
                        setVocabStepNotice('');
                      }}
                      className={`min-h-[38px] px-2.5 py-1.5 rounded-lg border text-left text-xs flex items-center justify-between gap-1.5 transition-colors cursor-pointer ${
                        isCurrent
                          ? 'bg-[#C8282E] text-white border-[#C8282E]'
                          : done
                            ? 'bg-[#E3F2DC] text-[#1E5B3A] border-[#C3DFBA] hover:bg-[#D4ECDF]'
                            : 'bg-[#FFFDF9] text-[#2B2118] border-[#EADFCC] hover:border-[#F6C453]'
                      }`}
                    >
                      <span className="truncate font-hanzi font-semibold">
                        {String(idx + 1).padStart(2, '0')}. {w.hanzi}
                      </span>
                      {done && (
                        <CheckCircle2
                          className={`w-3.5 h-3.5 shrink-0 ${isCurrent ? 'text-white' : 'text-[#1E5B3A]'}`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {vocabStepNotice && (
            <div
              role="status"
              className="px-3.5 py-2.5 rounded-xl bg-[#E3F2DC] border border-[#C3DFBA] text-xs font-semibold text-[#1E5B3A] flex items-center justify-between gap-2"
            >
              <span>{vocabStepNotice}</span>
              {allWordsConfirmed && (
                <button
                  type="button"
                  onClick={() => setActiveTab('reading')}
                  className="underline text-[#2B2118] shrink-0 cursor-pointer"
                >
                  Sang Bài đọc &amp; Ngữ pháp →
                </button>
              )}
            </div>
          )}

          {!currentVocabWord ? (
            <ScrollCard className="p-6 text-center">
              <p className="text-sm text-[#6E5F51]">Chương này chưa có từ mới nào.</p>
            </ScrollCard>
          ) : (() => {
            const word = currentVocabWord;
            const srs = srsMap[word.id];
            const isConfirmed = Boolean(progress?.vocabDone || confirmedWords[word.id]);
            const hasListened = Boolean(listenedWords[word.id]);
            const errMsg = vocabErrors[word.id] || '';
            const isLastUnconfirmed = !isConfirmed && unconfirmedRemainingCount === 1;

            return (
              <ScrollCard
                key={word.id}
                data-testid="single-vocab-card"
                className="p-5 sm:p-6 space-y-4 bg-[#FFFDF9]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-baseline gap-2.5 flex-wrap">
                      <span className="font-mono-num text-xs font-semibold text-[#6E5F51]">
                        Từ {String(safeVocabIdx + 1).padStart(2, '0')} / {String(lessonWords.length).padStart(2, '0')}
                      </span>
                      <span className="font-hanzi text-4xl font-bold text-[#2B2118] leading-tight">
                        {word.hanzi}
                      </span>
                      {allowLevelPinyin && (
                        <span className="font-mono-num text-base font-semibold text-[#C8282E]">
                          {word.pinyin}
                        </span>
                      )}
                    </div>
                    <p className="text-lg font-semibold text-[#2B2118] mt-1.5">
                      {word.meaning}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => playAudio(word.hanzi, word.id, word.id)}
                    aria-label={`Nghe phát âm từ ${word.hanzi}`}
                    className={`min-h-[44px] min-w-[44px] px-3.5 flex items-center justify-center gap-1.5 rounded-xl border transition-colors shrink-0 text-xs font-semibold cursor-pointer ${
                      speakingId === word.id
                        ? 'bg-[#C8282E] text-white border-[#C8282E]'
                        : hasListened
                          ? 'bg-[#E3F2DC] text-[#1E5B3A] border-[#C3DFBA]'
                          : 'bg-[#FFF3E0] text-[#2B2118] border-[#EADFCC] hover:bg-[#EADFCC]/60'
                    }`}
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>{hasListened ? 'Đã nghe' : 'Nghe'}</span>
                  </button>
                </div>

                {word.exampleHanzi && (
                  <div className="pt-3 border-t border-[#EADFCC] flex items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <p className="font-hanzi text-lg font-medium text-[#2B2118]">
                        {word.exampleHanzi}
                      </p>
                      {allowLevelPinyin && word.examplePinyin && (
                        <p className="font-mono-num text-xs text-[#6E5F51]">
                          {word.examplePinyin}
                        </p>
                      )}
                      <p className="text-xs sm:text-sm text-[#6E5F51]">
                        {word.exampleMeaning}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => playAudio(word.exampleHanzi, `ex-${word.id}`)}
                      aria-label={`Nghe câu ví dụ ${word.exampleHanzi}`}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#6E5F51] hover:bg-[#FFF3E0] shrink-0 cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {/* Listen + Fill Word & Meaning Confirmation */}
                <div
                  className={`p-3.5 rounded-xl border space-y-2.5 ${
                    isConfirmed
                      ? 'bg-[#E3F2DC]/75 border-[#C3DFBA]'
                      : 'bg-[#FFF3E0]/80 border-[#EADFCC]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#2B2118]">
                      Xác nhận đã nghe &amp; hiểu từ này
                    </span>
                    {isConfirmed ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-[#1E5B3A]">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Đã xác nhận ✓</span>
                      </span>
                    ) : (
                      <span className="text-[#6E5F51]">
                        {hasListened ? 'Bước 2: Điền từ + nghĩa rồi bấm xác nhận' : 'Bước 1: Bấm nút Nghe trước'}
                      </span>
                    )}
                  </div>

                  {!isConfirmed ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleConfirmVocabWord(word);
                      }}
                      className="space-y-2.5"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={wordInputs[word.id] || ''}
                          onChange={(e) =>
                            setWordInputs((prev) => ({ ...prev, [word.id]: e.target.value }))
                          }
                          aria-label={`Điền từ ${word.hanzi}`}
                          placeholder="Điền từ (Chữ Hán hoặc Pinyin)"
                          className="w-full min-h-[42px] px-3 rounded-lg border border-[#EADFCC] bg-white text-sm text-[#2B2118] focus:outline-none focus:ring-2 focus:ring-[#1E5B3A]/25"
                        />
                        <input
                          type="text"
                          value={meaningInputs[word.id] || ''}
                          onChange={(e) =>
                            setMeaningInputs((prev) => ({ ...prev, [word.id]: e.target.value }))
                          }
                          aria-label={`Điền nghĩa tiếng Việt cho ${word.hanzi}`}
                          placeholder="Điền nghĩa tiếng Việt"
                          className="w-full min-h-[42px] px-3 rounded-lg border border-[#EADFCC] bg-white text-sm text-[#2B2118] focus:outline-none focus:ring-2 focus:ring-[#1E5B3A]/25"
                        />
                      </div>

                      {errMsg && (
                        <p role="alert" className="text-xs font-semibold text-[#C8282E]">
                          {errMsg}
                        </p>
                      )}

                      <button
                        type="submit"
                        className="w-full min-h-[44px] px-4 rounded-xl bg-[#C8282E] text-white text-sm font-semibold hover:bg-[#A91E23] transition-colors cursor-pointer"
                      >
                        {isLastUnconfirmed
                          ? 'Xác nhận hoàn tất từ cuối'
                          : 'Xác nhận & hiện từ mới tiếp theo'}
                      </button>
                    </form>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                      <span className="text-xs text-[#1E5B3A]">
                        Từ này đã được lưu vào danh sách đã học.
                      </span>
                      {safeVocabIdx < lessonWords.length - 1 ? (
                        <button
                          type="button"
                          onClick={() => {
                            setVocabStepNotice('');
                            setVocabIdx((i) => Math.min(lessonWords.length - 1, i + 1));
                          }}
                          className="min-h-[38px] px-3.5 rounded-lg bg-[#2B2118] text-white text-xs font-semibold inline-flex items-center gap-1 hover:bg-[#3F3124] cursor-pointer"
                        >
                          <span>Từ tiếp theo</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      ) : allWordsConfirmed && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('reading')}
                          className="min-h-[38px] px-3.5 rounded-lg bg-[#1E5B3A] text-white text-xs font-semibold hover:bg-[#17462C] cursor-pointer"
                        >
                          Sang Bài đọc &amp; Ngữ pháp →
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EADFCC]">
                  <button
                    type="button"
                    disabled={safeVocabIdx === 0}
                    onClick={() => {
                      setVocabStepNotice('');
                      setVocabIdx((i) => Math.max(0, i - 1));
                    }}
                    className="min-h-[40px] px-3.5 rounded-xl border border-[#EADFCC] bg-[#FFFDF9] text-xs font-semibold text-[#2B2118] inline-flex items-center gap-1 hover:bg-[#FFF3E0] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Từ trước</span>
                  </button>

                  {srs && (
                    <p className="text-[11px] text-[#6E5F51] text-center">
                      {srs.mastered ? 'Đã thuộc' : `Ôn lại sau ${srs.interval} ngày`} · Đúng {srs.correctCount} / Sai {srs.wrongCount}
                    </p>
                  )}

                  <button
                    type="button"
                    disabled={safeVocabIdx >= lessonWords.length - 1}
                    onClick={() => {
                      setVocabStepNotice('');
                      setVocabIdx((i) => Math.min(lessonWords.length - 1, i + 1));
                    }}
                    className="min-h-[40px] px-3.5 rounded-xl border border-[#EADFCC] bg-[#FFFDF9] text-xs font-semibold text-[#2B2118] inline-flex items-center gap-1 hover:bg-[#FFF3E0] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <span>Từ tiếp</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </ScrollCard>
            );
          })()}
        </div>
      )}

      {/* TAB 2: BÀI ĐỌC & NGỮ PHÁP (Chia ngăn gọn gàng, đỡ trượt lên xuống) */}
      {activeTab === 'reading' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-white border border-[#EADFCC] shadow-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'all' as const, label: 'Xem song song' },
                { id: 'text' as const, label: 'Ngăn Bài đọc' },
                { id: 'grammar' as const, label: `Ngăn Ngữ pháp (${lesson.grammars.length})` },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setReadingDrawerTab(item.id)}
                  className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    readingDrawerTab === item.id
                      ? 'bg-[#1E5B3A] text-white border-[#1E5B3A]'
                      : 'bg-[#FFFDF9] text-[#2B2118] border-[#EADFCC] hover:bg-[#FFF3E0]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {readingDrawerTab !== 'text' && lesson.grammars.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setExpandedGrammarIdx((cur) => (cur === 'all' ? 0 : 'all'))
                }
                className="min-h-[36px] px-3 rounded-xl border border-[#EADFCC] bg-[#FFFDF9] text-[#2B2118] text-xs font-semibold hover:bg-[#FFF3E0] cursor-pointer"
              >
                {expandedGrammarIdx === 'all' ? 'Thu gọn ngữ pháp' : 'Mở tất cả ngữ pháp'}
              </button>
            )}
          </div>

          <div
            className={`grid grid-cols-1 gap-4 ${
              readingDrawerTab === 'all' ? 'lg:grid-cols-2' : 'max-w-3xl mx-auto'
            }`}
          >
            {readingDrawerTab !== 'grammar' && (
              <ScrollCard className="p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-[#E3F2DC] text-[#1E5B3A] flex items-center justify-center shrink-0">
                      <BookOpen className="w-4 h-4" />
                    </div>
                    <h3 className="font-serif-vn text-base font-bold text-[#2B2118]">
                      {lesson.readingTitle || 'Bài đọc'}
                    </h3>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {allowLevelPinyin && (
                      <button
                        type="button"
                        onClick={() => setShowPinyin((v) => !v)}
                        className="min-h-[40px] px-3 rounded-lg border border-[#EADFCC] bg-[#FFFDF9] text-xs font-medium text-[#2B2118] hover:bg-[#FFF3E0]"
                      >
                        {showPinyin ? 'Ẩn Pinyin' : 'Hiện Pinyin'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowMeaning((v) => !v)}
                      className="min-h-[40px] px-3 rounded-lg border border-[#EADFCC] bg-[#FFFDF9] text-xs font-medium text-[#2B2118] hover:bg-[#FFF3E0]"
                    >
                      {showMeaning ? 'Ẩn nghĩa' : 'Hiện nghĩa'}
                    </button>
                    <button
                      type="button"
                      aria-label="Nghe toàn bộ bài đọc"
                      onClick={() => playAudio(lesson.readingHanzi, 'reading')}
                      className="min-h-[40px] px-3 rounded-lg bg-[#C8282E] text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-[#A91E23]"
                    >
                      <Volume2 className="w-4 h-4" />
                      <span>Nghe</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-3 leading-relaxed max-h-[420px] overflow-y-auto pr-1">
                  {(() => {
                    const readingLines = buildInterleavedReadingLines(
                      lesson.readingHanzi,
                      lesson.readingPinyin,
                    );
                    if (readingLines.length === 0) {
                      return (
                        <div
                          data-testid="reading-interleaved-card"
                          className="p-4 rounded-xl bg-[#FFFDF9] border border-[#EADFCC] font-hanzi text-xl text-[#2B2118]"
                        >
                          Chưa có bài đọc.
                        </div>
                      );
                    }
                    return (
                      <div
                        data-testid="reading-interleaved-card"
                        className="p-4 rounded-xl bg-[#FFFDF9] border border-[#EADFCC] divide-y divide-[#EADFCC]"
                      >
                        {readingLines.map((line, idx) => (
                          <div key={idx} className="py-2.5 first:pt-0 last:pb-0 space-y-0.5">
                            {line.hanzi && (
                              <p className="font-hanzi text-lg sm:text-xl font-medium text-[#2B2118] leading-snug">
                                {line.hanzi}
                              </p>
                            )}
                            {allowLevelPinyin && showPinyin && line.pinyin && (
                              <p className="font-mono-num text-xs text-[#C8282E] leading-snug">
                                {line.pinyin}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    );
                  })()}
                  {showMeaning && lesson.readingMeaning && (
                    <div className="p-3.5 rounded-xl bg-[#FFF3E0]/75 border border-[#EADFCC] text-sm text-[#2B2118] whitespace-pre-line">
                      {lesson.readingMeaning}
                    </div>
                  )}
                </div>
              </ScrollCard>
            )}

            {readingDrawerTab !== 'text' && (
              <ScrollCard className="p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-[#FFF3E0] text-[#B45309] flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <h3 className="font-serif-vn text-base font-bold text-[#2B2118]">
                    Điểm ngữ pháp ({lesson.grammars.length})
                  </h3>
                </div>
                {lesson.grammars.length === 0 ? (
                  <p className="text-sm text-[#6E5F51]">Chưa có ghi chú ngữ pháp cho bài này.</p>
                ) : (
                  <div className="space-y-2 max-h-[440px] overflow-y-auto pr-1">
                    {lesson.grammars.map((g, i) => {
                      const isOpen = expandedGrammarIdx === 'all' || expandedGrammarIdx === i;
                      return (
                        <div
                          key={g.id || i}
                          className="rounded-xl border border-[#EADFCC] bg-[#FFFDF9] overflow-hidden"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedGrammarIdx((cur) => (cur === i ? null : i))
                            }
                            aria-expanded={isOpen}
                            className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-[#FFF3E0] transition-colors cursor-pointer"
                          >
                            <span className="font-serif-vn text-sm font-bold text-[#2B2118]">
                              {String(i + 1).padStart(2, '0')}. {g.title}
                            </span>
                            {isOpen ? (
                              <ChevronUp className="w-4 h-4 text-[#6E5F51] shrink-0" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-[#6E5F51] shrink-0" />
                            )}
                          </button>

                          {isOpen && (
                            <div className="px-3.5 pb-3.5 pt-1 space-y-2 border-t border-[#EADFCC]">
                              {g.structure && (
                                <p className="font-mono-num text-xs font-semibold text-[#C8282E]">
                                  Cấu trúc: {g.structure}
                                </p>
                              )}
                              <p className="text-sm text-[#6E5F51] leading-relaxed">{g.explanation}</p>
                              {g.exampleHanzi && (
                                <div className="p-3 rounded-xl bg-[#FFF3E0]/75 border border-[#EADFCC] flex items-center justify-between gap-2">
                                  <div className="space-y-0.5">
                                    <p className="font-hanzi text-lg font-semibold text-[#2B2118]">
                                      {g.exampleHanzi}
                                    </p>
                                    {allowLevelPinyin && g.examplePinyin && (
                                      <p className="font-mono-num text-xs text-[#6E5F51]">{g.examplePinyin}</p>
                                    )}
                                    <p className="text-xs sm:text-sm text-[#6E5F51]">{g.exampleMeaning}</p>
                                  </div>
                                  <button
                                    type="button"
                                    aria-label={`Nghe ví dụ ngữ pháp ${g.exampleHanzi}`}
                                    onClick={() => playAudio(g.exampleHanzi, `gram-${i}`)}
                                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#6E5F51] hover:bg-[#EADFCC]/50"
                                  >
                                    <Volume2 className="w-4 h-4" />
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </ScrollCard>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: DỊCH VIỆT -> TRUNG */}
      {activeTab === 'translate' && currentTransWord && (
        <ScrollCard
          className={`p-5 space-y-5 max-w-2xl mx-auto ${
            transIsWrongShake ? 'xianxia-shake-wrong ring-2 ring-[#C8282E]/50' : ''
          }`}
        >
          <div className="flex items-center justify-between text-xs text-[#6E5F51]">
            <span>Dịch Việt → Trung · +1 điểm mỗi câu đúng</span>
            <span className="font-mono-num font-semibold text-[#2B2118]">
              {transIdx + 1} / {lessonWords.length} · Đúng {transCorrectCount}
            </span>
          </div>

          <div className="py-2">
            <p className="text-xs text-[#6E5F51] mb-1">Nghĩa tiếng Việt</p>
            <h3 className="font-serif-vn text-2xl font-bold text-[#2B2118]">
              {currentTransWord.meaning}
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {transOptions.map((opt) => {
              const isChosen = transSelectedId === opt.wordId;
              const revealed = transSelectedId !== null;
              let cardClass =
                'bg-[#FFFDF9] border-[#EADFCC] hover:border-[#C8282E] text-[#2B2118]';
              if (revealed) {
                if (opt.isCorrect) {
                  cardClass =
                    'bg-[#E3F2DC] border-[#1E5B3A] text-[#1E5B3A] shadow-[0_0_0_2px_rgba(30,91,58,0.18)]';
                } else if (isChosen) {
                  cardClass =
                    'bg-[#FCE8EC] border-[#C8282E] text-[#7A191D] shadow-[0_0_0_2px_rgba(200,40,46,0.18)]';
                } else {
                  cardClass = 'bg-[#FFF3E0]/50 border-[#EADFCC] opacity-60 text-[#6E5F51]';
                }
              }

              return (
                <button
                  key={opt.wordId}
                  type="button"
                  disabled={revealed}
                  onClick={() => handleChooseTranslate(opt.wordId, opt.isCorrect)}
                  className={`min-h-[68px] p-4 rounded-xl border text-left transition-colors flex items-center justify-between gap-2 ${cardClass}`}
                >
                  <div>
                    <span className="font-hanzi text-2xl font-bold block">{opt.hanzi}</span>
                    {revealed && (
                      <span className="font-mono-num text-xs text-[#6E5F51]">
                        {allowLevelPinyin ? `${opt.pinyin} — ${opt.meaning}` : opt.meaning}
                      </span>
                    )}
                  </div>
                  {revealed && opt.isCorrect && (
                    <CheckCircle2 className="w-5 h-5 text-[#1E5B3A] shrink-0" />
                  )}
                  {revealed && isChosen && !opt.isCorrect && (
                    <XCircle className="w-5 h-5 text-[#C8282E] shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {transSelectedId !== null && (
            <div className="space-y-3 pt-3 border-t border-[#EADFCC]">
              {transOptions.find((o) => o.wordId === transSelectedId)?.isCorrect ? (
                <p className="text-xs font-semibold text-[#1E5B3A]">
                  Chính xác! +1 điểm · Đáp án đúng:{' '}
                  <span className="font-hanzi text-base">{currentTransWord.hanzi}</span>
                  {allowLevelPinyin && ` (${currentTransWord.pinyin})`}
                </p>
              ) : (
                <p className="text-xs font-semibold text-[#C8282E]">
                  Chưa đúng (không bị trừ điểm) · Đáp án đúng:{' '}
                  <span className="font-hanzi text-base text-[#2B2118]">{currentTransWord.hanzi}</span>
                  {allowLevelPinyin && (
                    <span className="font-mono-num text-[#6E5F51]"> ({currentTransWord.pinyin})</span>
                  )}
                </p>
              )}

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => playAudio(currentTransWord.hanzi, `trans-play-${currentTransWord.id}`)}
                  className="min-h-[44px] px-4 rounded-xl border border-[#EADFCC] bg-[#FFFDF9] text-xs font-semibold text-[#2B2118] flex items-center gap-1.5 hover:bg-[#FFF3E0]"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>Nghe lại</span>
                </button>
                <button
                  type="button"
                  onClick={handleNextTranslate}
                  className="min-h-[44px] px-5 rounded-xl bg-[#C8282E] text-white text-sm font-semibold hover:bg-[#A91E23]"
                >
                  {transIdx < lessonWords.length - 1 ? 'Từ tiếp theo' : 'Làm lại lượt mới'}
                </button>
              </div>
            </div>
          )}
        </ScrollCard>
      )}

      {/* TAB 4: GHÉP TỪ THÀNH CÂU */}
      {activeTab === 'sentence' && (
        <ScrollCard
          className={`p-5 space-y-5 max-w-2xl mx-auto ${
            sentWrongShake ? 'xianxia-shake-wrong ring-2 ring-[#C8282E]/50' : ''
          }`}
        >
          {/* Gemini AI Integration Bar */}
          <div className="pb-4 border-b border-[#EADFCC] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-[#2B2118]">
                  Luyện ghép câu tổng hợp với AI
                </p>
                <p className="text-xs text-[#6E5F51]">
                  Kết hợp {lessonWords.length} từ chương này
                  {priorWords.length > 0
                    ? ` + ${priorWords.length} từ đã học từ chương/cấp trước`
                    : ' cùng mẫu câu cơ bản'}
                </p>
              </div>

              <button
                type="button"
                disabled={aiLoading || lessonWords.length === 0}
                onClick={handleGenerateAiSentences}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#2B2118] text-white text-xs font-semibold flex items-center gap-2 hover:bg-[#3F3124] disabled:opacity-50 transition-colors"
              >
                {aiLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Đang tạo câu bằng AI...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-[#F6C453]" />
                    <span>
                      {aiSentences.length > 0 ? 'Tạo bộ câu mới (AI)' : 'Tạo câu ghép bằng Gemini AI'}
                    </span>
                  </>
                )}
              </button>
            </div>

            {aiSentences.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSwitchSentenceSource('lesson')}
                  className={`min-h-[40px] px-3 rounded-lg border text-xs font-semibold transition-colors ${
                    sentenceSource === 'lesson'
                      ? 'bg-[#C8282E] text-white border-[#C8282E]'
                      : 'bg-[#FFFDF9] text-[#2B2118] border-[#EADFCC] hover:bg-[#FFF3E0]'
                  }`}
                >
                  Câu theo bài ({sentenceWords.length})
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchSentenceSource('ai')}
                  className={`min-h-[40px] px-3 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                    sentenceSource === 'ai'
                      ? 'bg-[#C8282E] text-white border-[#C8282E]'
                      : 'bg-[#FFFDF9] text-[#2B2118] border-[#EADFCC] hover:bg-[#FFF3E0]'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Câu ghép Gemini AI ({aiSentences.length})</span>
                </button>
              </div>
            )}

            {aiError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-[#FCE8EC] border border-[#C8282E]/35 text-xs text-[#7A191D] flex flex-wrap items-center justify-between gap-2"
              >
                <span>{aiError}</span>
                {sentenceWords.length > 0 && sentenceSource !== 'lesson' && (
                  <button
                    type="button"
                    onClick={() => handleSwitchSentenceSource('lesson')}
                    className="font-semibold underline text-[#7A191D]"
                  >
                    Quay lại câu theo bài
                  </button>
                )}
              </div>
            )}
          </div>

          {!currentSentItem ? (
            <p className="text-sm text-[#6E5F51]">
              Chưa có câu ví dụ nhiều từ trong chương này. Hãy bấm &ldquo;Tạo câu ghép bằng Gemini AI&rdquo; ở trên để tạo bài tập ghép câu ngay.
            </p>
          ) : (
            <>
              <div className="flex items-center justify-between text-xs text-[#6E5F51]">
                <span>
                  {currentSentItem.isAi
                    ? 'Câu ghép tạo tự động · Chạm hoặc kéo thẻ từ'
                    : 'Chạm hoặc kéo thẻ từ vào đúng thứ tự (+1 điểm)'}
                </span>
                <span className="font-mono-num font-semibold text-[#2B2118]">
                  {sentIdx + 1} / {activeSentenceItems.length}
                </span>
              </div>

              <div className="space-y-1">
                <p className="text-xs text-[#6E5F51]">Câu tiếng Việt</p>
                <h3 className="font-serif-vn text-xl font-bold text-[#2B2118]">
                  {currentSentItem.meaning}
                </h3>
                {allowLevelPinyin && currentSentItem.pinyin && (
                  <p className="font-mono-num text-xs text-[#6E5F51]">
                    Gợi ý Pinyin: {currentSentItem.pinyin}
                  </p>
                )}
                {currentSentItem.isAi &&
                  currentSentItem.usedWords &&
                  currentSentItem.usedWords.length > 0 && (
                    <p className="text-xs text-[#6E5F51] pt-0.5">
                      Từ vận dụng:{' '}
                      <span className="font-hanzi font-semibold text-[#2B2118]">
                        {currentSentItem.usedWords.join(' · ')}
                      </span>
                    </p>
                  )}
              </div>

              {/* Drop / Answer Zone */}
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (draggedFromPoolIdx !== null && !pickedTokenIndices.includes(draggedFromPoolIdx)) {
                    handleToggleSentenceToken(draggedFromPoolIdx);
                    setDraggedFromPoolIdx(null);
                  }
                }}
                className={`min-h-[76px] p-3.5 rounded-2xl border-2 border-dashed flex flex-wrap gap-2 items-center transition-colors ${
                  sentFeedback === 'correct'
                    ? 'border-[#1E5B3A] bg-[#E3F2DC]/80'
                    : sentFeedback === 'wrong'
                      ? 'border-[#C8282E] bg-[#FCE8EC]/80'
                      : 'border-[#EADFCC] bg-[#FFFDF9]'
                }`}
              >
                {pickedTokenIndices.length === 0 ? (
                  <span className="text-xs text-[#6E5F51]">
                    Chạm hoặc kéo các mảnh từ bên dưới vào đây...
                  </span>
                ) : (
                  pickedTokenIndices.map((poolIdx) => (
                    <button
                      key={`ans-${poolIdx}`}
                      type="button"
                      onClick={() => handleToggleSentenceToken(poolIdx)}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#2B2118] text-white font-hanzi text-xl font-semibold hover:bg-[#3F3124]"
                    >
                      {shuffledTokens[poolIdx]}
                    </button>
                  ))
                )}
              </div>

              {/* Token Pool */}
              <div className="flex flex-wrap gap-2">
                {shuffledTokens.map((tok, poolIdx) => {
                  const used = pickedTokenIndices.includes(poolIdx);
                  return (
                    <button
                      key={`pool-${poolIdx}`}
                      type="button"
                      draggable={!used}
                      onDragStart={() => setDraggedFromPoolIdx(poolIdx)}
                      disabled={used}
                      onClick={() => handleToggleSentenceToken(poolIdx)}
                      className={`min-h-[44px] px-4 py-2 rounded-xl border font-hanzi text-xl font-semibold transition-colors ${
                        used
                          ? 'bg-[#FFF3E0]/50 text-[#9B8C7E] border-[#EADFCC]'
                          : 'bg-[#FFFDF9] text-[#2B2118] border-[#EADFCC] hover:border-[#C8282E] cursor-grab active:cursor-grabbing'
                      }`}
                    >
                      {tok}
                    </button>
                  );
                })}
              </div>

              {sentFeedback === 'correct' && (
                <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#E3F2DC] border border-[#C3DFBA]">
                  <p className="text-sm font-semibold text-[#1E5B3A] flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-[#1E5B3A] shrink-0" />
                    <span>Chính xác! +1 điểm ·</span>
                    <span className="font-hanzi text-lg">{currentSentItem.hanzi}</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => playAudio(currentSentItem.hanzi, `sent-replay-${currentSentItem.id}`)}
                    className="min-h-[40px] px-3 rounded-lg border border-[#C3DFBA] bg-white text-xs font-semibold text-[#2B2118] flex items-center gap-1.5 hover:bg-[#FFF3E0]"
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>Nghe câu</span>
                  </button>
                </div>
              )}

              {sentFeedback === 'wrong' && (
                <div className="p-3 rounded-xl bg-[#FCE8EC] border border-[#C8282E]/35 space-y-1">
                  <p className="text-sm font-semibold text-[#7A191D] flex items-center gap-1.5">
                    <XCircle className="w-4 h-4 shrink-0" /> Chưa đúng thứ tự (không bị trừ điểm).
                  </p>
                  <p className="text-xs text-[#7A191D]">
                    Đáp án đúng:{' '}
                    <span className="font-hanzi text-base font-bold text-[#2B2118]">
                      {currentSentItem.hanzi}
                    </span>
                  </p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#EADFCC]">
                <button
                  type="button"
                  onClick={() => {
                    setPickedTokenIndices([]);
                    setDraggedFromPoolIdx(null);
                    setSentFeedback('idle');
                    setSentWrongShake(false);
                  }}
                  className="min-h-[44px] px-4 rounded-xl border border-[#EADFCC] bg-[#FFFDF9] text-xs font-semibold text-[#2B2118] flex items-center gap-1.5 hover:bg-[#FFF3E0]"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Xếp lại</span>
                </button>

                <div className="flex items-center gap-2">
                  {sentFeedback !== 'correct' && (
                    <button
                      type="button"
                      disabled={pickedTokenIndices.length === 0}
                      onClick={handleCheckSentence}
                      className="min-h-[44px] px-5 rounded-xl bg-[#C8282E] text-white text-sm font-semibold disabled:opacity-40 hover:bg-[#A91E23]"
                    >
                      Kiểm tra
                    </button>
                  )}
                  {sentFeedback === 'correct' && (
                    <button
                      type="button"
                      onClick={handleNextSentence}
                      className="min-h-[44px] px-5 rounded-xl bg-[#2B2118] text-white text-sm font-semibold hover:bg-[#3F3124]"
                    >
                      {sentIdx < activeSentenceItems.length - 1 ? 'Câu tiếp' : 'Làm lại'}
                    </button>
                  )}
                </div>
              </div>
            </>
          )}
        </ScrollCard>
      )}

      {/* TAB 5: LUYỆN VIẾT CHỮ HÁN */}
      {activeTab === 'writing' && currentWriteWord && (
        <div className="space-y-4 max-w-2xl mx-auto">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {lessonWords.map((w, idx) => (
              <button
                key={w.id}
                type="button"
                onClick={() => setWriteIdx(idx)}
                className={`min-h-[44px] px-3.5 py-2 rounded-xl border font-hanzi text-lg font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  writeIdx === idx
                    ? 'bg-[#C8282E] text-white border-[#C8282E]'
                    : 'bg-white text-[#2B2118] border-[#EADFCC] hover:border-[#F6C453] hover:bg-[#FFF3E0]'
                }`}
              >
                {w.hanzi}
              </button>
            ))}
          </div>

          <HanziWriterPad
            hanzi={currentWriteWord.hanzi}
            pinyin={currentWriteWord.pinyin}
            meaning={currentWriteWord.meaning}
            showPinyin={allowLevelPinyin}
            onCompleteChar={onAwardCorrect}
            onCompleteWord={() => {
              onMarkSectionDone(
                lesson.id,
                lesson.hskLevel,
                { writingDone: true },
                'Hoàn thành tập viết',
              );
            }}
          />
        </div>
      )}

      {/* TAB 6: MINI TEST */}
      {activeTab === 'minitest' && (
        !miniSessionActive && miniCooldownRemainingMs > 0 ? (
          <ScrollCard className="p-6 text-center space-y-3 max-w-xl mx-auto" data-testid="mini-cooldown-lock">
            <div className="w-12 h-12 rounded-2xl bg-[#FCE8EC] border border-[#C8282E]/35 text-[#C8282E] flex items-center justify-center mx-auto">
              <Clock className="w-6 h-6" />
            </div>
            <h3 className="font-serif-vn text-lg font-bold text-[#2B2118]">
              Cần chờ hết thời gian nghỉ trước khi thi Mini Test lại
            </h3>
            <p className="text-sm text-[#6E5F51]">
              Mỗi tài khoản chỉ có thể làm Mini Test cách nhau 30 phút. Vui lòng quay lại sau{' '}
              <span className="font-mono-num font-bold text-[#C8282E]">
                {formatCooldownRemaining(miniCooldownRemainingMs)}
              </span>
              .
            </p>
            <button
              type="button"
              onClick={() => setActiveTab('vocab')}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#C8282E] text-white text-sm font-semibold hover:bg-[#A91E23]"
            >
              Quay lại Từ mới
            </button>
          </ScrollCard>
        ) : (
          <TestRunner
            title={`Kiểm tra · Mini Test · ${lesson.title}`}
            testType="mini"
            hskLevel={lesson.hskLevel}
            lessonId={lesson.id}
            targetWords={lessonWords}
            distractorPool={levelWords}
            userId={userId}
            showPinyin={allowLevelPinyin}
            cooldownRemainingMs={miniCooldownRemainingMs}
            externalExitRequestTick={externalExitRequestTick + localMiniExitTick}
            onExamLockChange={handleMiniExamLockChange}
            onComplete={onTestComplete}
            onExit={() => {
              setMiniSessionActive(false);
              setActiveTab('vocab');
            }}
          />
        )
      )}
    </div>
  );
};
