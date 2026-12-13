import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Ear,
  FileCheck2,
  Flame,
  Gamepad2,
  Keyboard,
  MessageCircle,
  MessageSquare,
  Mic,
  PenTool,
  Puzzle,
  RotateCcw,
  Sparkles,
  Timer,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import type { StoryVocabNote } from '../data/gradedStories';
import { HSK_STUDY_GUIDES, type HskStudyGuide } from '../data/practiceContent';
import type { Lesson, ManagedStory, TestResult, VocabWord } from '../types/hsk';
import {
  checkDictationAnswer,
  evaluateShortWriting,
  extractTonePattern,
  getEloRankLabel,
  pickGameWordPool,
  type GameHubStats,
  type GameId,
} from '../utils/gamesEngine';
import { speakChinese } from '../utils/speech';
import { buildInterleavedReadingLines } from '../utils/readingLines';
import { playChimeSuccess, playChimeWrong } from '../utils/xianxiaAudio';
import { GradedStoriesView } from './GradedStoriesView';
import { QiProgressBar, ScrollCard } from './XianxiaDecor';

const HERO_GOAT_SRC = '/src/assets/images/goat_mascot_hero_1796979829704.jpg';
const SKILL_HEADPHONES_SRC = '/src/assets/images/skill_icon_headphones_1796979830077.jpg';
const SKILL_MIC_SRC = '/src/assets/images/skill_icon_microphone_1796979830058.jpg';
const SKILL_NEWSPAPER_SRC = '/src/assets/images/skill_icon_newspaper_1796979830255.jpg';

export type PracticeSubView =
  | 'overview'
  | 'stories'
  | 'dictation'
  | 'speaking'
  | 'writing'
  | 'dialogue301';

interface PracticeHubViewProps {
  lessons: Lesson[];
  words: VocabWord[];
  stories?: ManagedStory[];
  selectedLevel: number;
  streakCount: number;
  dueCount: number;
  mistakeCount: number;
  masteredCount: number;
  testResults: TestResult[];
  gameStats: GameHubStats;
  audioEnabled: boolean;
  initialView?: PracticeSubView;
  onSelectLevel: (level: number) => void;
  onNavigateHome?: () => void;
  onOpenDictionary?: () => void;
  onOpenVocab: () => void;
  onOpenExam: () => void;
  onOpenReview: () => void;
  onOpenMistakes: () => void;
  onOpenSentence: () => void;
  onOpenReading: () => void;
  onLaunchGame: (gameId?: GameId) => void;
  onAwardPracticePoints: (points: number, label: string) => void;
  onSaveStoryVocab: (note: StoryVocabNote, hskLevel: number) => boolean;
}

/* ────────────────────────────────────────────────────────────────────────── *
 * Sub-drill 1: NGHE VIẾT CHÍNH TẢ (听写)
 * ────────────────────────────────────────────────────────────────────────── */
const DictationDrill: React.FC<{
  words: VocabWord[];
  selectedLevel: number;
  audioEnabled: boolean;
  onAwardPoints: (points: number, label: string) => void;
  onBack: () => void;
}> = ({ words, selectedLevel, audioEnabled, onAwardPoints, onBack }) => {
  const pool = useMemo(() => {
    const items = pickGameWordPool(words, selectedLevel, 5);
    return items.slice(0, 8);
  }, [words, selectedLevel]);

  const [idx, setIdx] = useState(0);
  const [input, setInput] = useState('');
  const [slowMode, setSlowMode] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [done, setDone] = useState(false);

  const currentWord = pool[idx];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentWord || feedback) return;
    const isOk = checkDictationAnswer(input, currentWord.hanzi, currentWord.pinyin);
    if (isOk) {
      playChimeSuccess(audioEnabled, correctCount + 1);
      setCorrectCount((prev) => prev + 1);
      setFeedback({
        ok: true,
        text: `Chính xác! ${currentWord.hanzi} (${currentWord.pinyin}) — ${currentWord.meaning}`,
      });
    } else {
      playChimeWrong(audioEnabled);
      setFeedback({
        ok: false,
        text: `Đáp án đúng: ${currentWord.hanzi} (${currentWord.pinyin}) — ${currentWord.meaning}`,
      });
    }
  };

  const handleNext = () => {
    if (idx + 1 >= pool.length) {
      setDone(true);
      const earned = Math.max(4, correctCount * 2);
      onAwardPoints(earned, `Hoàn thành Nghe chép chính tả (${correctCount}/${pool.length})`);
      return;
    }
    setIdx((prev) => prev + 1);
    setInput('');
    setFeedback(null);
  };

  const handleRestart = () => {
    setIdx(0);
    setInput('');
    setFeedback(null);
    setCorrectCount(0);
    setDone(false);
  };

  if (done) {
    return (
      <ScrollCard className="p-6 max-w-2xl mx-auto text-center space-y-4" data-testid="dictation-done">
        <div className="w-12 h-12 rounded-2xl bg-[#E3F2DC] text-[#1E5B3A] flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-6 h-6" />
        </div>
        <h2 className="font-serif-vn text-2xl font-extrabold text-[#2B2118]">
          Hoàn thành Nghe chép chính tả
        </h2>
        <p className="text-sm text-[#6E5F51]">
          Bạn nghe và gõ đúng{' '}
          <span className="font-mono-num font-bold text-[#1E5B3A]">
            {correctCount}/{pool.length}
          </span>{' '}
          từ vựng HSK {selectedLevel}.
        </p>
        <div className="flex flex-wrap justify-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={handleRestart}
            className="min-h-[42px] px-4 py-2 rounded-full bg-[#1E5B3A] text-white text-sm font-bold hover:bg-[#17462C] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Luyện lại lượt mới</span>
          </button>
          <button
            type="button"
            onClick={onBack}
            className="min-h-[42px] px-4 py-2 rounded-full border border-[#EADFCC] bg-white text-[#2B2118] text-sm font-bold hover:bg-[#FFF3E0] cursor-pointer"
          >
            Về trung tâm 4 kỹ năng
          </button>
        </div>
      </ScrollCard>
    );
  }

  return (
    <ScrollCard className="p-5 sm:p-6 max-w-2xl mx-auto space-y-5" data-testid="dictation-drill">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[40px] px-3.5 py-1.5 rounded-full border border-[#EADFCC] bg-[#FFF9F0] hover:bg-[#FFF3E0] text-xs font-bold text-[#2B2118] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Quay lại</span>
        </button>
        <span className="font-mono-num text-xs font-bold text-[#6E5F51]">
          Câu {idx + 1}/{pool.length} · Đúng {correctCount}
        </span>
      </div>

      <div className="space-y-1">
        <h2 className="font-serif-vn text-xl font-extrabold text-[#2B2118]">
          Nghe viết chính tả (听写) · HSK {selectedLevel}
        </h2>
        <p className="text-xs sm:text-sm text-[#6E5F51]">
          Bấm nút Nghe phát âm, sau đó gõ chữ Hán hoặc Pinyin không dấu tương ứng.
        </p>
      </div>

      {currentWord && (
        <>
          <div className="p-5 rounded-2xl bg-[#FFF9F0] border border-[#EADFCC] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-bold text-[#6E5F51]">Gợi ý nghĩa tiếng Việt</p>
              <p className="text-base font-extrabold text-[#2B2118]">{currentWord.meaning}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="dictation-play-audio"
                onClick={() => speakChinese(currentWord.hanzi, { slow: slowMode })}
                className="min-h-[44px] px-4 py-2 rounded-full bg-[#C8282E] hover:bg-[#A91E23] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
                <span>Nghe từ</span>
              </button>
              <button
                type="button"
                onClick={() => setSlowMode((prev) => !prev)}
                className={`min-h-[44px] px-3.5 py-2 rounded-full border text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                  slowMode
                    ? 'bg-[#FFF3E0] border-[#F6C453] text-[#C8282E]'
                    : 'bg-white border-[#EADFCC] text-[#2B2118]'
                }`}
              >
                {slowMode ? '0.6x' : '1.0x'}
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                data-testid="dictation-input"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={Boolean(feedback)}
                placeholder="Gõ chữ Hán (vd: 你好) hoặc Pinyin (vd: nihao)..."
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-2xl bg-white border border-[#EADFCC] text-sm text-[#2B2118] focus:outline-none focus:border-[#1E5B3A]"
              />
              {!feedback ? (
                <button
                  type="submit"
                  data-testid="dictation-submit"
                  className="min-h-[44px] px-5 py-2.5 rounded-full bg-[#1E5B3A] hover:bg-[#17462C] text-white text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Kiểm tra
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="dictation-next"
                  onClick={handleNext}
                  className="min-h-[44px] px-5 py-2.5 rounded-full bg-[#1E5B3A] hover:bg-[#17462C] text-white text-sm font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{idx + 1 >= pool.length ? 'Hoàn thành' : 'Từ tiếp theo'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </form>

          {feedback && (
            <div
              data-testid="dictation-feedback"
              className={`p-3.5 rounded-2xl border text-sm font-bold flex items-center gap-2 ${
                feedback.ok
                  ? 'bg-[#E3F2DC] border-[#1E5B3A] text-[#1E5B3A]'
                  : 'bg-[#FCE8EC] border-[#C8282E] text-[#C8282E]'
              }`}
            >
              {feedback.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <XCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}
        </>
      )}
    </ScrollCard>
  );
};

/* ────────────────────────────────────────────────────────────────────────── *
 * Sub-drill 2: LUYỆN NÓI · THANH ĐIỆU & SHADOWING
 * ────────────────────────────────────────────────────────────────────────── */
const SpeakingShadowingDrill: React.FC<{
  words: VocabWord[];
  selectedLevel: number;
  audioEnabled: boolean;
  onAwardPoints: (points: number, label: string) => void;
  onBack: () => void;
}> = ({ words, selectedLevel, audioEnabled, onAwardPoints, onBack }) => {
  const pool = useMemo(() => {
    const items = pickGameWordPool(words, selectedLevel, 4);
    return items.slice(0, 6);
  }, [words, selectedLevel]);

  const [idx, setIdx] = useState(0);
  const [practicedCount, setPracticedCount] = useState(0);
  const [recordingState, setRecordingState] = useState<'idle' | 'listening' | 'done' | 'unsupported'>('idle');
  const [spokenTranscript, setSpokenTranscript] = useState('');
  const [done, setDone] = useState(false);

  const current = pool[idx];
  const sampleText = current?.exampleHanzi.trim() || current?.hanzi || '';
  const samplePinyin = current?.examplePinyin.trim() || current?.pinyin || '';
  const sampleMeaning = current?.exampleMeaning.trim() || current?.meaning || '';
  const tonePattern = current ? extractTonePattern(current.pinyin) : '';

  const startSpeechCheck = () => {
    const speechWin = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
      };
    };
    const RecognitionCtor = speechWin.SpeechRecognition || speechWin.webkitSpeechRecognition;
    if (!RecognitionCtor) {
      setRecordingState('unsupported');
      return;
    }

    try {
      const rec = new RecognitionCtor();
      rec.lang = 'zh-CN';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      setRecordingState('listening');
      setSpokenTranscript('');
      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || '';
        setSpokenTranscript(transcript);
        setRecordingState('done');
      };
      rec.onerror = () => {
        setRecordingState('unsupported');
      };
      rec.onend = () => {
        setRecordingState((prev) => (prev === 'listening' ? 'done' : prev));
      };
      rec.start();
    } catch {
      setRecordingState('unsupported');
    }
  };

  const handleConfirmPracticed = () => {
    playChimeSuccess(audioEnabled, practicedCount + 1);
    const nextPracticed = practicedCount + 1;
    setPracticedCount(nextPracticed);

    if (idx + 1 >= pool.length) {
      setDone(true);
      onAwardPoints(Math.max(5, nextPracticed * 2), `Hoàn thành Luyện nói Shadowing (${nextPracticed} câu)`);
      return;
    }
    setIdx((prev) => prev + 1);
    setRecordingState('idle');
    setSpokenTranscript('');
  };

  if (done) {
    return (
      <ScrollCard className="p-6 max-w-2xl mx-auto text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-[#E3F2DC] text-[#1E5B3A] flex items-center justify-center mx-auto">
          <Mic className="w-6 h-6" />
        </div>
        <h2 className="font-serif-vn text-2xl font-extrabold text-[#2B2118]">
          Hoàn thành phiên Luyện nói Shadowing
        </h2>
        <p className="text-sm text-[#6E5F51]">
          Bạn đã luyện phát âm và nhại câu mẫu cho{' '}
          <span className="font-mono-num font-bold text-[#1E5B3A]">{practicedCount}</span> mẫu câu HSK {selectedLevel}.
        </p>
        <div className="flex flex-wrap justify-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => {
              setIdx(0);
              setPracticedCount(0);
              setRecordingState('idle');
              setSpokenTranscript('');
              setDone(false);
            }}
            className="min-h-[42px] px-4 py-2 rounded-full bg-[#1E5B3A] text-white text-sm font-bold hover:bg-[#17462C] cursor-pointer"
          >
            Luyện vòng mới
          </button>
          <button
            type="button"
            onClick={onBack}
            className="min-h-[42px] px-4 py-2 rounded-full border border-[#EADFCC] bg-white text-[#2B2118] text-sm font-bold hover:bg-[#FFF3E0] cursor-pointer"
          >
            Về trung tâm 4 kỹ năng
          </button>
        </div>
      </ScrollCard>
    );
  }

  return (
    <ScrollCard className="p-5 sm:p-6 max-w-2xl mx-auto space-y-5" data-testid="speaking-drill">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[40px] px-3.5 py-1.5 rounded-full border border-[#EADFCC] bg-[#FFF9F0] hover:bg-[#FFF3E0] text-xs font-bold text-[#2B2118] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Quay lại</span>
        </button>
        <span className="font-mono-num text-xs font-bold text-[#6E5F51]">
          Mẫu {idx + 1}/{pool.length} · Thanh điệu từ chính: {tonePattern || 'Chuẩn'}
        </span>
      </div>

      <div className="space-y-1">
        <h2 className="font-serif-vn text-xl font-extrabold text-[#2B2118]">
          Luyện Nói · Thanh điệu &amp; Shadowing
        </h2>
        <p className="text-xs sm:text-sm text-[#6E5F51]">
          Nghe phát âm mẫu, chú ý cao độ thanh điệu và đọc đuổi ngay theo tốc độ tự nhiên.
        </p>
      </div>

      {current && (
        <div className="p-5 rounded-2xl bg-[#FFF9F0] border border-[#EADFCC] space-y-3">
          <div className="flex items-center justify-between gap-2 text-xs text-[#6E5F51]">
            <span>Từ trọng tâm: <strong className="text-[#2B2118]">{current.hanzi}</strong> ({current.pinyin})</span>
            <span>Nhịp thanh điệu: <strong className="font-mono-num text-[#C8282E]">{tonePattern}</strong></span>
          </div>

          <div className="pt-2 border-t border-[#EADFCC] space-y-1.5">
            <p className="font-hanzi text-2xl sm:text-3xl font-bold text-[#2B2118] leading-relaxed">
              {sampleText}
            </p>
            <p className="text-sm font-semibold text-[#C8282E]">{samplePinyin}</p>
            <p className="text-sm text-[#6E5F51]">{sampleMeaning}</p>
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            <button
              type="button"
              onClick={() => speakChinese(sampleText, { slow: false })}
              className="min-h-[42px] px-4 py-2 rounded-full bg-[#1E5B3A] hover:bg-[#17462C] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              <span>Nghe mẫu (1.0x)</span>
            </button>
            <button
              type="button"
              onClick={() => speakChinese(sampleText, { slow: true })}
              className="min-h-[42px] px-4 py-2 rounded-full border border-[#EADFCC] bg-white hover:bg-[#FFF3E0] text-[#2B2118] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Volume2 className="w-4 h-4 text-[#C8282E]" />
              <span>Nghe chậm (0.6x)</span>
            </button>
            <button
              type="button"
              onClick={startSpeechCheck}
              className="min-h-[42px] px-4 py-2 rounded-full bg-[#C8282E] hover:bg-[#A91E23] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Mic className="w-4 h-4" />
              <span>
                {recordingState === 'listening' ? 'Đang thu âm tiếng Trung...' : 'Kiểm tra giọng đọc'}
              </span>
            </button>
          </div>

          {recordingState === 'done' && spokenTranscript && (
            <div className="p-3 rounded-2xl bg-[#E3F2DC] border border-[#C3DFBA] text-xs font-bold text-[#1E5B3A]">
              Hệ thống nghe được: <span className="font-hanzi text-base ml-1">{spokenTranscript}</span>
            </div>
          )}

          {recordingState === 'unsupported' && (
            <div className="p-3 rounded-2xl bg-white border border-[#EADFCC] text-xs text-[#6E5F51]">
              Trình duyệt hiện tại không bật micro nhận dạng giọng nói. Hãy tự đọc to câu trên theo audio mẫu rồi xác nhận bên dưới.
            </div>
          )}
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          data-testid="speaking-confirm-next"
          onClick={handleConfirmPracticed}
          className="min-h-[44px] px-5 py-2.5 rounded-full bg-[#1E5B3A] hover:bg-[#17462C] text-white text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>{idx + 1 >= pool.length ? 'Hoàn thành lượt luyện' : 'Đã đọc chuẩn · Câu tiếp theo'}</span>
        </button>
      </div>
    </ScrollCard>
  );
};

/* ────────────────────────────────────────────────────────────────────────── *
 * Sub-drill 3: VIẾT CÂU NGẮN THEO TỪ GỢI Ý
 * ────────────────────────────────────────────────────────────────────────── */
const ShortWritingDrill: React.FC<{
  words: VocabWord[];
  selectedLevel: number;
  audioEnabled: boolean;
  onAwardPoints: (points: number, label: string) => void;
  onLaunchStrokeGame: () => void;
  onBack: () => void;
}> = ({ words, selectedLevel, audioEnabled, onAwardPoints, onLaunchStrokeGame, onBack }) => {
  const promptPairs = useMemo(() => {
    const pool = pickGameWordPool(words, selectedLevel, 6);
    const pairs: [VocabWord, VocabWord][] = [];
    for (let i = 0; i + 1 < pool.length && pairs.length < 4; i += 2) {
      pairs.push([pool[i], pool[i + 1]]);
    }
    return pairs;
  }, [words, selectedLevel]);

  const [pairIdx, setPairIdx] = useState(0);
  const [text, setText] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const pair = promptPairs[pairIdx];
  const targets = pair ? [pair[0].hanzi, pair[1].hanzi] : [];
  const check = useMemo(() => evaluateShortWriting(text, targets), [text, targets]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!check.passed) {
      playChimeWrong(audioEnabled);
      setSubmitted(true);
      return;
    }
    playChimeSuccess(audioEnabled, 2);
    setSubmitted(true);
    const pts = check.matchedTargets.length >= 2 ? 6 : 4;
    onAwardPoints(pts, `Hoàn thành viết câu tiếng Trung (+${pts} điểm)`);
  };

  const handleNextPair = () => {
    setPairIdx((prev) => (prev + 1) % Math.max(1, promptPairs.length));
    setText('');
    setSubmitted(false);
  };

  return (
    <ScrollCard className="p-5 sm:p-6 max-w-2xl mx-auto space-y-5" data-testid="short-writing-drill">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[40px] px-3.5 py-1.5 rounded-full border border-[#EADFCC] bg-[#FFF9F0] hover:bg-[#FFF3E0] text-xs font-bold text-[#2B2118] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Quay lại</span>
        </button>

        <button
          type="button"
          onClick={onLaunchStrokeGame}
          className="min-h-[40px] px-3.5 py-1.5 rounded-full border border-[#EADFCC] bg-white hover:bg-[#FFF3E0] text-xs font-bold text-[#C8282E] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <PenTool className="w-3.5 h-3.5" />
          <span>Chuyển sang Tập viết nét chữ Hán</span>
        </button>
      </div>

      <div className="space-y-1">
        <h2 className="font-serif-vn text-xl font-extrabold text-[#2B2118]">
          Luyện viết câu ngắn · HSK {selectedLevel}
        </h2>
        <p className="text-xs sm:text-sm text-[#6E5F51]">
          Hãy đặt một câu tiếng Trung hoàn chỉnh (tối thiểu 4 chữ Hán) có sử dụng ít nhất 1 trong 2 từ gợi ý bên dưới.
        </p>
      </div>

      {pair && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {pair.map((w) => {
            const used = check.matchedTargets.includes(w.hanzi);
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => speakChinese(w.hanzi)}
                className={`p-3.5 rounded-2xl border text-left transition-colors cursor-pointer ${
                  used
                    ? 'bg-[#E3F2DC] border-[#1E5B3A]'
                    : 'bg-[#FFF9F0] border-[#EADFCC] hover:bg-[#FFF3E0]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-hanzi text-2xl font-bold text-[#2B2118]">{w.hanzi}</span>
                  <Volume2 className="w-4 h-4 text-[#1E5B3A]" />
                </div>
                <p className="text-xs font-semibold text-[#C8282E] mt-0.5">{w.pinyin}</p>
                <p className="text-xs text-[#6E5F51] mt-0.5">{w.meaning}</p>
              </button>
            );
          })}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3">
        <textarea
          rows={3}
          data-testid="short-writing-textarea"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (submitted) setSubmitted(false);
          }}
          placeholder="Nhập câu tiếng Trung của bạn (ví dụ: 今天我去学校学习汉语。)..."
          className="w-full p-4 rounded-2xl bg-white border border-[#EADFCC] text-base font-hanzi text-[#2B2118] focus:outline-none focus:border-[#1E5B3A]"
        />

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6E5F51]">
          <span>
            Số chữ Hán: <strong className="font-mono-num text-[#2B2118]">{check.hanziCount}</strong> ·
            Từ gợi ý đã dùng:{' '}
            <strong className="font-mono-num text-[#1E5B3A]">
              {check.matchedTargets.length}/{targets.length}
            </strong>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleNextPair}
              className="min-h-[40px] px-3.5 py-2 rounded-full border border-[#EADFCC] bg-white hover:bg-[#FFF3E0] text-xs font-bold text-[#2B2118] cursor-pointer"
            >
              Đổi từ gợi ý
            </button>
            <button
              type="submit"
              data-testid="short-writing-submit"
              className="min-h-[40px] px-4 py-2 rounded-full bg-[#1E5B3A] hover:bg-[#17462C] text-white text-xs font-bold cursor-pointer"
            >
              Kiểm tra câu
            </button>
          </div>
        </div>
      </form>

      {submitted && (
        <div
          data-testid="short-writing-feedback"
          className={`p-3.5 rounded-2xl border text-xs sm:text-sm font-bold ${
            check.passed
              ? 'bg-[#E3F2DC] border-[#1E5B3A] text-[#1E5B3A]'
              : 'bg-[#FCE8EC] border-[#C8282E] text-[#C8282E]'
          }`}
        >
          {check.passed
            ? `Câu hợp lệ! Bạn đã dùng ${check.matchedTargets.join(', ')} trong câu dài ${check.hanziCount} chữ Hán.`
            : 'Câu cần ít nhất 4 chữ Hán và chứa tối thiểu 1 từ gợi ý ở trên.'}
        </div>
      )}
    </ScrollCard>
  );
};

/* ────────────────────────────────────────────────────────────────────────── *
 * Sub-drill 4: 301 ĐÀM THOẠI THỰC TẾ (Từ giáo trình & truyện audio)
 * ────────────────────────────────────────────────────────────────────────── */
const Dialogue301Drill: React.FC<{
  lessons: Lesson[];
  words: VocabWord[];
  selectedLevel: number;
  audioEnabled: boolean;
  onAwardPoints: (points: number, label: string) => void;
  onBack: () => void;
}> = ({ lessons, words, selectedLevel, audioEnabled, onAwardPoints, onBack }) => {
  const dialogues = useMemo(() => {
    const items: Array<{
      id: string;
      topic: string;
      hanzi: string;
      pinyin: string;
      meaning: string;
    }> = [];

    const matchingLessons = lessons.filter((l) => l.isPublished && l.hskLevel === selectedLevel);
    for (const lesson of matchingLessons) {
      const pairs = buildInterleavedReadingLines(lesson.readingHanzi, lesson.readingPinyin);
      const meaningLines = String(lesson.readingMeaning || '')
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
      for (let i = 0; i < pairs.length; i += 1) {
        const pair = pairs[i];
        if (pair.hanzi.trim()) {
          items.push({
            id: `seg_${lesson.id}_${items.length}`,
            topic: lesson.readingTitle || lesson.title,
            hanzi: pair.hanzi,
            pinyin: pair.pinyin,
            meaning: meaningLines[i] || meaningLines[0] || lesson.description,
          });
        }
      }
    }

    if (items.length < 4) {
      const pool = pickGameWordPool(words, selectedLevel, 6);
      for (const w of pool) {
        if (w.exampleHanzi.trim()) {
          items.push({
            id: `ex_${w.id}`,
            topic: `Mẫu câu · ${w.hanzi}`,
            hanzi: w.exampleHanzi,
            pinyin: w.examplePinyin || w.pinyin,
            meaning: w.exampleMeaning || w.meaning,
          });
        }
      }
    }

    return items.slice(0, 8);
  }, [lessons, words, selectedLevel]);

  const [idx, setIdx] = useState(0);
  const [completedCount, setCompletedCount] = useState(0);
  const current = dialogues[idx];

  const handleConfirmStep = () => {
    playChimeSuccess(audioEnabled, completedCount + 1);
    const nextCompleted = completedCount + 1;
    setCompletedCount(nextCompleted);
    if (idx + 1 >= dialogues.length) {
      onAwardPoints(Math.max(4, nextCompleted * 2), `Hoàn thành lượt luyện Đàm thoại (${nextCompleted} câu)`);
      setIdx(0);
      setCompletedCount(0);
      return;
    }
    setIdx((p) => p + 1);
  };

  return (
    <ScrollCard className="p-5 sm:p-6 max-w-2xl mx-auto space-y-5" data-testid="dialogue-301-drill">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[40px] px-3.5 py-1.5 rounded-full border border-[#EADFCC] bg-[#FFF9F0] hover:bg-[#FFF4DF] text-xs font-bold text-[#2B2118] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Quay lại</span>
        </button>
        <span className="font-mono-num text-xs font-bold text-[#1E5B3A] bg-[#E3F2DC] px-3 py-1 rounded-full">
          HSK {selectedLevel} · Câu {Math.min(idx + 1, Math.max(1, dialogues.length))}/{Math.max(1, dialogues.length)}
        </span>
      </div>

      <div className="space-y-1">
        <h2 className="font-serif-vn text-xl font-extrabold text-[#2B2118]">
          301 Đàm thoại giao tiếp thực tế
        </h2>
        <p className="text-xs sm:text-sm text-[#6E5F51]">
          Nghe từng lượt thoại tự nhiên, đọc theo Pinyin và ghi nhớ ngữ cảnh giao tiếp hàng ngày.
        </p>
      </div>

      {current ? (
        <div className="p-5 rounded-3xl bg-[#FFF9F0] border border-[#EADFCC] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#C8282E] bg-[#FCE8EC] px-2.5 py-0.5 rounded-full">
              {current.topic}
            </span>
            <button
              type="button"
              onClick={() => speakChinese(current.hanzi, { slow: false })}
              className="min-h-[36px] px-3.5 rounded-full bg-[#1E5B3A] hover:bg-[#17462C] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              <span>Nghe thoại</span>
            </button>
          </div>

          <p className="font-hanzi text-2xl sm:text-3xl font-bold text-[#2B2118] leading-relaxed">
            {current.hanzi}
          </p>
          <p className="text-sm font-semibold text-[#C8282E]">{current.pinyin}</p>
          <p className="text-sm text-[#6E5F51]">{current.meaning}</p>

          <div className="pt-2 flex flex-wrap justify-between items-center gap-2 border-t border-[#EADFCC]">
            <button
              type="button"
              onClick={() => speakChinese(current.hanzi, { slow: true })}
              className="min-h-[38px] px-3.5 rounded-full border border-[#EADFCC] bg-white hover:bg-[#FFF4DF] text-xs font-bold text-[#2B2118] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5 text-[#C8282E]" />
              <span>Nghe chậm 0.6x</span>
            </button>
            <button
              type="button"
              onClick={handleConfirmStep}
              className="min-h-[42px] px-5 rounded-full bg-[#C8282E] hover:bg-[#A91E23] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{idx + 1 >= dialogues.length ? 'Hoàn thành & nhận điểm' : 'Đã luyện · Câu tiếp'}</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="p-6 text-center text-sm text-[#6E5F51] bg-[#FFF9F0] rounded-2xl border border-[#EADFCC]">
          Đang cập nhật thêm mẫu đàm thoại cho HSK {selectedLevel}.
        </div>
      )}
    </ScrollCard>
  );
};

/* ────────────────────────────────────────────────────────────────────────── *
 * Decorative Festive SVGs for Hero (Holly corners, 3D Writing Pen)
 * ────────────────────────────────────────────────────────────────────────── */
const HollyCorner: React.FC<{ side: 'left' | 'right' }> = ({ side }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 64 56"
    className={`pointer-events-none absolute top-2.5 z-20 w-12 h-11 sm:w-14 sm:h-12 ${
      side === 'left' ? 'left-2' : 'right-2 -scale-x-100'
    }`}
  >
    <path
      d="M12 10 C22 4, 34 8, 38 18 C28 22, 18 20, 12 10 Z"
      fill="#1E5B3A"
      stroke="#144028"
      strokeWidth="1.4"
    />
    <path
      d="M8 28 C12 18, 24 16, 30 24 C24 34, 14 34, 8 28 Z"
      fill="#2D7A4F"
      stroke="#144028"
      strokeWidth="1.4"
    />
    <circle cx="24" cy="18" r="4.5" fill="#C8282E" stroke="#8C1A1E" strokeWidth="1" />
    <circle cx="31" cy="23" r="4" fill="#E0383F" stroke="#8C1A1E" strokeWidth="1" />
    <circle cx="23" cy="26" r="3.6" fill="#C8282E" stroke="#8C1A1E" strokeWidth="1" />
    <circle cx="22.8" cy="16.5" r="1.1" fill="#FFD9D9" />
    <circle cx="29.8" cy="21.5" r="1" fill="#FFD9D9" />
  </svg>
);

const PenIcon3D: React.FC = () => (
  <svg aria-hidden="true" viewBox="0 0 48 48" className="w-9 h-9 drop-shadow-xs">
    <defs>
      <linearGradient id="penBodyGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#F05258" />
        <stop offset="55%" stopColor="#C8282E" />
        <stop offset="100%" stopColor="#8F1A1F" />
      </linearGradient>
      <linearGradient id="penNibGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#FCE7A2" />
        <stop offset="100%" stopColor="#D69E2E" />
      </linearGradient>
    </defs>
    <path
      d="M32.5 8.5 L39.5 15.5 L20.5 34.5 L12.5 35.5 L13.5 27.5 Z"
      fill="url(#penBodyGrad)"
      stroke="#741519"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
    <path d="M29 12 L36 19" stroke="#F6C453" strokeWidth="2.5" strokeLinecap="round" />
    <path
      d="M13.5 27.5 L20.5 34.5 L10 38 Z"
      fill="url(#penNibGrad)"
      stroke="#8B6318"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
    <circle cx="15" cy="33" r="1.2" fill="#2B2118" />
    <path d="M12 40.5 H36" stroke="#8C6DE8" strokeWidth="2.4" strokeLinecap="round" strokeOpacity="0.45" />
  </svg>
);

/* ────────────────────────────────────────────────────────────────────────── *
 * Main PracticeHubView: Luyện tập 4 kỹ năng Tiếng Trung
 * ────────────────────────────────────────────────────────────────────────── */
export const PracticeHubView: React.FC<PracticeHubViewProps> = ({
  lessons,
  words,
  stories,
  selectedLevel,
  streakCount,
  dueCount,
  mistakeCount,
  masteredCount,
  testResults,
  gameStats,
  audioEnabled,
  initialView = 'overview',
  onSelectLevel,
  onNavigateHome,
  onOpenDictionary,
  onOpenVocab,
  onOpenExam,
  onOpenReview,
  onOpenMistakes,
  onOpenSentence,
  onOpenReading,
  onLaunchGame,
  onAwardPracticePoints,
  onSaveStoryVocab,
}) => {
  const [subView, setSubView] = useState<PracticeSubView>(initialView);
  const [activeGuide, setActiveGuide] = useState<HskStudyGuide | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [failedSkillIcons, setFailedSkillIcons] = useState<Record<string, boolean>>({});
  const quickTrackRef = useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    setSubView(initialView);
  }, [initialView]);

  const publishedWordsCount = useMemo(
    () => words.filter((w) => w.isPublished).length,
    [words],
  );
  const grammarLessonCount = useMemo(
    () => lessons.filter((l) => l.isPublished && l.grammars.length > 0).length,
    [lessons],
  );
  const publishedStoriesCount = useMemo(
    () => (stories ? stories.filter((s) => s.isPublished !== false).length : 0),
    [stories],
  );

  // Real readiness percentage from user progress
  const readinessPercent = useMemo(() => {
    if (publishedWordsCount === 0) return 0;
    const masteryPart = Math.min(60, Math.round((masteredCount / Math.max(1, publishedWordsCount)) * 60));
    const examPart = Math.min(25, testResults.filter((t) => t.score >= 70).length * 8);
    const gamePart = Math.min(15, gameStats.totalRoundsPlayed * 3);
    return Math.min(100, masteryPart + examPart + gamePart);
  }, [gameStats.totalRoundsPlayed, masteredCount, publishedWordsCount, testResults]);

  // Real 7-day consistency visual derived from current streakCount
  const weekDays = useMemo(() => {
    const labels = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
    const activeCount = Math.min(7, Math.max(0, streakCount));
    return labels.map((label, idx) => ({
      label,
      done: idx >= 7 - activeCount,
    }));
  }, [streakCount]);

  const scrollQuickTrack = (dir: 'prev' | 'next') => {
    const el = quickTrackRef.current;
    if (!el) return;
    const delta = dir === 'next' ? 320 : -320;
    el.scrollBy({ left: delta, behavior: 'smooth' });
  };

  if (subView === 'stories') {
    return (
      <GradedStoriesView
        stories={stories}
        initialLevel={selectedLevel}
        audioEnabled={audioEnabled}
        onBack={() => setSubView('overview')}
        onCompleteChapter={(title, pts) => onAwardPracticePoints(pts, title)}
        onSaveStoryVocab={onSaveStoryVocab}
      />
    );
  }

  if (subView === 'dictation') {
    return (
      <DictationDrill
        words={words}
        selectedLevel={selectedLevel}
        audioEnabled={audioEnabled}
        onAwardPoints={onAwardPracticePoints}
        onBack={() => setSubView('overview')}
      />
    );
  }

  if (subView === 'speaking') {
    return (
      <SpeakingShadowingDrill
        words={words}
        selectedLevel={selectedLevel}
        audioEnabled={audioEnabled}
        onAwardPoints={onAwardPracticePoints}
        onBack={() => setSubView('overview')}
      />
    );
  }

  if (subView === 'writing') {
    return (
      <ShortWritingDrill
        words={words}
        selectedLevel={selectedLevel}
        audioEnabled={audioEnabled}
        onAwardPoints={onAwardPracticePoints}
        onLaunchStrokeGame={() => onLaunchGame('hanzi_stroke')}
        onBack={() => setSubView('overview')}
      />
    );
  }

  if (subView === 'dialogue301') {
    return (
      <Dialogue301Drill
        lessons={lessons}
        words={words}
        selectedLevel={selectedLevel}
        audioEnabled={audioEnabled}
        onAwardPoints={onAwardPracticePoints}
        onBack={() => setSubView('overview')}
      />
    );
  }

  const skillCards = [
    {
      id: 'listening',
      testId: 'skill-card-listening',
      title: 'Luyện Nghe',
      badge: '10 cách luyện',
      description: 'Hội thoại, chép chính tả & phản xạ audio thật.',
      cta: 'Bắt đầu nghe',
      iconBg: 'bg-[#E3F4FA]',
      imgSrc: SKILL_HEADPHONES_SRC,
      fallbackIcon: <Ear className="w-7 h-7 text-[#C8282E]" />,
      btnClass: 'bg-[#F4FAF1] hover:bg-[#E3F2DC] border-[#CBE5C2] text-[#1E5B3A]',
      onClick: () => setSubView('dictation'),
    },
    {
      id: 'speaking',
      testId: 'skill-card-speaking',
      title: 'Luyện Nói',
      badge: '9 cách luyện',
      description: 'Phát âm, đàm thoại & phản xạ thanh điệu chuẩn Bắc Kinh.',
      cta: 'Luyện nói ngay',
      iconBg: 'bg-[#FCE8EC]',
      imgSrc: SKILL_MIC_SRC,
      fallbackIcon: <Mic className="w-7 h-7 text-[#C8282E]" />,
      btnClass: 'bg-[#FFF4F3] hover:bg-[#FCE8E6] border-[#F4CBC8] text-[#C8282E]',
      onClick: () => setSubView('speaking'),
    },
    {
      id: 'reading',
      testId: 'skill-card-reading',
      title: 'Luyện Đọc',
      badge: '14 cách luyện',
      description: 'Đọc hiểu ngữ cảnh, ngữ pháp & gõ Pinyin tốc độ.',
      cta: 'Vào đọc hiểu',
      iconBg: 'bg-[#FFF4D6]',
      imgSrc: SKILL_NEWSPAPER_SRC,
      fallbackIcon: <BookOpen className="w-7 h-7 text-[#8E5B24]" />,
      btnClass: 'bg-[#F4FAF1] hover:bg-[#E3F2DC] border-[#CBE5C2] text-[#1E5B3A]',
      onClick: () => setSubView('stories'),
    },
    {
      id: 'writing',
      testId: 'skill-card-writing',
      title: 'Luyện Viết',
      badge: '9 cách luyện',
      description: 'Tập nét bút thuận, chép chính tả & ghép câu chuẩn.',
      cta: 'Luyện viết chữ',
      iconBg: 'bg-[#EFE8FC]',
      imgSrc: null,
      fallbackIcon: <PenIcon3D />,
      btnClass: 'bg-[#FFF4F3] hover:bg-[#FCE8E6] border-[#F4CBC8] text-[#C8282E]',
      onClick: () => setSubView('writing'),
    },
  ];

  const quickGoalItems = [
    {
      id: 'quick-pinyin',
      title: 'Chém chữ Gõ Pinyin',
      sub: 'Game 3D · Gõ Pinyin',
      iconBg: 'bg-[#FFF4DF]',
      icon: <Keyboard className="w-4 h-4 text-[#8E5B24]" />,
      onClick: () => onLaunchGame('pinyin_rain'),
    },
    {
      id: 'quick-stroke',
      title: 'Thần Bút Chém Chữ',
      sub: 'Game 3D · Viết tay',
      iconBg: 'bg-[#FCE8EC]',
      icon: <PenTool className="w-4 h-4 text-[#C8282E]" />,
      onClick: () => onLaunchGame('hanzi_stroke'),
    },
    {
      id: 'quick-dictation',
      title: 'Chép chính tả (听写)',
      sub: 'Nghe & gõ chữ',
      iconBg: 'bg-[#E3F4FA]',
      icon: <Ear className="w-4 h-4 text-[#1E5B3A]" />,
      onClick: () => setSubView('dictation'),
    },
    {
      id: 'quick-speaking',
      title: 'Luyện nói Shadowing',
      sub: 'Nghe & nhại câu',
      iconBg: 'bg-[#EFE8FC]',
      icon: <Mic className="w-4 h-4 text-[#5B3FA8]" />,
      onClick: () => setSubView('speaking'),
    },
    {
      id: 'quick-dialogue301',
      title: '301 đàm thoại',
      sub: '301 bài',
      iconBg: 'bg-[#E3F2DC]',
      icon: <MessageCircle className="w-4 h-4 text-[#1E5B3A]" />,
      onClick: () => setSubView('dialogue301'),
    },
    {
      id: 'quick-sentence3000',
      title: '3000 câu',
      sub: '3.000 câu',
      iconBg: 'bg-[#FFF4D6]',
      icon: <Puzzle className="w-4 h-4 text-[#C8282E]" />,
      onClick: onOpenSentence,
    },
  ];

  return (
    <div className="space-y-6" data-testid="practice-hub-view">
      {/* 1. KHỐI HERO NOEL & DÊ AN AN */}
      <section
        data-testid="practice-hero-card"
        className="relative rounded-3xl border border-[#EADFCC] bg-[#FFFDF9] overflow-hidden shadow-[0_12px_34px_-16px_rgba(43,33,24,0.12)]"
      >
        {/* Top candy-cane festive strip */}
        <div aria-hidden="true" className="h-2.5 w-full candy-cane-strip" />
        <HollyCorner side="left" />
        <HollyCorner side="right" />

        {/* Main Hero Body */}
        <div className="relative z-10 px-5 sm:px-8 pt-5 pb-9 sm:pb-10 space-y-4">
          {/* Breadcrumb */}
          <nav aria-label="Đường dẫn trang" className="flex items-center gap-1.5 text-xs font-semibold text-[#6E5F51]">
            <button
              type="button"
              onClick={onNavigateHome ?? onOpenVocab}
              className="hover:text-[#1E5B3A] transition-colors cursor-pointer"
            >
              Trang chủ
            </button>
            <span aria-hidden="true">/</span>
            <span className="text-[#2B2118] font-bold">Luyện tập</span>
          </nav>

          {/* 3-part Hero Layout: Goat Mascot Left · Copy Center · 2 Pill CTAs Right */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5 min-w-0">
              {/* Mascot Goat */}
              <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl bg-[#FFF9F0] border-2 border-[#EADFCC] overflow-hidden flex items-center justify-center shrink-0 shadow-xs">
                {!heroImgFailed ? (
                  <img
                    src={HERO_GOAT_SRC}
                    alt="Chú dê con Dê An An mặc áo len Giáng Sinh cầm bút lông"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Sparkles className="w-10 h-10 text-[#C8282E]" />
                )}
              </div>

              {/* Center Headline & Tag Pill */}
              <div className="space-y-2 min-w-0">
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#E3F2DC] text-[#1E5B3A] text-xs font-extrabold">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>38 cách luyện 4 kỹ năng · Chuẩn HSK 1–9</span>
                </span>
                <h1 className="font-serif-vn text-2xl sm:text-[32px] font-extrabold text-[#2B2118] tracking-tight leading-tight">
                  Luyện tập 4 kỹ năng Tiếng Trung
                </h1>
                <p className="text-sm sm:text-base text-[#6E5F51] max-w-xl leading-relaxed">
                  Chọn kỹ năng phù hợp và bắt đầu luyện tập theo cấp độ HSK của bạn.
                </p>
              </div>
            </div>

            {/* Right 2 Large Pill Buttons */}
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                data-testid="practice-open-vocab-btn"
                onClick={onOpenDictionary ?? onOpenVocab}
                className="min-h-[48px] px-5 py-2.5 rounded-full bg-[#1E5B3A] hover:bg-[#17462C] text-white text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0 shadow-xs transition-colors cursor-pointer"
              >
                <BookOpen className="w-4 h-4" />
                <span>Từ điển &amp; Bộ từ</span>
              </button>
              <button
                type="button"
                data-testid="practice-open-exam-btn"
                onClick={onOpenExam}
                className="min-h-[48px] px-5 py-2.5 rounded-full bg-[#C8282E] hover:bg-[#A91E23] text-white text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0 shadow-xs transition-colors cursor-pointer"
              >
                <span>Vào Phòng Thi Thử</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Soft Light-Blue Bottom Snow Wave */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 44"
          preserveAspectRatio="none"
          className="pointer-events-none absolute bottom-0 inset-x-0 w-full h-7 sm:h-8 z-0"
        >
          <path
            d="M0,26 C180,4 360,38 540,20 C740,2 960,36 1200,16 L1200,44 L0,44 Z"
            fill="#E3F4FA"
          />
          <path
            d="M0,34 C220,16 420,42 660,26 C880,12 1040,38 1200,26 L1200,44 L0,44 Z"
            fill="#D6EDF9"
            opacity="0.7"
          />
        </svg>
      </section>

      {/* 2. 4 THẺ KỸ NĂNG (Lưới 4 cột · Icon 3D pastel + Badge + Full-width Pill CTA) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" aria-label="4 kỹ năng luyện tập">
        {skillCards.map((card) => {
          const imgFailed = failedSkillIcons[card.id];
          return (
            <div
              key={card.id}
              className="rounded-3xl bg-white border border-[#EADFCC] p-5 flex flex-col justify-between gap-4 shadow-[0_8px_24px_-14px_rgba(43,33,24,0.1)] card-lift"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div
                    className={`w-14 h-14 rounded-2xl ${card.iconBg} border border-[#EADFCC]/80 overflow-hidden flex items-center justify-center shrink-0`}
                  >
                    {card.imgSrc && !imgFailed ? (
                      <img
                        src={card.imgSrc}
                        alt={card.title}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedSkillIcons((prev) => ({ ...prev, [card.id]: true }))
                        }
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      card.fallbackIcon
                    )}
                  </div>
                  <span className="px-3 py-1 rounded-full bg-[#FFF4DF] border border-[#EADFCC] text-[#6E5F51] text-xs font-bold whitespace-nowrap">
                    {card.badge}
                  </span>
                </div>

                <div className="space-y-1">
                  <h2 className="font-serif-vn text-xl font-extrabold text-[#2B2118]">
                    {card.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#6E5F51] leading-relaxed">
                    {card.description}
                  </p>
                </div>
              </div>

              <button
                type="button"
                data-testid={card.testId}
                onClick={card.onClick}
                className={`min-h-[42px] w-full px-4 py-2 rounded-full border text-xs sm:text-sm font-bold flex items-center justify-between transition-colors cursor-pointer ${card.btnClass}`}
              >
                <span>{card.cta}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            </div>
          );
        })}
      </section>

      {/* 3. LUYỆN NHANH THEO MỤC TIÊU (HSK 1–6 + Scroll < > + 6 Thẻ hàng ngang) */}
      <ScrollCard className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#FFF6E5] border border-[#EADFCC] text-[#C8282E] flex items-center justify-center shrink-0">
              <Timer className="w-4 h-4" />
            </div>
            <h2 className="font-serif-vn text-lg sm:text-xl font-extrabold text-[#2B2118]">
              Luyện nhanh theo mục tiêu
            </h2>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {[1, 2, 3, 4, 5, 6].map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => onSelectLevel(lvl)}
                className={`min-h-[36px] px-3.5 rounded-full text-xs font-bold border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  selectedLevel === lvl
                    ? 'bg-[#1E5B3A] border-[#1E5B3A] text-white'
                    : 'bg-white border-[#EADFCC] text-[#2B2118] hover:bg-[#FFF9F0]'
                }`}
              >
                HSK {lvl}
              </button>
            ))}

            <div className="hidden sm:flex items-center gap-1.5 ml-1 pl-2 border-l border-[#EADFCC]">
              <button
                type="button"
                aria-label="Cuộn sang trái"
                onClick={() => scrollQuickTrack('prev')}
                className="w-9 h-9 rounded-full border border-[#EADFCC] bg-white hover:bg-[#FFF9F0] text-[#2B2118] flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Cuộn sang phải"
                onClick={() => scrollQuickTrack('next')}
                className="w-9 h-9 rounded-full border border-[#EADFCC] bg-white hover:bg-[#FFF9F0] text-[#2B2118] flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div
          ref={quickTrackRef}
          className="flex gap-2.5 overflow-x-auto pb-1 scroll-smooth"
        >
          {quickGoalItems.map((tile) => (
            <button
              key={tile.id}
              type="button"
              data-testid={tile.id}
              onClick={tile.onClick}
              className="min-w-[155px] lg:min-w-0 lg:flex-1 p-3.5 rounded-2xl border border-[#EADFCC] bg-[#FFFDF9] hover:bg-[#FFF4DF]/55 hover:border-[#F6C453] text-left space-y-2 card-lift cursor-pointer"
            >
              <div className={`w-9 h-9 rounded-xl ${tile.iconBg} border border-[#EADFCC]/80 flex items-center justify-center`}>
                {tile.icon}
              </div>
              <div>
                <p className="text-[13px] font-extrabold text-[#2B2118] line-clamp-2 leading-snug">{tile.title}</p>
                <p className="text-xs text-[#6E5F51] line-clamp-1 mt-0.5">{tile.sub}</p>
              </div>
            </button>
          ))}
        </div>
      </ScrollCard>

      {/* 4. Trình độ ước tính + Chuỗi 7 ngày & "Hôm nay nên luyện gì?" */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ScrollCard className="p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
            <div>
              <p className="text-xs font-bold text-[#6E5F51]">Độ sẵn sàng HSK {selectedLevel}</p>
              <h3 className="font-serif-vn text-xl font-extrabold text-[#2B2118] mt-0.5">
                Mức độ nắm vững: <span className="font-mono-num text-[#1E5B3A]">{readinessPercent}%</span>
              </h3>
            </div>
            <div className="sm:text-right shrink-0">
              <p className="text-xs text-[#6E5F51]">Đấu trường Elo</p>
              <p className="text-sm font-bold text-[#2B2118] inline-flex items-center gap-1 whitespace-nowrap">
                <Award className="w-4 h-4 text-[#F6C453] shrink-0" />
                <span className="font-mono-num">{gameStats.elo}</span>
                <span>({getEloRankLabel(gameStats.elo)})</span>
              </p>
            </div>
          </div>

          <QiProgressBar percent={readinessPercent} heightClass="h-2.5" />

          <div className="pt-2 border-t border-[#EADFCC] space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#2B2118] inline-flex items-center gap-1.5">
                <Flame className="w-4 h-4 text-[#C8282E]" />
                <span>Chuỗi học tập 7 ngày gần nhất</span>
              </span>
              <span className="font-mono-num font-bold text-[#1E5B3A]">
                {streakCount} ngày liên tục
              </span>
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {weekDays.map((d) => (
                <div
                  key={d.label}
                  className={`py-2 rounded-xl border text-center text-xs font-bold ${
                    d.done
                      ? 'bg-[#E3F2DC] border-[#1E5B3A] text-[#1E5B3A]'
                      : 'bg-[#FFF9F0] border-[#EADFCC] text-[#6E5F51]'
                  }`}
                >
                  {d.label}
                </div>
              ))}
            </div>
          </div>
        </ScrollCard>

        <ScrollCard className="p-5 sm:p-6 space-y-3">
          <h3 className="font-serif-vn text-lg font-extrabold text-[#2B2118]">
            Hôm nay nên luyện gì?
          </h3>
          <div className="space-y-2">
            {[
              {
                label: 'Ôn từ vựng đến hạn (SRS)',
                meta: dueCount > 0 ? `${dueCount} từ đang chờ ôn` : 'Đã ôn xong từ đến hạn',
                icon: <RotateCcw className="w-4 h-4 text-[#1E5B3A]" />,
                onClick: onOpenReview,
              },
              {
                label: `Nghe chép chính tả (听写) · HSK ${selectedLevel}`,
                meta: 'Nghe phát âm và gõ lại đúng Hán tự / Pinyin',
                icon: <Ear className="w-4 h-4 text-[#C8282E]" />,
                onClick: () => setSubView('dictation'),
              },
              {
                label: 'Đọc truyện phân cấp có Audio',
                meta: `${publishedStoriesCount} truyện chia chương theo cấp độ HSK`,
                icon: <BookOpen className="w-4 h-4 text-[#1E5B3A]" />,
                onClick: () => setSubView('stories'),
              },
              {
                label: 'Ôn tập Sổ từ sai',
                meta:
                  mistakeCount > 0
                    ? `${mistakeCount} từ từng sai cần củng cố`
                    : 'Sổ từ sai đang trống — rất tốt!',
                icon: <Sparkles className="w-4 h-4 text-[#C8282E]" />,
                onClick: onOpenMistakes,
              },
            ].map((row) => (
              <button
                key={row.label}
                type="button"
                onClick={row.onClick}
                className="w-full p-3 rounded-2xl border border-[#EADFCC] bg-[#FFFDF9] hover:bg-[#FFF4DF]/60 text-left flex items-center justify-between gap-3 cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#FFF9F0] border border-[#EADFCC] flex items-center justify-center shrink-0">
                    {row.icon}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#2B2118] truncate">{row.label}</p>
                    <p className="text-xs text-[#6E5F51] truncate">{row.meta}</p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-[#6E5F51] shrink-0" />
              </button>
            ))}
          </div>
        </ScrollCard>
      </div>

      {/* 5. Khám phá chi tiết từng kỹ năng (01–04) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <ScrollCard className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-serif-vn text-base font-extrabold text-[#2B2118]">
              01 · Luyện Nghe (听力)
            </h3>
            <span className="text-xs font-bold text-[#1E5B3A]">Audio chuẩn bản ngữ</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setSubView('dictation')}
              className="p-3.5 rounded-2xl border border-[#EADFCC] bg-[#FFF9F0] hover:bg-[#FFF4DF] text-left space-y-1 cursor-pointer"
            >
              <p className="text-sm font-bold text-[#2B2118]">Nghe chép chính tả (听写)</p>
              <p className="text-xs text-[#6E5F51]">Nghe âm thanh và điền lại chữ Hán / Pinyin</p>
            </button>
            <button
              type="button"
              onClick={() => onLaunchGame('duel_1v1')}
              className="p-3.5 rounded-2xl border border-[#EADFCC] bg-[#FFF9F0] hover:bg-[#FFF4DF] text-left space-y-1 cursor-pointer"
            >
              <p className="text-sm font-bold text-[#2B2118]">Phản xạ nhanh 15 giây</p>
              <p className="text-xs text-[#6E5F51]">Thi đấu 1v1 tăng Elo tốc độ nhận diện từ</p>
            </button>
          </div>
        </ScrollCard>

        <ScrollCard className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-serif-vn text-base font-extrabold text-[#2B2118]">
              02 · Luyện Nói (口语)
            </h3>
            <span className="text-xs font-bold text-[#C8282E]">Thanh điệu &amp; Phản xạ</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setSubView('speaking')}
              className="p-3.5 rounded-2xl border border-[#EADFCC] bg-[#FFF9F0] hover:bg-[#FFF4DF] text-left space-y-1 cursor-pointer"
            >
              <p className="text-sm font-bold text-[#2B2118]">Shadowing câu mẫu HSK</p>
              <p className="text-xs text-[#6E5F51]">Hiển thị nhịp 4 thanh điệu + nhận diện giọng nói</p>
            </button>
            <button
              type="button"
              onClick={onOpenReading}
              className="p-3.5 rounded-2xl border border-[#EADFCC] bg-[#FFF9F0] hover:bg-[#FFF4DF] text-left space-y-1 cursor-pointer"
            >
              <p className="text-sm font-bold text-[#2B2118]">Đọc thành tiếng theo bài</p>
              <p className="text-xs text-[#6E5F51]">Mở trực tiếp bài đọc &amp; audio trong giáo trình</p>
            </button>
          </div>
        </ScrollCard>

        <ScrollCard className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-serif-vn text-base font-extrabold text-[#2B2118]">
              03 · Luyện Đọc (阅读)
            </h3>
            <span className="text-xs font-bold text-[#1E5B3A]">{grammarLessonCount} bài ngữ pháp</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setSubView('stories')}
              className="p-3.5 rounded-2xl border border-[#EADFCC] bg-[#FFF9F0] hover:bg-[#FFF4DF] text-left space-y-1 cursor-pointer"
            >
              <p className="text-sm font-bold text-[#2B2118]">Kho truyện phân cấp HSK 1–6</p>
              <p className="text-xs text-[#6E5F51]">Đọc theo chương, bật/tắt Pinyin, lưu từ SRS</p>
            </button>
            <button
              type="button"
              onClick={() => onLaunchGame('cloze_speed')}
              className="p-3.5 rounded-2xl border border-[#EADFCC] bg-[#FFF9F0] hover:bg-[#FFF4DF] text-left space-y-1 cursor-pointer"
            >
              <p className="text-sm font-bold text-[#2B2118]">Đục lỗ lượng từ &amp; ngữ pháp</p>
              <p className="text-xs text-[#6E5F51]">Chọn nhanh từ còn thiếu đúng ngữ cảnh HSK</p>
            </button>
          </div>
        </ScrollCard>

        <ScrollCard className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-serif-vn text-base font-extrabold text-[#2B2118]">
              04 · Luyện Viết (书写)
            </h3>
            <span className="text-xs font-bold text-[#C8282E]">Bút thuận &amp; Đặt câu</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setSubView('writing')}
              className="p-3.5 rounded-2xl border border-[#EADFCC] bg-[#FFF9F0] hover:bg-[#FFF4DF] text-left space-y-1 cursor-pointer"
            >
              <p className="text-sm font-bold text-[#2B2118]">Viết câu ngắn theo từ gợi ý</p>
              <p className="text-xs text-[#6E5F51]">Tự đặt câu tiếng Trung với kiểm tra từ vựng</p>
            </button>
            <button
              type="button"
              onClick={() => onLaunchGame('hanzi_stroke')}
              className="p-3.5 rounded-2xl border border-[#EADFCC] bg-[#FFF9F0] hover:bg-[#FFF4DF] text-left space-y-1 cursor-pointer"
            >
              <p className="text-sm font-bold text-[#2B2118]">Tập viết nét chữ Hán</p>
              <p className="text-xs text-[#6E5F51]">Thực hành bút thuận từ đơn và từ ghép 2 chữ</p>
            </button>
          </div>
        </ScrollCard>
      </div>

      {/* 6. Banner chuyển sang Kho Trò Chơi */}
      <ScrollCard className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#FFF4DF]/75">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#C8282E]">
            <Gamepad2 className="w-4 h-4" />
            <span>Khu vực giải trí &amp; phản xạ</span>
          </div>
          <h3 className="font-serif-vn text-lg font-extrabold text-[#2B2118]">
            Muốn ôn từ vựng qua trò chơi tương tác?
          </h3>
          <p className="text-xs sm:text-sm text-[#6E5F51]">
            Gõ Pinyin bắn chữ, Nối cặp siêu tốc, Đoán từ Hán 6 lượt, Sơ đồ từ ghép và Đấu trường 1v1 đang sẵn sàng.
          </p>
        </div>
        <button
          type="button"
          data-testid="practice-goto-games"
          onClick={() => onLaunchGame()}
          className="min-h-[44px] px-5 py-2.5 rounded-full bg-[#C8282E] hover:bg-[#A91E23] text-white text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Gamepad2 className="w-4 h-4" />
          <span>Mở Kho Trò Chơi</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </ScrollCard>

      {/* 7. Cẩm nang luyện thi HSK */}
      <ScrollCard className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-serif-vn text-lg sm:text-xl font-extrabold text-[#2B2118]">
              Cẩm nang luyện thi HSK
            </h2>
            <p className="text-xs text-[#6E5F51]">
              Mẹo làm bài thi Nghe, Đọc, Nói, Viết giúp tối ưu điểm số thực chiến.
            </p>
          </div>
          <span className="text-xs font-bold text-[#1E5B3A] inline-flex items-center gap-1">
            <MessageSquare className="w-4 h-4" />
            <span>{HSK_STUDY_GUIDES.length} bài hướng dẫn</span>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {HSK_STUDY_GUIDES.map((guide) => (
            <button
              key={guide.id}
              type="button"
              data-testid={`study-guide-${guide.id}`}
              onClick={() => setActiveGuide(guide)}
              className="text-left p-4 rounded-2xl border border-[#EADFCC] bg-[#FFFDF9] hover:bg-[#FFF4DF]/60 hover:border-[#F6C453] transition-colors flex flex-col justify-between gap-3 card-lift cursor-pointer"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-[#1E5B3A]">Kỹ năng {guide.category}</span>
                  <span className="text-[#6E5F51]">{guide.readTime}</span>
                </div>
                <h3 className="font-serif-vn text-sm font-extrabold text-[#2B2118] leading-snug">
                  {guide.title}
                </h3>
                <p className="text-xs text-[#6E5F51] line-clamp-3 leading-relaxed">
                  {guide.summary}
                </p>
              </div>
              <span className="text-xs font-bold text-[#C8282E] inline-flex items-center gap-1">
                <span>Xem chi tiết</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>
          ))}
        </div>
      </ScrollCard>

      {/* Modal đọc Cẩm nang */}
      {activeGuide && (
        <div
          className="fixed inset-0 z-50 bg-[#2B2118]/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={activeGuide.title}
        >
          <div className="bg-white rounded-3xl border border-[#EADFCC] max-w-xl w-full max-h-[85dvh] overflow-y-auto p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <span className="text-xs font-bold text-[#1E5B3A]">
                  Kỹ năng {activeGuide.category} · {activeGuide.readTime}
                </span>
                <h3 className="font-serif-vn text-xl font-extrabold text-[#2B2118]">
                  {activeGuide.title}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Đóng cẩm nang"
                onClick={() => setActiveGuide(null)}
                className="w-9 h-9 rounded-full border border-[#EADFCC] bg-[#FFF9F0] hover:bg-[#FFF4DF] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#FFF4DF] border border-[#EADFCC] space-y-1.5">
              <p className="text-xs font-bold text-[#C8282E]">Điểm cần nhớ</p>
              <ul className="space-y-1 text-xs text-[#2B2118] list-disc pl-4">
                {activeGuide.highlights.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="space-y-3">
              {activeGuide.steps.map((step) => (
                <div key={step.heading} className="space-y-1">
                  <h4 className="text-sm font-bold text-[#2B2118]">{step.heading}</h4>
                  <p className="text-xs sm:text-sm text-[#6E5F51] leading-relaxed">{step.body}</p>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-[#EADFCC] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  const category = activeGuide.category;
                  setActiveGuide(null);
                  if (category === 'Nghe') setSubView('dictation');
                  else if (category === 'Nói') setSubView('speaking');
                  else if (category === 'Đọc') setSubView('stories');
                  else setSubView('writing');
                }}
                className="min-h-[42px] px-5 py-2 rounded-full bg-[#1E5B3A] hover:bg-[#17462C] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>Thực hành kỹ năng {activeGuide.category} ngay</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
