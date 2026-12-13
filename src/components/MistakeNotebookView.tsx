import React, { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, PenTool, Volume2 } from 'lucide-react';
import { isPinyinEnabledForLevel } from '../config/hskSettings';
import type { HskLevelConfig, SrsProgress, VocabWord } from '../types/hsk';
import { getNeutralHskLevelLabel } from '../utils/dashboard';
import { getMistakeWords } from '../utils/srs';
import { speakChinese } from '../utils/speech';
import { HanziWriterPad } from './HanziWriterPad';
import { ScrollCard } from './XianxiaDecor';

interface MistakeNotebookViewProps {
  words: VocabWord[];
  srsMap: Record<string, SrsProgress>;
  hskConfigs: Record<number, HskLevelConfig>;
  onResolveMistake: (word: VocabWord) => void;
  mistakeChallengeDone?: boolean;
  onCompleteMistakeChallenge?: () => void;
}

export const MistakeNotebookView: React.FC<MistakeNotebookViewProps> = ({
  words,
  srsMap,
  hskConfigs,
  onResolveMistake,
  mistakeChallengeDone = false,
  onCompleteMistakeChallenge,
}) => {
  const mistakes = useMemo(() => getMistakeWords(words, srsMap), [words, srsMap]);
  const [writingWord, setWritingWord] = useState<VocabWord | null>(null);
  const [levelFilter, setLevelFilter] = useState<number | 'all'>('all');

  const availableLevels = useMemo(
    () =>
      Array.from(new Set(mistakes.map((m) => m.word.hskLevel))).sort((a, b) => a - b),
    [mistakes],
  );

  const filteredMistakes = useMemo(() => {
    if (levelFilter === 'all') return mistakes;
    return mistakes.filter((m) => m.word.hskLevel === levelFilter);
  }, [mistakes, levelFilter]);

  return (
    <div className="space-y-4 max-w-3xl mx-auto">
      <ScrollCard className="p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FCE8EC] border border-[#F0C2CB] text-[#C8282E] flex items-center justify-center shrink-0">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-serif-vn text-xl font-bold text-[#2B2118]">
                Sổ từ sai <span className="text-xs font-sans font-normal text-[#6E5F51]">(Ôn lại từ hay nhầm)</span>
              </h2>
              <p className="text-sm text-[#6E5F51] mt-0.5">
                Tự động gom các từ từng làm sai khi luyện tập và kiểm tra ({mistakes.length} từ).
              </p>
            </div>
          </div>
        </div>

        {availableLevels.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#EADFCC]">
            <button
              type="button"
              onClick={() => setLevelFilter('all')}
              className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                levelFilter === 'all'
                  ? 'bg-[#C8282E] text-white border-[#C8282E]'
                  : 'bg-[#FFF9F0] text-[#6E5F51] border-[#EADFCC] hover:bg-[#FFF3E0]'
              }`}
            >
              Tất cả ({mistakes.length})
            </button>
            {availableLevels.map((lvl) => {
              const count = mistakes.filter((m) => m.word.hskLevel === lvl).length;
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setLevelFilter(lvl)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    levelFilter === lvl
                      ? 'bg-[#C8282E] text-white border-[#C8282E]'
                      : 'bg-[#FFF9F0] text-[#6E5F51] border-[#EADFCC] hover:bg-[#FFF3E0]'
                  }`}
                >
                  HSK {lvl} ({count})
                </button>
              );
            })}
          </div>
        )}
      </ScrollCard>

      {writingWord && (
        <div className="space-y-2">
          <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-white border border-[#EADFCC]">
            <p className="text-xs font-semibold text-[#2B2118]">
              Đang luyện viết từ sai: <span className="font-hanzi text-base text-[#C8282E]">{writingWord.hanzi}</span>
            </p>
            <button
              type="button"
              onClick={() => setWritingWord(null)}
              className="min-h-[38px] px-3 rounded-lg text-xs font-semibold text-[#2B2118] bg-[#FFF9F0] border border-[#EADFCC] hover:bg-[#FFF3E0] cursor-pointer"
            >
              Đóng khung viết
            </button>
          </div>
          <HanziWriterPad
            hanzi={writingWord.hanzi}
            pinyin={writingWord.pinyin}
            meaning={writingWord.meaning}
            showPinyin={isPinyinEnabledForLevel(writingWord.hskLevel, hskConfigs)}
          />
        </div>
      )}

      {mistakes.length === 0 ? (
        <ScrollCard className="p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#E3F2DC] border border-[#C3DFBA] text-[#1E5B3A] flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h3 className="font-serif-vn text-base font-bold text-[#2B2118]">
              Sổ từ sai đang trống
            </h3>
            <p className="text-sm text-[#6E5F51] max-w-md mx-auto">
              Khi bạn điền hoặc chọn nhầm đáp án trong Từ mới, Dịch, Ghép câu, Ôn tập SRS hoặc Bài kiểm tra, các từ đó sẽ tự động lưu tại đây để ôn kỹ hơn.
            </p>
          </div>

          {onCompleteMistakeChallenge && !mistakeChallengeDone && (
            <div className="pt-2">
              <button
                type="button"
                data-testid="mistake-confirm-clean-btn"
                onClick={onCompleteMistakeChallenge}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1E5B3A] text-white text-xs font-semibold hover:bg-[#17462C] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Xác nhận hoàn thành lượt Ôn từ sai hôm nay</span>
              </button>
            </div>
          )}
        </ScrollCard>
      ) : filteredMistakes.length === 0 ? (
        <ScrollCard className="p-6 text-center space-y-1.5">
          <p className="font-serif-vn text-sm font-bold text-[#2B2118]">
            Không có từ sai nào ở mục lọc này
          </p>
          <button
            type="button"
            onClick={() => setLevelFilter('all')}
            className="text-xs font-semibold text-[#C8282E] underline cursor-pointer"
          >
            Xem tất cả HSK
          </button>
        </ScrollCard>
      ) : (
        <ScrollCard className="p-2">
          <div className="divide-y divide-[#EADFCC] max-h-[460px] overflow-y-auto pr-1">
            {filteredMistakes.map(({ word, srs }) => (
              <div
                key={word.id}
                className="p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-baseline gap-2.5">
                    <span className="font-hanzi text-3xl font-bold text-[#2B2118]">
                      {word.hanzi}
                    </span>
                    {isPinyinEnabledForLevel(word.hskLevel, hskConfigs) && (
                      <span className="font-mono-num text-sm font-semibold text-[#C8282E]">
                        {word.pinyin}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-[#4A3A2C] font-medium">{word.meaning}</p>
                  <p className="text-xs text-[#6E5F51] font-mono-num">
                    Sai {srs.wrongCount} lần · Đúng {srs.correctCount} lần · {getNeutralHskLevelLabel(word.hskLevel)}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label={`Nghe từ ${word.hanzi}`}
                    onClick={() => speakChinese(word.hanzi)}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[#EADFCC] bg-[#FFF9F0] text-[#2B2118] hover:bg-[#FFF3E0] cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setWritingWord(word)}
                    className="min-h-[44px] px-3 rounded-xl border border-[#EADFCC] bg-[#FFF9F0] text-xs font-semibold text-[#2B2118] flex items-center gap-1.5 hover:bg-[#FFF3E0] cursor-pointer"
                  >
                    <PenTool className="w-4 h-4" />
                    <span>Tập viết</span>
                  </button>
                  <button
                    type="button"
                    data-testid={`mistake-resolve-${word.id}`}
                    onClick={() => {
                      setWritingWord((cur) => (cur?.id === word.id ? null : cur));
                      onResolveMistake(word);
                      onCompleteMistakeChallenge?.();
                    }}
                    className="min-h-[44px] px-3 rounded-xl bg-[#1E5B3A] text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-[#17462C] cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Đã nhớ (+1 điểm)</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </ScrollCard>
      )}
    </div>
  );
};
