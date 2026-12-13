import { resolveHighestRealmIndex, type RealmHonorTitle } from '../config/cultivation';
import type { Lesson, LessonProgress, VocabWord } from '../types/hsk';
import { getLessonCompletionPercent } from './srs';

export type HskBandId = '1-3' | '4-6' | '7-9';

export interface HskLevelBandConfig {
  id: HskBandId;
  title: string;
  subtitle: string;
  description: string;
  levels: readonly number[];
  defaultLevel: number;
}

export const HSK_LEVEL_BANDS: readonly HskLevelBandConfig[] = [
  {
    id: '1-3',
    title: 'HSK 1–3',
    subtitle: 'Sơ cấp',
    description: 'Nền tảng Pinyin, từ vựng và giao tiếp cơ bản hằng ngày',
    levels: [1, 2, 3],
    defaultLevel: 1,
  },
  {
    id: '4-6',
    title: 'HSK 4–6',
    subtitle: 'Trung cấp',
    description: 'Thảo luận đa chủ đề, đọc hiểu đoạn văn và công việc',
    levels: [4, 5, 6],
    defaultLevel: 4,
  },
  {
    id: '7-9',
    title: 'HSK 7–9',
    subtitle: 'Cao cấp',
    description: 'Học thuật chuyên sâu, diễn đạt tinh tế và biên phiên dịch',
    levels: [7, 8, 9],
    defaultLevel: 7,
  },
] as const;

export interface NeutralHskLevelMeta {
  id: number;
  label: string;
  tierGroup: string;
  subtitle: string;
  badgeCode: string;
}

export const HSK_LEVEL_METADATA: readonly NeutralHskLevelMeta[] = [
  {
    id: 1,
    label: 'Sơ cấp 1',
    tierGroup: 'Sơ cấp',
    subtitle: 'Nhập môn ngữ âm, từ vựng và mẫu câu giao tiếp HSK 3.0',
    badgeCode: '1',
  },
  {
    id: 2,
    label: 'Sơ cấp 2',
    tierGroup: 'Sơ cấp',
    subtitle: 'Giao tiếp sinh hoạt hằng ngày và cấu trúc câu đơn giản',
    badgeCode: '2',
  },
  {
    id: 3,
    label: 'Sơ cấp 3',
    tierGroup: 'Sơ cấp',
    subtitle: 'Trao đổi trong học tập, công việc và đời sống',
    badgeCode: '3',
  },
  {
    id: 4,
    label: 'Trung cấp 1',
    tierGroup: 'Trung cấp',
    subtitle: 'Thảo luận nhiều chủ đề đa dạng, diễn đạt mạch lạc',
    badgeCode: '4',
  },
  {
    id: 5,
    label: 'Trung cấp 2',
    tierGroup: 'Trung cấp',
    subtitle: 'Đọc báo chí, hiểu văn bản dài và diễn đạt chuyên sâu',
    badgeCode: '5',
  },
  {
    id: 6,
    label: 'Trung cấp 3',
    tierGroup: 'Trung cấp',
    subtitle: 'Thành thạo giao tiếp học thuật và môi trường làm việc',
    badgeCode: '6',
  },
  {
    id: 7,
    label: 'Cao cấp 1',
    tierGroup: 'Cao cấp',
    subtitle: 'Cao cấp I · Diễn đạt tinh tế, nắm chắc sắc thái từ vựng',
    badgeCode: '7',
  },
  {
    id: 8,
    label: 'Cao cấp 2',
    tierGroup: 'Cao cấp',
    subtitle: 'Cao cấp II · Đọc hiểu và biên phiên dịch chuyên đề',
    badgeCode: '8',
  },
  {
    id: 9,
    label: 'Cao cấp 3',
    tierGroup: 'Cao cấp',
    subtitle: 'Cao cấp III · Sử dụng tiếng Trung toàn diện ở trình độ cao',
    badgeCode: '9',
  },
] as const;

export function getNeutralHskLevelInfo(level: number): NeutralHskLevelMeta {
  return HSK_LEVEL_METADATA.find((item) => item.id === level) || HSK_LEVEL_METADATA[0];
}

export function getNeutralHskLevelLabel(level: number): string {
  const info = getNeutralHskLevelInfo(level);
  return `HSK ${info.id} · ${info.label}`;
}

export function getNeutralStageLabel(
  majorIndex: number,
  tierIndex: number,
  isAtPeak = false,
): string {
  const safeLevel = Math.min(9, Math.max(1, Math.round(majorIndex || 1)));
  const safeTier = Math.min(9, Math.max(1, Math.round(tierIndex || 1)));
  if (isAtPeak && safeTier === 9) {
    return `HSK ${safeLevel} · Đạt mốc 9/9`;
  }
  return `HSK ${safeLevel} · Mốc ${safeTier}/9`;
}

export interface NeutralStudyTitleInfo {
  levelIndex: number;
  levelLabel: string;
  title: string;
  badgeCode: string;
  tone: RealmHonorTitle['tone'];
}

const NEUTRAL_TITLES: readonly NeutralStudyTitleInfo[] = [
  { levelIndex: 1, levelLabel: 'HSK 1', title: 'Nhập môn HSK 1', badgeCode: 'H1', tone: 'emerald' },
  { levelIndex: 2, levelLabel: 'HSK 2', title: 'Sơ cấp HSK 2', badgeCode: 'H2', tone: 'emerald' },
  { levelIndex: 3, levelLabel: 'HSK 3', title: 'Nền tảng HSK 3', badgeCode: 'H3', tone: 'azure' },
  { levelIndex: 4, levelLabel: 'HSK 4', title: 'Trung cấp HSK 4', badgeCode: 'H4', tone: 'azure' },
  { levelIndex: 5, levelLabel: 'HSK 5', title: 'Trung cấp HSK 5', badgeCode: 'H5', tone: 'amber' },
  { levelIndex: 6, levelLabel: 'HSK 6', title: 'Vững vàng HSK 6', badgeCode: 'H6', tone: 'amber' },
  { levelIndex: 7, levelLabel: 'HSK 7', title: 'Cao cấp HSK 7', badgeCode: 'H7', tone: 'crimson' },
  { levelIndex: 8, levelLabel: 'HSK 8', title: 'Tinh thông HSK 8', badgeCode: 'H8', tone: 'crimson' },
  { levelIndex: 9, levelLabel: 'HSK 9', title: 'Thành thạo HSK 9', badgeCode: 'H9', tone: 'imperial' },
] as const;

export function getNeutralTitleInfo(
  highestRealmIndex?: number | null,
  currentMajorIndex?: number | null,
): NeutralStudyTitleInfo {
  const idx = resolveHighestRealmIndex(highestRealmIndex, currentMajorIndex);
  return NEUTRAL_TITLES.find((t) => t.levelIndex === idx) || NEUTRAL_TITLES[0];
}

export function getBandForLevel(level: number): HskLevelBandConfig {
  return (
    HSK_LEVEL_BANDS.find((band) => band.levels.includes(level)) || HSK_LEVEL_BANDS[0]
  );
}

export interface LevelBandStat {
  band: HskLevelBandConfig;
  lessonCount: number;
  wordCount: number;
  completedLessonCount: number;
  completionPercent: number;
}

export function buildLevelBandStats(
  lessons: readonly Lesson[],
  words: readonly VocabWord[],
  lessonProgressMap: Record<string, LessonProgress>,
): LevelBandStat[] {
  const publishedLessons = lessons.filter((l) => l.isPublished);
  const publishedWords = words.filter((w) => w.isPublished);

  return HSK_LEVEL_BANDS.map((band) => {
    const levelSet = new Set(band.levels);
    const bandLessons = publishedLessons.filter((l) => levelSet.has(l.hskLevel));
    const bandWords = publishedWords.filter((w) => levelSet.has(w.hskLevel));
    const completedLessonCount = bandLessons.filter(
      (l) => getLessonCompletionPercent(lessonProgressMap[l.id]) >= 100,
    ).length;
    const completionPercent =
      bandLessons.length > 0
        ? Math.round(
            bandLessons.reduce(
              (acc, l) => acc + getLessonCompletionPercent(lessonProgressMap[l.id]),
              0,
            ) / bandLessons.length,
          )
        : 0;

    return {
      band,
      lessonCount: bandLessons.length,
      wordCount: bandWords.length,
      completedLessonCount,
      completionPercent,
    };
  });
}

export type ContinueStepTab = 'vocab' | 'translate' | 'sentence' | 'writing' | 'minitest';

export interface ContinueLessonSummary {
  lesson: Lesson;
  completionPercent: number;
  statusLabel: string;
  nextTab: ContinueStepTab;
  nextStepLabel: string;
  isAllDone: boolean;
}

function resolveNextStep(progress?: LessonProgress): {
  nextTab: ContinueStepTab;
  nextStepLabel: string;
} {
  if (!progress?.vocabDone) {
    return { nextTab: 'vocab', nextStepLabel: 'Từ mới & Nghe' };
  }
  if (!progress.translateDone) {
    return { nextTab: 'translate', nextStepLabel: 'Dịch Việt → Trung' };
  }
  if (!progress.sentenceDone) {
    return { nextTab: 'sentence', nextStepLabel: 'Ghép câu' };
  }
  if (!progress.writingDone) {
    return { nextTab: 'writing', nextStepLabel: 'Tập viết chữ Hán' };
  }
  if (!progress.miniTestPassed) {
    return { nextTab: 'minitest', nextStepLabel: 'Mini Test cuối bài' };
  }
  return { nextTab: 'vocab', nextStepLabel: 'Ôn lại toàn bài' };
}

export function pickContinueLesson(
  lessons: readonly Lesson[],
  lessonProgressMap: Record<string, LessonProgress>,
): ContinueLessonSummary | null {
  const publishedLessons = [...lessons]
    .filter((l) => l.isPublished)
    .sort((a, b) => a.hskLevel - b.hskLevel || a.order - b.order);

  if (publishedLessons.length === 0) return null;

  // 1. Prefer a lesson that has started (0 < pct < 100)
  const inProgressLesson = publishedLessons.find((l) => {
    const pct = getLessonCompletionPercent(lessonProgressMap[l.id]);
    return pct > 0 && pct < 100;
  });

  if (inProgressLesson) {
    const progress = lessonProgressMap[inProgressLesson.id];
    const pct = getLessonCompletionPercent(progress);
    const { nextTab, nextStepLabel } = resolveNextStep(progress);
    return {
      lesson: inProgressLesson,
      completionPercent: pct,
      statusLabel: 'Đang học dở',
      nextTab,
      nextStepLabel,
      isAllDone: false,
    };
  }

  // 2. Otherwise pick the first uncompleted lesson (pct === 0)
  const nextUnstarted = publishedLessons.find(
    (l) => getLessonCompletionPercent(lessonProgressMap[l.id]) < 100,
  );
  if (nextUnstarted) {
    const progress = lessonProgressMap[nextUnstarted.id];
    const pct = getLessonCompletionPercent(progress);
    const { nextTab, nextStepLabel } = resolveNextStep(progress);
    return {
      lesson: nextUnstarted,
      completionPercent: pct,
      statusLabel: 'Bài tiếp theo',
      nextTab,
      nextStepLabel,
      isAllDone: false,
    };
  }

  // 3. Fallback when all published lessons are 100% done
  const lastLesson = publishedLessons[publishedLessons.length - 1];
  return {
    lesson: lastLesson,
    completionPercent: 100,
    statusLabel: 'Đã hoàn thành',
    nextTab: 'vocab',
    nextStepLabel: 'Ôn lại bài học',
    isAllDone: true,
  };
}
