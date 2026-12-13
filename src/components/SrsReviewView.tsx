import React, { useMemo, useState } from 'react';
import { CheckCircle2, Eye, Gauge, Layers, RotateCcw, Volume2 } from 'lucide-react';
import { isPinyinEnabledForLevel } from '../config/hskSettings';
import type { HskLevelConfig, SrsProgress, SrsRating, VocabWord } from '../types/hsk';
import { getNeutralHskLevelLabel } from '../utils/dashboard';
import { calculateNextReview, getDueWords } from '../utils/srs';
import { speakChinese } from '../utils/speech';
import { ScrollCard } from './XianxiaDecor';

interface SrsReviewViewProps {
  words: VocabWord[];
  srsMap: Record<string, SrsProgress>;
  hskConfigs: Record<number, HskLevelConfig>;
  onRateWord: (word: VocabWord, rating: SrsRating) => void;
  onGoStudy: () => void;
}

export const SrsReviewView: React.FC<SrsReviewViewProps> = ({
  words,
  srsMap,
  hskConfigs,
  onRateWord,
  onGoStudy,
}) => {
  const [practiceAllMode, setPracticeAllMode] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [slowMode, setSlowMode] = useState(false);

  const dueItems = useMemo(() => getDueWords(words, srsMap, Date.now()), [words, srsMap]);

  const studiedItems = useMemo(() => {
    return words
      .filter((w) => Boolean(srsMap[w.id]))
      .map((w) => ({ word: w, srs: srsMap[w.id] }));
  }, [words, srsMap]);

  const activeQueue = practiceAllMode && dueItems.length === 0 ? studiedItems : dueItems;
  const current = activeQueue[0];
  const canShowPinyin = current
    ? isPinyinEnabledForLevel(current.word.hskLevel, hskConfigs)
    : true;

  const previewInterval = (rating: SrsRating): string => {
    if (!current) return '1 ngày';
    const next = calculateNextReview(current.srs, rating, Date.now());
    return `${next.interval} ngày`;
  };

  const handleRate = (rating: SrsRating) => {
    if (!current) return;
    setRevealed(false);
    onRateWord(current.word, rating);
    if (practiceAllMode && dueItems.length === 0) {
      setPracticeAllMode(false);
    }
  };

  return (
    <div className="space-y-5 max-w-2xl mx-auto">
      <ScrollCard className="p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#E3F2DC] border border-[#C3DFBA] text-[#1E5B3A] flex items-center justify-center shrink-0">
            <RotateCcw className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-serif-vn text-xl font-bold text-[#2B2118]">
              Ôn hôm nay <span className="text-xs font-sans font-normal text-[#6E5F51]">(Lặp lại ngắt quãng · SRS)</span>
            </h2>
            <p className="text-sm text-[#6E5F51] mt-0.5">
              Đến hạn hôm nay:{' '}
              <span className="font-mono-num font-bold text-[#C8282E]">{dueItems.length}</span> từ
              {' · '}Đã học:{' '}
              <span className="font-mono-num font-semibold text-[#2B2118]">{studiedItems.length}</span> từ
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setSlowMode((s) => !s)}
          className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
            slowMode
              ? 'bg-[#C8282E] border-[#C8282E] text-white'
              : 'bg-[#FFF9F0] border-[#EADFCC] text-[#2B2118] hover:bg-[#FFF3E0]'
          }`}
        >
          <Gauge className="w-4 h-4" />
          <span>{slowMode ? 'Đọc chậm (0.6x)' : 'Tốc độ thường'}</span>
        </button>
      </ScrollCard>

      {!current ? (
        <ScrollCard className="p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#E3F2DC] border border-[#C3DFBA] text-[#1E5B3A] flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="font-serif-vn text-lg font-bold text-[#2B2118]">
              {studiedItems.length === 0
                ? 'Chưa có từ nào trong lịch ôn SRS'
                : 'Bạn đã hoàn thành ôn tập hôm nay!'}
            </h3>
            <p className="text-sm text-[#6E5F51]">
              {studiedItems.length === 0
                ? 'Hãy vào một bài học và xác nhận từ mới hoặc làm bài tập để đưa từ vào lịch ôn ngắt quãng.'
                : 'Thuật toán SM-2 đã giãn khoảng cách ôn cho các từ bạn nhớ tốt.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={onGoStudy}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#C8282E] text-white text-sm font-semibold hover:bg-[#A91E23] cursor-pointer"
            >
              Quay lại chọn bài học
            </button>
            {studiedItems.length > 0 && (
              <button
                type="button"
                onClick={() => setPracticeAllMode(true)}
                className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#EADFCC] bg-[#FFF9F0] text-[#2B2118] text-sm font-semibold flex items-center gap-1.5 hover:bg-[#FFF3E0] cursor-pointer"
              >
                <Layers className="w-4 h-4" />
                <span>Ôn lại trước hạn</span>
              </button>
            )}
          </div>
        </ScrollCard>
      ) : (
        <ScrollCard className="p-6 space-y-6 bg-[#FFF9F0]">
          <div className="flex items-center justify-between text-xs text-[#6E5F51]">
            <span>
              {getNeutralHskLevelLabel(current.word.hskLevel)} · Đúng {current.srs.correctCount} · Sai{' '}
              {current.srs.wrongCount}
            </span>
            <span className="font-mono-num">Còn {activeQueue.length} từ</span>
          </div>

          <div className="py-6 text-center space-y-3">
            <p className="font-hanzi text-5xl sm:text-6xl font-bold text-[#2B2118]">
              {current.word.hanzi}
            </p>
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => speakChinese(current.word.hanzi, { slow: slowMode })}
                aria-label={`Nghe phát âm ${current.word.hanzi}`}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[#EADFCC] bg-white text-[#2B2118] text-xs font-semibold flex items-center gap-1.5 hover:bg-[#FFF3E0] cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
                <span>Nghe phát âm</span>
              </button>
            </div>
          </div>

          {!revealed ? (
            <button
              type="button"
              onClick={() => setRevealed(true)}
              className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#2B2118] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#423326] cursor-pointer"
            >
              <Eye className="w-4 h-4" />
              <span>{canShowPinyin ? 'Hiện nghĩa & Pinyin' : 'Hiện nghĩa'}</span>
            </button>
          ) : (
            <div className="space-y-5 pt-4 border-t border-[#EADFCC]">
              <div className="text-center space-y-1">
                {canShowPinyin && (
                  <p className="font-mono-num text-lg font-semibold text-[#C8282E]">
                    {current.word.pinyin}
                  </p>
                )}
                <p className="font-serif-vn text-xl font-bold text-[#2B2118]">
                  {current.word.meaning}
                </p>
                {current.word.exampleHanzi && (
                  <p className="text-base text-[#4A3A2C] pt-2 font-hanzi">
                    {current.word.exampleHanzi} — {current.word.exampleMeaning}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => handleRate('again')}
                  className="min-h-[54px] px-3 py-2 rounded-xl border border-[#F0C2CB] bg-[#FCE8EC] text-[#7A191D] text-xs font-semibold flex flex-col items-center justify-center hover:bg-[#F9D5DD] cursor-pointer"
                >
                  <span>Quên rồi</span>
                  <span className="font-mono-num text-[11px] text-[#A91E23]">1 ngày · +0</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRate('hard')}
                  className="min-h-[54px] px-3 py-2 rounded-xl border border-[#EADFCC] bg-[#FFF3E0] text-[#2B2118] text-xs font-semibold flex flex-col items-center justify-center hover:bg-[#FFE8C7] cursor-pointer"
                >
                  <span>Hơi khó</span>
                  <span className="font-mono-num text-[11px] text-[#6E5F51]">
                    {previewInterval('hard')} · +1 điểm
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRate('good')}
                  className="min-h-[54px] px-3 py-2 rounded-xl border border-[#C3DFBA] bg-[#E3F2DC] text-[#17462C] text-xs font-semibold flex flex-col items-center justify-center hover:bg-[#D2E8CA] cursor-pointer"
                >
                  <span>Nhớ tốt</span>
                  <span className="font-mono-num text-[11px] text-[#1E5B3A]">
                    {previewInterval('good')} · +1 điểm
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRate('easy')}
                  className="min-h-[54px] px-3 py-2 rounded-xl border border-[#1E5B3A] bg-[#1E5B3A] text-white text-xs font-semibold flex flex-col items-center justify-center hover:bg-[#17462C] cursor-pointer"
                >
                  <span>Rất dễ</span>
                  <span className="font-mono-num text-[11px] text-[#E3F2DC]">
                    {previewInterval('easy')} · +1 điểm
                  </span>
                </button>
              </div>
            </div>
          )}
        </ScrollCard>
      )}
    </div>
  );
};
