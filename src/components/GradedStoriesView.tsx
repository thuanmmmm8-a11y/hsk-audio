import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Play,
  Volume2,
} from 'lucide-react';
import type { StoryVocabNote } from '../data/gradedStories';
import type { ManagedStory } from '../types/hsk';
import { speakChinese } from '../utils/speech';
import { playChimeSuccess } from '../utils/xianxiaAudio';
import { ScrollCard } from './XianxiaDecor';

interface GradedStoriesViewProps {
  stories?: ManagedStory[];
  initialLevel?: number | 'all';
  audioEnabled: boolean;
  onBack?: () => void;
  onCompleteChapter?: (storyTitle: string, points: number) => void;
  onSaveStoryVocab?: (note: StoryVocabNote, hskLevel: number) => boolean;
}

export const GradedStoriesView: React.FC<GradedStoriesViewProps> = ({
  stories,
  initialLevel = 'all',
  audioEnabled,
  onBack,
  onCompleteChapter,
  onSaveStoryVocab,
}) => {
  const [levelFilter, setLevelFilter] = useState<number | 'all'>(initialLevel);
  const [activeStoryId, setActiveStoryId] = useState<string | null>(null);
  const [activeChapterIdx, setActiveChapterIdx] = useState<number>(0);
  const [showPinyin, setShowPinyin] = useState<boolean>(true);
  const [showMeaning, setShowMeaning] = useState<boolean>(true);
  const [slowAudio, setSlowAudio] = useState<boolean>(false);
  const [playingIdx, setPlayingIdx] = useState<number | null>(null);
  const [savedVocabKeys, setSavedVocabKeys] = useState<Record<string, boolean>>({});
  const [completedStoryChapters, setCompletedStoryChapters] = useState<Record<string, boolean>>({});
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const publishedStories: ManagedStory[] = useMemo(() => {
    const source = stories ?? [];
    return source.filter((s) => s.isPublished !== false);
  }, [stories]);

  const filteredStories = useMemo(() => {
    if (levelFilter === 'all') return publishedStories;
    return publishedStories.filter((s) => s.hskLevel === levelFilter);
  }, [levelFilter, publishedStories]);

  const activeStory: ManagedStory | null = useMemo(
    () => publishedStories.find((s) => s.id === activeStoryId) || null,
    [activeStoryId, publishedStories],
  );

  const activeChapter = useMemo(() => {
    if (!activeStory) return null;
    return activeStory.chapters[activeChapterIdx] || activeStory.chapters[0] || null;
  }, [activeStory, activeChapterIdx]);

  const openStory = (story: ManagedStory) => {
    setActiveStoryId(story.id);
    setActiveChapterIdx(0);
    setPlayingIdx(null);
    setStatusMessage(null);
  };

  const handlePlaySentence = (text: string, idx: number) => {
    setPlayingIdx(idx);
    speakChinese(text, {
      slow: slowAudio,
      onEnd: () => {
        setPlayingIdx((prev) => (prev === idx ? null : prev));
      },
    });
  };

  const handlePlayFullChapter = () => {
    if (!activeChapter) return;
    const joined = activeChapter.sentences.map((s) => s.hanzi).join(' ');
    setPlayingIdx(-1);
    speakChinese(joined, {
      slow: slowAudio,
      onEnd: () => setPlayingIdx(null),
    });
  };

  const handleTapVocabNote = (note: StoryVocabNote) => {
    if (!activeStory) return;
    speakChinese(note.hanzi, { slow: slowAudio });
    const key = `${activeStory.id}:${note.hanzi}`;
    if (savedVocabKeys[key]) {
      setStatusMessage(`Đã lưu từ "${note.hanzi}" (${note.pinyin}) vào sổ ôn tập.`);
      return;
    }
    const saved = onSaveStoryVocab ? onSaveStoryVocab(note, activeStory.hskLevel) : true;
    if (saved) {
      setSavedVocabKeys((prev) => ({ ...prev, [key]: true }));
      playChimeSuccess(audioEnabled, 1);
      setStatusMessage(
        `Đã thêm "${note.hanzi}" (${note.pinyin} · ${note.meaning}) vào danh sách ôn tập SRS.`,
      );
    }
  };

  const handleMarkChapterDone = () => {
    if (!activeStory || !activeChapter) return;
    const chapterKey = `${activeStory.id}:${activeChapter.id}`;
    if (completedStoryChapters[chapterKey]) return;
    setCompletedStoryChapters((prev) => ({ ...prev, [chapterKey]: true }));
    playChimeSuccess(audioEnabled, 2);
    setStatusMessage(`Hoàn thành ${activeChapter.title} (+5 điểm luyện đọc).`);
    onCompleteChapter?.(`${activeStory.viTitle} · ${activeChapter.title}`, 5);
  };

  if (activeStory && activeChapter) {
    const chapterKey = `${activeStory.id}:${activeChapter.id}`;
    const isChapterCompleted = Boolean(completedStoryChapters[chapterKey]);

    return (
      <div className="space-y-4" data-testid="graded-story-reader">
        <ScrollCard className="p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              data-testid="story-back-catalog"
              onClick={() => {
                setActiveStoryId(null);
                setPlayingIdx(null);
                setStatusMessage(null);
              }}
              className="min-h-[40px] px-3.5 py-2 rounded-full border border-[#EADFCC] bg-[#FFF9F0] hover:bg-[#FFF3E0] text-xs font-bold text-[#2B2118] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Quay lại kho truyện</span>
            </button>

            <span className="px-3 py-1 rounded-full bg-[#E3F2DC] text-xs font-bold text-[#1E5B3A]">
              HSK {activeStory.hskLevel} · {activeStory.topic} · {activeStory.readMinutes} phút đọc
            </span>
          </div>

          <div className="space-y-1">
            <p className="font-hanzi text-2xl sm:text-3xl font-bold text-[#2B2118]">
              {activeStory.hanziTitle}
            </p>
            <p className="text-sm font-semibold text-[#C8282E]">{activeStory.pinyinTitle}</p>
            <h2 className="font-serif-vn text-lg font-extrabold text-[#2B2118]">
              {activeStory.viTitle}
            </h2>
          </div>

          {activeStory.chapters.length > 1 && (
            <div className="flex items-center gap-2 flex-wrap pt-1">
              {activeStory.chapters.map((chap, idx) => (
                <button
                  key={chap.id}
                  type="button"
                  onClick={() => {
                    setActiveChapterIdx(idx);
                    setPlayingIdx(null);
                    setStatusMessage(null);
                  }}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-bold border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    idx === activeChapterIdx
                      ? 'bg-[#1E5B3A] border-[#1E5B3A] text-white'
                      : 'bg-white border-[#EADFCC] text-[#2B2118] hover:bg-[#FFF3E0]'
                  }`}
                >
                  {chap.title}
                </button>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#EADFCC]">
            <button
              type="button"
              data-testid="story-play-chapter"
              onClick={handlePlayFullChapter}
              className="min-h-[40px] px-4 py-2 rounded-full bg-[#C8282E] hover:bg-[#A91E23] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{playingIdx === -1 ? 'Đang phát chương...' : 'Nghe cả chương'}</span>
            </button>

            <button
              type="button"
              onClick={() => setSlowAudio((prev) => !prev)}
              className={`min-h-[40px] px-3.5 py-2 rounded-full border text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                slowAudio
                  ? 'bg-[#FFF3E0] border-[#F6C453] text-[#C8282E]'
                  : 'bg-white border-[#EADFCC] text-[#2B2118] hover:bg-[#FFF3E0]'
              }`}
            >
              Tốc độ: {slowAudio ? '0.6x Chậm' : '1.0x Chuẩn'}
            </button>

            <button
              type="button"
              data-testid="story-toggle-pinyin"
              onClick={() => setShowPinyin((prev) => !prev)}
              className={`min-h-[40px] px-3.5 py-2 rounded-full border text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                showPinyin
                  ? 'bg-[#E3F2DC] border-[#1E5B3A] text-[#1E5B3A]'
                  : 'bg-white border-[#EADFCC] text-[#6E5F51]'
              }`}
            >
              {showPinyin ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>Pinyin</span>
            </button>

            <button
              type="button"
              data-testid="story-toggle-meaning"
              onClick={() => setShowMeaning((prev) => !prev)}
              className={`min-h-[40px] px-3.5 py-2 rounded-full border text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                showMeaning
                  ? 'bg-[#E3F2DC] border-[#1E5B3A] text-[#1E5B3A]'
                  : 'bg-white border-[#EADFCC] text-[#6E5F51]'
              }`}
            >
              {showMeaning ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>Nghĩa tiếng Việt</span>
            </button>
          </div>
        </ScrollCard>

        <ScrollCard className="p-5 sm:p-6 space-y-3">
          <h3 className="font-serif-vn text-base font-extrabold text-[#2B2118]">
            {activeChapter.title}
          </h3>
          <div className="space-y-3">
            {activeChapter.sentences.map((sent, idx) => (
              <div
                key={idx}
                className={`p-4 rounded-2xl border transition-colors flex items-start justify-between gap-3 ${
                  playingIdx === idx
                    ? 'bg-[#FFF3E0] border-[#F6C453]'
                    : 'bg-[#FFFDF9] border-[#EADFCC]'
                }`}
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <p className="font-hanzi text-xl sm:text-2xl text-[#2B2118] leading-relaxed">
                    {sent.hanzi}
                  </p>
                  {showPinyin && (
                    <p className="text-sm font-semibold text-[#C8282E] leading-snug">
                      {sent.pinyin}
                    </p>
                  )}
                  {showMeaning && (
                    <p className="text-sm text-[#6E5F51] leading-relaxed">
                      {sent.meaning}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handlePlaySentence(sent.hanzi, idx)}
                  aria-label={`Nghe câu ${idx + 1}`}
                  className="w-10 h-10 rounded-full border border-[#EADFCC] bg-white hover:bg-[#E3F2DC] text-[#1E5B3A] flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="pt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#EADFCC]">
            <span className="text-xs text-[#6E5F51]">
              Bấm nghe từng câu hoặc hoàn thành chương để nhận điểm luyện đọc.
            </span>
            <button
              type="button"
              data-testid="story-complete-chapter"
              onClick={handleMarkChapterDone}
              disabled={isChapterCompleted}
              className={`min-h-[42px] px-4 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                isChapterCompleted
                  ? 'bg-[#E3F2DC] text-[#1E5B3A] border border-[#C3DFBA] cursor-default'
                  : 'bg-[#1E5B3A] hover:bg-[#17462C] text-white'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isChapterCompleted ? 'Đã hoàn thành chương' : 'Hoàn thành chương (+5 điểm)'}</span>
            </button>
          </div>
        </ScrollCard>

        <ScrollCard className="p-5 sm:p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-serif-vn text-base font-extrabold text-[#2B2118]">
              Từ vựng trọng tâm trong truyện
            </h3>
            <span className="text-xs text-[#6E5F51]">
              Chạm từ để nghe phát âm &amp; lưu vào ôn tập SRS
            </span>
          </div>

          {statusMessage && (
            <div className="p-3 rounded-2xl bg-[#E3F2DC] border border-[#C3DFBA] text-xs font-bold text-[#1E5B3A]">
              {statusMessage}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {activeStory.vocabNotes.map((note) => {
              const saved = Boolean(savedVocabKeys[`${activeStory.id}:${note.hanzi}`]);
              return (
                <button
                  key={note.hanzi}
                  type="button"
                  onClick={() => handleTapVocabNote(note)}
                  className={`text-left p-3.5 rounded-2xl border transition-colors cursor-pointer space-y-1 ${
                    saved
                      ? 'bg-[#E3F2DC] border-[#1E5B3A]'
                      : 'bg-[#FFFDF9] border-[#EADFCC] hover:bg-[#FFF3E0] hover:border-[#F6C453]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-hanzi text-xl font-bold text-[#2B2118]">{note.hanzi}</span>
                    <Volume2 className="w-3.5 h-3.5 text-[#1E5B3A] shrink-0" />
                  </div>
                  <p className="text-xs font-semibold text-[#C8282E]">{note.pinyin}</p>
                  <p className="text-xs text-[#6E5F51]">{note.meaning}</p>
                </button>
              );
            })}
          </div>
        </ScrollCard>
      </div>
    );
  }

  return (
    <div className="space-y-5" data-testid="graded-stories-catalog">
      <ScrollCard className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {onBack && (
            <button
              type="button"
              data-testid="stories-back-hub"
              onClick={onBack}
              className="min-h-[40px] px-3.5 py-2 rounded-full border border-[#EADFCC] bg-[#FFF9F0] hover:bg-[#FFF3E0] text-xs font-bold text-[#2B2118] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Quay lại Luyện 4 kỹ năng</span>
            </button>
          )}
          <span className="px-3 py-1 rounded-full bg-[#E3F2DC] text-xs font-bold text-[#1E5B3A] inline-flex items-center gap-1.5">
            <BookOpen className="w-4 h-4" />
            <span>Truyện Phân Cấp HSK 1–9 · Kèm Audio chuẩn</span>
          </span>
        </div>

        <div className="space-y-1.5">
          <h1 className="font-serif-vn text-2xl sm:text-3xl font-extrabold text-[#2B2118]">
            Kho Truyện Đọc Hiểu Phân Cấp HSK
          </h1>
          <p className="text-sm text-[#6E5F51] leading-relaxed max-w-3xl">
            Đọc truyện nhiều chương với Pinyin và nghĩa tiếng Việt bật/tắt linh hoạt, nghe phát âm từng câu hoặc cả đoạn và lưu từ vựng trọng tâm.
          </p>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setLevelFilter('all')}
            className={`min-h-[40px] px-4 rounded-full text-xs font-bold border whitespace-nowrap shrink-0 cursor-pointer ${
              levelFilter === 'all'
                ? 'bg-[#1E5B3A] border-[#1E5B3A] text-white'
                : 'bg-white border-[#EADFCC] text-[#2B2118] hover:bg-[#FFF3E0]'
            }`}
          >
            Tất cả ({publishedStories.length} truyện)
          </button>
          {[1, 2, 3, 4, 5, 6].map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setLevelFilter(lvl)}
              className={`min-h-[40px] px-3.5 rounded-full text-xs font-bold border whitespace-nowrap shrink-0 cursor-pointer ${
                levelFilter === lvl
                  ? 'bg-[#1E5B3A] border-[#1E5B3A] text-white'
                  : 'bg-white border-[#EADFCC] text-[#2B2118] hover:bg-[#FFF3E0]'
              }`}
            >
              HSK {lvl}
            </button>
          ))}
        </div>
      </ScrollCard>

      {filteredStories.length === 0 ? (
        <ScrollCard className="p-8 text-center text-sm text-[#6E5F51]">
          Chưa có truyện nào được xuất bản cho mục này.
        </ScrollCard>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredStories.map((story) => (
            <div
              key={story.id}
              data-testid={`story-card-${story.id}`}
              className="rounded-3xl bg-white border border-[#EADFCC] p-5 flex flex-col justify-between gap-4 hover:border-[#F6C453] transition-colors card-lift"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs font-bold">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#FCE8EC] text-[#C8282E]">
                    HSK {story.hskLevel} · {story.topic}
                  </span>
                  <span className="text-[#1E5B3A]">{story.vocabNotes.length} từ khóa</span>
                </div>

                <div className="space-y-1">
                  <p className="font-hanzi text-xl font-bold text-[#2B2118]">{story.hanziTitle}</p>
                  <p className="text-xs font-semibold text-[#C8282E]">{story.pinyinTitle}</p>
                  <h2 className="font-serif-vn text-base font-extrabold text-[#2B2118]">
                    {story.viTitle}
                  </h2>
                </div>

                <p className="text-xs sm:text-sm text-[#6E5F51] leading-relaxed">{story.summary}</p>
              </div>

              <div className="pt-3 border-t border-[#EADFCC] flex items-center justify-between gap-2">
                <span className="text-xs text-[#6E5F51] inline-flex items-center gap-2">
                  <span>{story.chapters.length} chương</span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {story.readMinutes} phút
                  </span>
                </span>
                <button
                  type="button"
                  data-testid={`read-story-${story.id}`}
                  onClick={() => openStory(story)}
                  className="min-h-[40px] px-4 py-2 rounded-full bg-[#1E5B3A] hover:bg-[#17462C] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Đọc ngay</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
