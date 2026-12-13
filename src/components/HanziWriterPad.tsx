import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import HanziWriter from 'hanzi-writer';
import { CheckCircle2, Eye, EyeOff, PenTool, Play, RotateCcw } from 'lucide-react';
import { ScrollCard } from './XianxiaDecor';
import {
  areAllCharsCompleted,
  extractHanziChars,
  getPadBoxSize,
  getPadBoxSizeClass,
  getPadPadding,
  getPadStrokeWidth,
} from '../utils/hanziChars';

interface HanziWriterPadProps {
  hanzi: string;
  pinyin?: string;
  meaning?: string;
  showPinyin?: boolean;
  onCompleteChar?: () => void;
  onCompleteWord?: () => void;
}

export const HanziWriterPad: React.FC<HanziWriterPadProps> = ({
  hanzi,
  pinyin,
  meaning,
  showPinyin = true,
  onCompleteChar,
  onCompleteWord,
}) => {
  const chars = useMemo(() => extractHanziChars(hanzi), [hanzi]);

  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 640px)').matches : true,
  );
  const [mode, setMode] = useState<'view' | 'quiz'>('view');
  const [showOutline, setShowOutline] = useState(true);
  const [mistakes, setMistakes] = useState(0);
  const [completedChars, setCompletedChars] = useState<Record<number, boolean>>({});
  const [loadErrors, setLoadErrors] = useState<Record<number, boolean>>({});
  const [resetNonce, setResetNonce] = useState(0);
  const [statusText, setStatusText] = useState(
    'Nhấn "Xem thứ tự nét" hoặc "Tập viết chấm nét" để bắt đầu.',
  );

  const containerRefs = useRef<(HTMLDivElement | null)[]>([]);
  const writerRefs = useRef<(HanziWriter | null)[]>([]);
  const onCompleteCharRef = useRef(onCompleteChar);
  const onCompleteWordRef = useRef(onCompleteWord);
  const wordRewardedRef = useRef(false);
  const animationRunRef = useRef(0);

  useEffect(() => {
    onCompleteCharRef.current = onCompleteChar;
    onCompleteWordRef.current = onCompleteWord;
  }, [onCompleteChar, onCompleteWord]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const mq = window.matchMedia('(min-width: 640px)');
    const handleChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    setIsDesktop(mq.matches);
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  const boxSize = getPadBoxSize(chars.length, isDesktop);
  const boxSizeClass = getPadBoxSizeClass(chars.length);

  useEffect(() => {
    animationRunRef.current += 1;
    wordRewardedRef.current = false;
    setCompletedChars({});
    setLoadErrors({});
    setMistakes(0);
    setMode('view');
    setStatusText('Nhấn "Xem thứ tự nét" hoặc "Tập viết chấm nét" để bắt đầu.');
  }, [hanzi]);

  const animateSequence = useCallback(
    (startIndex = 0) => {
      const runId = ++animationRunRef.current;
      const playStep = (idx: number) => {
        if (animationRunRef.current !== runId) return;
        if (idx >= chars.length) {
          setStatusText(`Đã phát xong thứ tự nét cho "${hanzi}".`);
          return;
        }
        const ch = chars[idx];
        const writer = writerRefs.current[idx];
        if (!writer) {
          playStep(idx + 1);
          return;
        }
        setStatusText(
          chars.length > 1
            ? `Đang mô phỏng thứ tự nét chữ "${ch}" (${idx + 1}/${chars.length})...`
            : `Đang mô phỏng thứ tự nét chữ "${ch}"...`,
        );
        writer.animateCharacter({
          onComplete: () => {
            if (animationRunRef.current !== runId) return;
            playStep(idx + 1);
          },
        });
      };
      playStep(startIndex);
    },
    [chars, hanzi],
  );

  useEffect(() => {
    let cancelled = false;
    const runId = ++animationRunRef.current;
    writerRefs.current = [];
    setLoadErrors({});

    const padding = getPadPadding(boxSize);
    const drawingWidth = getPadStrokeWidth(boxSize);

    chars.forEach((ch, idx) => {
      const el = containerRefs.current[idx];
      if (!el) return;
      el.innerHTML = '';

      try {
        const writer = HanziWriter.create(el, ch, {
          width: boxSize,
          height: boxSize,
          padding,
          showOutline,
          strokeAnimationSpeed: 1,
          delayBetweenStrokes: 240,
          strokeColor: '#2B2118',
          radicalColor: '#C8282E',
          outlineColor: '#D8CCB8',
          drawingColor: '#C8282E',
          drawingWidth,
          showHintAfterMisses: 2,
          highlightOnComplete: true,
          onLoadCharDataError: () => {
            if (cancelled) return;
            setLoadErrors((prev) => ({ ...prev, [idx]: true }));
            setStatusText('Chưa tải được dữ liệu nét viết từ mạng cho chữ này.');
          },
        });
        writerRefs.current[idx] = writer;

        if (mode === 'quiz') {
          writer.quiz({
            onMistake: () => {
              if (cancelled) return;
              setMistakes((m) => m + 1);
              setStatusText('Sai nét! Hãy quan sát gợi ý nhấp nháy và viết lại.');
            },
            onComplete: (summary) => {
              if (cancelled) return;
              onCompleteCharRef.current?.();
              setCompletedChars((prev) => {
                const next = { ...prev, [idx]: true };
                const allDone = areAllCharsCompleted(next, chars.length);
                if (allDone) {
                  setStatusText(
                    chars.length > 1
                      ? `Hoàn thành trọn vẹn từ "${hanzi}" (${summary.totalMistakes} lỗi ở chữ cuối). +1 điểm!`
                      : `Hoàn thành chữ "${ch}" (${summary.totalMistakes} lỗi). +1 điểm!`,
                  );
                  if (!wordRewardedRef.current) {
                    wordRewardedRef.current = true;
                    onCompleteWordRef.current?.();
                  }
                } else {
                  const doneCount = chars.filter((_, i) => Boolean(next[i])).length;
                  setStatusText(
                    `Hoàn thành chữ "${ch}" (${doneCount}/${chars.length}). Hãy viết tiếp ô còn lại!`,
                  );
                }
                return next;
              });
            },
          });
        }
      } catch {
        setLoadErrors((prev) => ({ ...prev, [idx]: true }));
      }
    });

    if (mode === 'quiz') {
      setMistakes(0);
      setStatusText(
        chars.length > 1
          ? `Hãy viết lần lượt cả ${chars.length} ô chữ cho từ "${hanzi}".`
          : `Hãy viết từng nét cho chữ "${chars[0]}" trên ô giấy.`,
      );
    }

    return () => {
      cancelled = true;
      if (animationRunRef.current === runId) {
        animationRunRef.current += 1;
      }
      chars.forEach((_, idx) => {
        const el = containerRefs.current[idx];
        if (el) el.innerHTML = '';
        writerRefs.current[idx] = null;
      });
    };
  }, [chars, hanzi, mode, showOutline, boxSize, resetNonce]);

  const handleAnimate = () => {
    if (mode !== 'view') {
      setMode('view');
      setTimeout(() => animateSequence(0), 80);
    } else {
      animateSequence(0);
    }
  };

  const handleStartQuiz = () => {
    animationRunRef.current += 1;
    wordRewardedRef.current = false;
    setCompletedChars({});
    setMistakes(0);
    setMode('quiz');
  };

  const handleReset = () => {
    wordRewardedRef.current = false;
    setCompletedChars({});
    setMistakes(0);
    if (mode === 'quiz') {
      setResetNonce((n) => n + 1);
    } else {
      animateSequence(0);
    }
  };

  return (
    <ScrollCard
      className="p-4 sm:p-5 space-y-4"
      data-testid="hanzi-writer-pad"
      data-mode={mode}
      data-char-count={chars.length}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-baseline gap-2.5">
            <span className="font-hanzi text-3xl font-bold text-[#2B2118]">{hanzi}</span>
            {showPinyin && pinyin && (
              <span className="font-mono-num text-sm font-semibold text-[#C8282E]">{pinyin}</span>
            )}
          </div>
          {meaning && <p className="text-sm text-[#6E5F51] font-medium mt-0.5">{meaning}</p>}
        </div>

        {chars.length > 1 && (
          <p className="text-xs font-semibold text-[#6E5F51] bg-[#FFF3E0] border border-[#EADFCC] rounded-xl px-2.5 py-1.5">
            Từ ghép {chars.length} chữ · Viết liền {chars.length} ô
          </p>
        )}
      </div>

      {/* Multi-box Mi-Zi-Ge rice-paper grid: renders 1 box per character side-by-side */}
      <div className="flex flex-col items-center gap-3">
        <div
          className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 w-full"
          aria-label={`Khung tập viết cho ${hanzi}`}
        >
          {chars.map((ch, idx) => (
            <div
              key={`${hanzi}-${ch}-${idx}`}
              className={`relative ${boxSizeClass} rounded-2xl border-2 border-[#EADFCC] bg-[#FFF9F0] overflow-hidden touch-none select-none shadow-inner shrink-0`}
              data-testid="hanzi-writer-canvas"
              data-char={ch}
              data-char-index={idx}
              data-completed={completedChars[idx] ? 'true' : 'false'}
            >
              <svg
                viewBox="0 0 240 240"
                className="absolute inset-0 w-full h-full pointer-events-none"
                aria-hidden="true"
              >
                <line x1="120" y1="0" x2="120" y2="240" stroke="#D8CCB8" strokeDasharray="5 5" strokeWidth="1.2" />
                <line x1="0" y1="120" x2="240" y2="120" stroke="#D8CCB8" strokeDasharray="5 5" strokeWidth="1.2" />
                <line x1="0" y1="0" x2="240" y2="240" stroke="#EADFCC" strokeDasharray="4 4" strokeWidth="1" />
                <line x1="240" y1="0" x2="0" y2="240" stroke="#EADFCC" strokeDasharray="4 4" strokeWidth="1" />
              </svg>

              <div
                ref={(el) => {
                  containerRefs.current[idx] = el;
                }}
                className={`relative z-10 ${boxSizeClass}`}
              />

              {completedChars[idx] && (
                <div
                  className="absolute top-1.5 right-1.5 z-20 flex items-center justify-center w-6 h-6 rounded-full bg-[#1E5B3A] text-white shadow-sm pointer-events-none"
                  aria-label={`Đã hoàn thành chữ ${ch}`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                </div>
              )}

              {loadErrors[idx] && (
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center p-3 text-center bg-[#FFF9F0]/92">
                  <span className="font-hanzi text-5xl text-[#C8B9A2] mb-1.5">{ch}</span>
                  <p className="text-[11px] text-[#6E5F51]">Không có kết nối dữ liệu nét viết.</p>
                </div>
              )}
            </div>
          ))}
        </div>

        <p className="text-xs sm:text-sm text-center text-[#6E5F51] min-h-[20px]">
          {statusText}
          {mode === 'quiz' && (
            <span className="ml-2 font-mono-num text-[#6E5F51]">· Lỗi: {mistakes}</span>
          )}
        </p>
      </div>

      {/* Touch-friendly controls */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <button
          type="button"
          onClick={handleAnimate}
          className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border transition-colors ${
            mode === 'view'
              ? 'bg-[#2B2118] text-white border-[#2B2118]'
              : 'bg-[#FFF9F0] text-[#2B2118] border-[#EADFCC] hover:bg-[#FFF3E0]'
          }`}
        >
          <Play className="w-4 h-4 shrink-0" />
          <span className="whitespace-nowrap">Xem thứ tự nét</span>
        </button>

        <button
          type="button"
          onClick={handleStartQuiz}
          className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border transition-colors ${
            mode === 'quiz'
              ? 'bg-[#C8282E] text-white border-[#C8282E]'
              : 'bg-[#FFF9F0] text-[#2B2118] border-[#EADFCC] hover:bg-[#FFF3E0]'
          }`}
        >
          <PenTool className="w-4 h-4 shrink-0" />
          <span className="whitespace-nowrap">Tập viết chấm nét</span>
        </button>

        <button
          type="button"
          onClick={() => setShowOutline((v) => !v)}
          className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 bg-[#FFF9F0] text-[#2B2118] border border-[#EADFCC] hover:bg-[#FFF3E0] transition-colors"
        >
          {showOutline ? <EyeOff className="w-4 h-4 shrink-0" /> : <Eye className="w-4 h-4 shrink-0" />}
          <span className="whitespace-nowrap">{showOutline ? 'Ẩn nét mờ' : 'Hiện nét mờ'}</span>
        </button>

        <button
          type="button"
          onClick={handleReset}
          className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 bg-[#FFF9F0] text-[#2B2118] border border-[#EADFCC] hover:bg-[#FFF3E0] transition-colors"
        >
          <RotateCcw className="w-4 h-4 shrink-0" />
          <span className="whitespace-nowrap">Viết lại</span>
        </button>
      </div>
    </ScrollCard>
  );
};
