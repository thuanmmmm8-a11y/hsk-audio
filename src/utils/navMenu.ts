import { isLevelExamPassed } from '../config/cultivation';
import type { Lesson, SrsProgress, TestResult, VocabWord } from '../types/hsk';
import { getDueWords, getMasteredWordCount, getMistakeWords } from './srs';

export interface TopNavStats {
  publishedLessonCount: number;
  selectedLevelLessonCount: number;
  publishedWordCount: number;
  masteredWordCount: number;
  grammarLessonCount: number;
  readingLessonCount: number;
  dueWordCount: number;
  mistakeWordCount: number;
  sentenceExerciseCount: number;
  passedExamCount: number;
  totalTestCount: number;
}

export interface TopNavStatsInput {
  lessons: Lesson[];
  words: VocabWord[];
  srsMap: Record<string, SrsProgress>;
  testResults: TestResult[];
  selectedLevel: number;
  nowMs?: number;
}

export function buildTopNavStats({
  lessons,
  words,
  srsMap,
  testResults,
  selectedLevel,
  nowMs = Date.now(),
}: TopNavStatsInput): TopNavStats {
  const publishedLessons = lessons.filter((l) => l.isPublished);
  const publishedWords = words.filter((w) => w.isPublished);

  const selectedLevelLessonCount = publishedLessons.filter(
    (l) => l.hskLevel === selectedLevel,
  ).length;
  const grammarLessonCount = publishedLessons.filter((l) => l.grammars.length > 0).length;
  const readingLessonCount = publishedLessons.filter(
    (l) => l.readingHanzi.trim().length > 0,
  ).length;
  const sentenceExerciseCount = publishedWords.filter(
    (w) => w.exampleHanzi.trim().length > 0,
  ).length;

  const passedExamCount = testResults.filter((tr) =>
    tr.testType === 'level'
      ? isLevelExamPassed(tr.correctCount, tr.totalQuestions)
      : tr.score >= 70,
  ).length;

  return {
    publishedLessonCount: publishedLessons.length,
    selectedLevelLessonCount,
    publishedWordCount: publishedWords.length,
    masteredWordCount: getMasteredWordCount(srsMap),
    grammarLessonCount,
    readingLessonCount,
    dueWordCount: getDueWords(words, srsMap, nowMs).length,
    mistakeWordCount: getMistakeWords(words, srsMap).length,
    sentenceExerciseCount,
    passedExamCount,
    totalTestCount: testResults.length,
  };
}

export interface MenuDescriptions {
  hskLessons: string;
  vocab: string;
  grammar: string;
  reading: string;
  practiceHub: string;
  stories: string;
  reviewToday: string;
  exam: string;
  sentence: string;
  mistakes: string;
  games: string;
}

export function buildMenuDescriptions(
  stats: TopNavStats,
  selectedLevel: number,
  storyCount = 8,
  gameCount = 8,
): MenuDescriptions {
  return {
    hskLessons: `Bài học: ${stats.publishedLessonCount} bài · Đang chọn HSK ${selectedLevel}`,
    vocab: `Từ vựng: ${stats.publishedWordCount} từ · Đã thuộc ${stats.masteredWordCount} từ`,
    grammar: `Ngữ pháp: ${stats.grammarLessonCount} bài · Cấu trúc & ví dụ`,
    reading: `Bài đọc: ${stats.readingLessonCount} bài · Pinyin & phát âm`,
    practiceHub: `Luyện 4 kỹ năng: Nghe · Nói · Đọc · Viết chuẩn HSK`,
    stories: `Kho truyện: ${storyCount} truyện phân cấp HSK 1–6 có Audio`,
    reviewToday: `Ôn hôm nay: ${stats.dueWordCount} từ đến hạn SRS`,
    exam:
      stats.totalTestCount > 0
        ? `Kiểm tra: ${stats.passedExamCount}/${stats.totalTestCount} lượt đạt`
        : `Kiểm tra: Đề tổng hợp & Mini Test`,
    sentence: `Ghép câu: ${stats.sentenceExerciseCount} mẫu câu thực hành`,
    mistakes: `Sổ từ sai: ${stats.mistakeWordCount} từ cần ôn lại`,
    games: `Kho trò chơi: ${gameCount} trò chơi phản xạ, viết chữ & đấu 1v1`,
  };
}
