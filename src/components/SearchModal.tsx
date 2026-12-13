import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, ChevronRight, Search, Sparkles, Volume2, X } from 'lucide-react';
import type { HskLevelConfig, Lesson, VocabWord } from '../types/hsk';
import { isPinyinEnabledForLevel } from '../config/hskSettings';
import { searchCurriculum } from '../utils/searchCurriculum';

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  lessons: Lesson[];
  words: VocabWord[];
  hskConfigs: Record<number, HskLevelConfig>;
  onSelectLesson: (lesson: Lesson) => void;
  onSelectWord: (word: VocabWord) => void;
  onSelectGrammar?: (lesson: Lesson, grammarIndex: number) => void;
}

export const SearchModal: React.FC<SearchModalProps> = ({
  isOpen,
  onClose,
  lessons,
  words,
  hskConfigs,
  onSelectLesson,
  onSelectWord,
  onSelectGrammar,
}) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  const results = useMemo(
    () => searchCurriculum(query, lessons, words, 8),
    [query, lessons, words],
  );

  if (!isOpen) return null;

  const hasAny =
    results.lessons.length > 0 || results.words.length > 0 || results.grammars.length > 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tìm kiếm từ vựng, ngữ pháp và bài học"
      data-testid="search-modal"
      className="fixed inset-0 z-50 bg-[#2B2118]/45 flex items-start justify-center p-4 pt-16 sm:pt-20"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white rounded-3xl border border-[#EADFCC] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-3 sm:p-4 border-b border-[#EADFCC] flex items-center gap-3">
          <Search className="w-5 h-5 text-[#1E5B3A] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm từ vựng, điểm ngữ pháp, chữ Hán, Pinyin hoặc bài học..."
            className="flex-1 min-w-0 bg-transparent text-sm sm:text-base text-[#2B2118] placeholder:text-[#8C8275] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng tìm kiếm"
            className="w-9 h-9 rounded-xl bg-[#FFF9F0] text-[#6E5F51] hover:text-[#2B2118] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[65dvh] overflow-y-auto p-4 space-y-5">
          {!hasAny ? (
            <div className="py-10 text-center space-y-1">
              <p className="text-sm font-semibold text-[#2B2118]">
                Không tìm thấy kết quả phù hợp
              </p>
              <p className="text-xs text-[#6E5F51]">
                Thử nhập chữ Hán (ví dụ: 你好), Pinyin, điểm ngữ pháp hoặc nghĩa tiếng Việt.
              </p>
            </div>
          ) : (
            <>
              {results.words.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#6E5F51] px-1">
                    Từ vựng ({results.words.length})
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {results.words.map((word) => (
                      <button
                        key={word.id}
                        type="button"
                        onClick={() => {
                          onSelectWord(word);
                          onClose();
                        }}
                        className="w-full text-left p-3 rounded-2xl border border-[#EADFCC] bg-white hover:bg-[#FFF3E0] hover:border-[#EED8B4] flex items-center justify-between gap-3 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-[#FFF9F0] border border-[#EADFCC] text-[#C8282E] flex items-center justify-center shrink-0">
                            <Volume2 className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-baseline gap-2">
                              <span className="font-hanzi text-lg font-bold text-[#2B2118]">
                                {word.hanzi}
                              </span>
                              {isPinyinEnabledForLevel(word.hskLevel, hskConfigs) && (
                                <span className="font-mono-num text-xs text-[#C8282E] truncate">
                                  {word.pinyin}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[#6E5F51] truncate">
                              HSK {word.hskLevel} · {word.meaning}
                            </p>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[#6E5F51] shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.grammars.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#6E5F51] px-1">
                    Điểm ngữ pháp ({results.grammars.length})
                  </p>
                  <div className="space-y-1.5">
                    {results.grammars.map((hit) => (
                      <button
                        key={`${hit.lesson.id}-${hit.grammar.id || hit.index}`}
                        type="button"
                        onClick={() => {
                          if (onSelectGrammar) {
                            onSelectGrammar(hit.lesson, hit.index);
                          } else {
                            onSelectLesson(hit.lesson);
                          }
                          onClose();
                        }}
                        className="w-full text-left p-3 rounded-2xl border border-[#EADFCC] bg-[#FFF9F0]/60 hover:bg-[#FFF3E0] hover:border-[#EED8B4] flex items-center justify-between gap-3 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-white border border-[#EADFCC] text-[#8E5B24] flex items-center justify-center shrink-0">
                            <Sparkles className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-[#2B2118] truncate">
                              {hit.grammar.title}
                            </p>
                            <p className="text-xs text-[#6E5F51] truncate">
                              HSK {hit.lesson.hskLevel} · Bài {hit.lesson.order}
                              {hit.grammar.structure ? ` · ${hit.grammar.structure}` : ''}
                            </p>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[#6E5F51] shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.lessons.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#6E5F51] px-1">
                    Bài học ({results.lessons.length})
                  </p>
                  <div className="space-y-1.5">
                    {results.lessons.map((lesson) => (
                      <button
                        key={lesson.id}
                        type="button"
                        onClick={() => {
                          onSelectLesson(lesson);
                          onClose();
                        }}
                        className="w-full text-left p-3 rounded-2xl border border-[#EADFCC] bg-[#FFF9F0]/60 hover:bg-[#FFF3E0] hover:border-[#EED8B4] flex items-center justify-between gap-3 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-white border border-[#EADFCC] text-[#1E5B3A] flex items-center justify-center shrink-0">
                            <BookOpen className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-[#2B2118] truncate">
                              HSK {lesson.hskLevel} · Bài {lesson.order}: {lesson.title}
                            </p>
                            <p className="text-xs text-[#6E5F51] truncate">
                              {lesson.description}
                            </p>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[#6E5F51] shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
