import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookmarkCheck,
  BookmarkPlus,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Crown,
  Download,
  Ear,
  Eye,
  FileCheck2,
  FileText,
  Flame,
  Gamepad2,
  GraduationCap,
  Info,
  Languages,
  Layers,
  Lock,
  MonitorPlay,
  PenTool,
  Play,
  Puzzle,
  RotateCcw,
  Search,
  Signpost,
  Sparkles,
  Trophy,
  Volume2,
  X,
} from 'lucide-react';
import {
  LEVEL_EXAM_MIN_CORRECT,
  LEVEL_EXAM_TOTAL_QUESTIONS,
  type CultivationStatus,
} from '../config/cultivation';
import {
  formatCooldownRemaining,
  isPinyinEnabledForLevel,
  type LevelExamEligibility,
} from '../config/hskSettings';
import {
  COMMON_RADICALS,
  DEFAULT_SITE_HOME_CONFIG,
  type HomeBlogPost,
  type HotExamCardData,
  type LeaderboardSortMode,
  type QuickLinkItem,
} from '../data/homeContent';
import type {
  HskLevelConfig,
  LeaderboardEntry as RealLeaderboardEntry,
  Lesson,
  LessonProgress,
  ManagedHotExam,
  SiteCmsContent,
  TestResult,
  UserProfile,
  VocabWord,
} from '../types/hsk';
import {
  DAILY_CHALLENGE_BONUS_POINTS,
  getDailyChallengeSummary,
  type DailyChallengeState,
} from '../utils/dailyChallenge';
import {
  buildLevelBandStats,
  getBandForLevel,
  getNeutralHskLevelInfo,
  getNeutralHskLevelLabel,
  getNeutralStageLabel,
  pickContinueLesson,
  type ContinueStepTab,
} from '../utils/dashboard';
import { type GameId } from '../utils/gamesEngine';
import {
  buildRealLeaderboardRows,
  cycleSpotlightIndex,
  filterAvailableHotExams,
  filterRadicals,
} from '../utils/homeLogic';
import { searchCurriculum } from '../utils/searchCurriculum';
import { speakChinese } from '../utils/speech';
import { getLessonCompletionPercent, getLevelCompletionPercent } from '../utils/srs';
import {
  CandyCaneGlyph,
  HollySprig,
  HomeSectionHeader,
  SnowflakeGlyph,
  SpotlightVisualSvg,
} from './HomeFestiveDecor';
import { HomeFooter } from './HomeFooter';
import {
  BlogArticleModal,
  ChineseToolsModal,
  ExamPdfPreviewModal,
  PlacementTestModal,
  Top50LeaderboardModal,
  type ChineseToolTab,
} from './HomeModals';
import type { HeaderModalKind } from './HeaderUtilityModals';
import type { LessonTab } from './LessonWorkspace';
import type { PracticeSubView } from './PracticeHubView';
import { QiProgressBar, ScrollCard } from './XianxiaDecor';

const GOAT_HERO_BOOK_SRC = '/src/assets/images/goat_hero_hsk_book_1796982879194.jpg';
const GOAT_LOGO_SRC = '/src/assets/images/goat_santa_logo_1796979828006.jpg';
const GOAT_MASCOT_HERO_SRC = '/src/assets/images/goat_mascot_hero_1796979829704.jpg';
const GOAT_STUDY_GLASSES_SRC = '/src/assets/images/goat_study_glasses_1796982879186.jpg';
const BANNER_STROKE_SRC = '/src/assets/images/banner_stroke_game_1796982878471.jpg';
const BANNER_VOCAB_NIGHT_SRC = '/src/assets/images/banner_vocab_night_1796982878785.jpg';

interface HomeDashboardProps {
  lessons: Lesson[];
  words: VocabWord[];
  lessonProgressMap: Record<string, LessonProgress>;
  hskConfigs: Record<number, HskLevelConfig>;
  testResults: TestResult[];
  profile: UserProfile | null;
  cmsContent?: SiteCmsContent;
  leaderboardEntries?: RealLeaderboardEntry[];
  selectedLevel: number;
  lessonStatusFilter: 'all' | 'pending' | 'done';
  loadingData: boolean;
  dueCount: number;
  mistakeCount: number;
  masteredCount: number;
  streakCount: number;
  cultivation: CultivationStatus;
  breakthroughEligibility: LevelExamEligibility | null;
  selectedLevelEligibility: LevelExamEligibility;
  selectedLevelBestExam: Pick<TestResult, 'correctCount' | 'score' | 'totalQuestions'> | null;
  selectedLevelPassedExam: boolean;
  cumulativeLevelWordsCount: number;
  dailyChallenge: DailyChallengeState;
  onSelectLevel: (level: number) => void;
  onChangeStatusFilter: (filter: 'all' | 'pending' | 'done') => void;
  onOpenLesson: (lesson: Lesson, tab?: LessonTab) => void;
  onSelectWord: (word: VocabWord) => void;
  onSelectGrammar: (lesson: Lesson, grammarIndex: number) => void;
  onOpenReview: () => void;
  onOpenMistakes: () => void;
  onOpenFocusMode: () => void;
  onOpenPracticeHub?: (subView?: PracticeSubView) => void;
  onOpenGames?: (gameId?: GameId | null) => void;
  onOpenProgress?: () => void;
  onOpenHeaderModal?: (modal: HeaderModalKind) => void;
  onOpenAccount?: () => void;
  onSaveQuickWordToSrs?: (note: {
    hanzi: string;
    pinyin: string;
    meaning: string;
    hskLevel: number;
  }) => void;
  onStartLevelExam: (level?: number) => void;
  onStartHotExam?: (exam: ManagedHotExam) => void;
  onStartQuizChallenge: () => void;
  onStartSentenceChallenge: () => void;
  onStartMistakeChallenge: () => void;
}

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  lessons,
  words,
  lessonProgressMap,
  hskConfigs,
  testResults,
  profile,
  cmsContent,
  leaderboardEntries = [],
  selectedLevel,
  lessonStatusFilter,
  loadingData,
  dueCount,
  mistakeCount,
  masteredCount,
  streakCount,
  cultivation,
  breakthroughEligibility,
  selectedLevelEligibility,
  selectedLevelBestExam,
  selectedLevelPassedExam,
  cumulativeLevelWordsCount,
  dailyChallenge,
  onSelectLevel,
  onChangeStatusFilter,
  onOpenLesson,
  onSelectWord,
  onSelectGrammar,
  onOpenReview,
  onOpenMistakes,
  onOpenFocusMode,
  onOpenPracticeHub,
  onOpenGames,
  onOpenProgress,
  onOpenHeaderModal,
  onOpenAccount,
  onSaveQuickWordToSrs,
  onStartLevelExam,
  onStartHotExam,
  onStartQuizChallenge,
  onStartSentenceChallenge,
  onStartMistakeChallenge,
}) => {
  // Search & Trending Dropdown
  const [searchQuery, setSearchQuery] = useState('');
  const [searchDropdownOpen, setSearchDropdownOpen] = useState(false);
  const [hotDropdownOpen, setHotDropdownOpen] = useState(false);
  const [selectedHotTopic, setSelectedHotTopic] = useState('Đề thi HSK 3.0 mới nhất');
  const searchBoxRef = useRef<HTMLDivElement | null>(null);
  const hotMenuRef = useRef<HTMLDivElement | null>(null);
  const levelPanelRef = useRef<HTMLDivElement | null>(null);
  const hotExamsRef = useRef<HTMLElement | null>(null);
  const lettersCardRef = useRef<HTMLDivElement | null>(null);

  // Auto-playing Hero & Game Sliders
  const [heroSlide, setHeroSlide] = useState(0);
  const [gameSlide, setGameSlide] = useState(0);

  // Right Column Interactive Widgets
  const [leaderSortMode, setLeaderSortMode] = useState<LeaderboardSortMode>('points');
  const [leaderInfoOpen, setLeaderInfoOpen] = useState(false);
  const [top50Open, setTop50Open] = useState(false);
  const [spotlightIndex, setSpotlightIndex] = useState(0);
  const [letterMode, setLetterMode] = useState<'letters' | 'slang'>('letters');
  const [letterIndex, setLetterIndex] = useState(0);
  const [savedLetterIds, setSavedLetterIds] = useState<Record<string, boolean>>({});
  const [quickToolQuery, setQuickToolQuery] = useState('');

  // Modals
  const [placementOpen, setPlacementOpen] = useState(false);
  const [activeToolTab, setActiveToolTab] = useState<ChineseToolTab | null>(null);
  const [activeBlogPost, setActiveBlogPost] = useState<HomeBlogPost | null>(null);
  const [activePdfExam, setActivePdfExam] = useState<HotExamCardData | null>(null);

  const fallbackCmsContent = useMemo<SiteCmsContent>(
    () => ({
      hotExams: [],
      blogPosts: [],
      spotlightVocab: [],
      letterEntries: [],
      stories: [],
      siteHomeConfig: DEFAULT_SITE_HOME_CONFIG,
    }),
    [],
  );
  const effectiveCms = cmsContent || fallbackCmsContent;
  const siteConfig = effectiveCms.siteHomeConfig || DEFAULT_SITE_HOME_CONFIG;

  const cmsHeroSlides =
    siteConfig.heroSlides.length > 0
      ? siteConfig.heroSlides
      : DEFAULT_SITE_HOME_CONFIG.heroSlides;
  const cmsGameSlides =
    siteConfig.gameSlides.length > 0
      ? siteConfig.gameSlides
      : DEFAULT_SITE_HOME_CONFIG.gameSlides;

  useEffect(() => {
    const onMouseDown = (event: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(event.target as Node)) {
        setSearchDropdownOpen(false);
      }
      if (hotMenuRef.current && !hotMenuRef.current.contains(event.target as Node)) {
        setHotDropdownOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSearchDropdownOpen(false);
        setHotDropdownOpen(false);
        setLeaderInfoOpen(false);
      }
    };
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  // Auto-advance Hero & Game Sliders
  useEffect(() => {
    const heroTimer = window.setInterval(() => {
      setHeroSlide((prev) => (prev + 1) % Math.max(1, cmsHeroSlides.length));
    }, 6000);
    const gameTimer = window.setInterval(() => {
      setGameSlide((prev) => (prev + 1) % Math.max(1, cmsGameSlides.length));
    }, 5500);
    return () => {
      window.clearInterval(heroTimer);
      window.clearInterval(gameTimer);
    };
  }, [cmsGameSlides.length, cmsHeroSlides.length]);

  const publishedHotExams = useMemo(
    () => effectiveCms.hotExams.filter((e) => e.isPublished !== false),
    [effectiveCms.hotExams],
  );
  const availableHotExams = useMemo(
    () => filterAvailableHotExams(publishedHotExams, words),
    [publishedHotExams, words],
  );
  const hiddenHotExamsCount = Math.max(0, publishedHotExams.length - availableHotExams.length);

  const publishedBlogPosts = useMemo(
    () =>
      effectiveCms.blogPosts
        .filter((p) => p.isPublished !== false)
        .sort((a, b) => a.rank - b.rank),
    [effectiveCms.blogPosts],
  );
  const publishedSpotlightItems = useMemo(
    () => effectiveCms.spotlightVocab.filter((v) => v.isPublished !== false),
    [effectiveCms.spotlightVocab],
  );

  const searchResults = useMemo(
    () => searchCurriculum(searchQuery, lessons, words, 6),
    [searchQuery, lessons, words],
  );
  const matchingHotExams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return availableHotExams.filter(
      (e) =>
        e.code.toLowerCase().includes(q) ||
        (e.title && e.title.toLowerCase().includes(q)) ||
        `hsk ${e.hskLevel}`.includes(q) ||
        `hsk${e.hskLevel}`.includes(q),
    );
  }, [availableHotExams, searchQuery]);
  const matchingSpotlightItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const seenHanzi = new Set(searchResults.words.map((w) => w.hanzi));
    return publishedSpotlightItems.filter(
      (item) =>
        !seenHanzi.has(item.hanzi) &&
        (item.hanzi.toLowerCase().includes(q) ||
          item.pinyin.toLowerCase().includes(q) ||
          item.meaning.toLowerCase().includes(q) ||
          item.sinoViet.toLowerCase().includes(q)),
    );
  }, [publishedSpotlightItems, searchQuery, searchResults.words]);

  const hasQuery = searchQuery.trim().length > 0;
  const totalSearchHits =
    matchingHotExams.length +
    matchingSpotlightItems.length +
    searchResults.words.length +
    searchResults.grammars.length +
    searchResults.lessons.length;

  const publishedLessons = useMemo(
    () => lessons.filter((l) => l.isPublished),
    [lessons],
  );

  const continueSummary = useMemo(
    () => pickContinueLesson(publishedLessons, lessonProgressMap),
    [publishedLessons, lessonProgressMap],
  );

  const challengeSummary = useMemo(
    () => getDailyChallengeSummary(dailyChallenge),
    [dailyChallenge],
  );

  const bandStats = useMemo(
    () => buildLevelBandStats(publishedLessons, words, lessonProgressMap),
    [publishedLessons, words, lessonProgressMap],
  );

  const activeBand = useMemo(() => getBandForLevel(selectedLevel), [selectedLevel]);
  const selectedLevelInfo = useMemo(
    () => getNeutralHskLevelInfo(selectedLevel),
    [selectedLevel],
  );

  const levelLessons = useMemo(
    () =>
      publishedLessons
        .filter((l) => l.hskLevel === selectedLevel)
        .sort((a, b) => a.order - b.order),
    [publishedLessons, selectedLevel],
  );

  const completedLevelLessonCount = useMemo(
    () =>
      levelLessons.filter((l) => getLessonCompletionPercent(lessonProgressMap[l.id]) >= 100)
        .length,
    [levelLessons, lessonProgressMap],
  );

  const filteredLevelLessons = useMemo(() => {
    if (lessonStatusFilter === 'done') {
      return levelLessons.filter(
        (l) => getLessonCompletionPercent(lessonProgressMap[l.id]) >= 100,
      );
    }
    if (lessonStatusFilter === 'pending') {
      return levelLessons.filter(
        (l) => getLessonCompletionPercent(lessonProgressMap[l.id]) < 100,
      );
    }
    return levelLessons;
  }, [levelLessons, lessonStatusFilter, lessonProgressMap]);

  const stageLabel = getNeutralStageLabel(
    cultivation.currentStage.majorIndex,
    cultivation.currentStage.tierIndex,
    cultivation.isAtRealmPeak,
  );

  // Combine curated spotlight cards with live published vocab words
  const spotlightPool = useMemo(() => {
    const baseItems = publishedSpotlightItems;
    const seenHanzi = new Set(baseItems.map((b) => b.hanzi));
    const liveExtras = words
      .filter((w) => w.isPublished && !seenHanzi.has(w.hanzi))
      .slice(0, 6)
      .map((w, idx) => ({
        id: `live_${w.id}`,
        hanzi: w.hanzi,
        pinyin: w.pinyin,
        sinoViet: `HSK ${w.hskLevel}`,
        meaning: w.meaning,
        hskLevel: w.hskLevel,
        exampleHanzi: w.exampleHanzi || `${w.hanzi}很有用。`,
        examplePinyin: w.examplePinyin || `${w.pinyin} ...`,
        exampleMeaning: w.exampleMeaning || w.meaning,
        visualKind: (['book', 'tea', 'sun', 'heart'] as const)[idx % 4],
        isPublished: true,
      }));
    return [...baseItems, ...liveExtras];
  }, [publishedSpotlightItems, words]);

  const currentSpotlight =
    spotlightPool.length > 0 ? spotlightPool[spotlightIndex % spotlightPool.length] || null : null;

  const letterList = useMemo(() => {
    const filtered = effectiveCms.letterEntries.filter(
      (entry) => entry.isPublished !== false && entry.kind === letterMode,
    );
    return filtered;
  }, [effectiveCms.letterEntries, letterMode]);
  const currentLetter = letterList[letterIndex % Math.max(1, letterList.length)] || null;

  const quickToolHits = useMemo(() => {
    const q = quickToolQuery.trim();
    if (!q) return { words: [] as VocabWord[], radicals: [] as typeof COMMON_RADICALS };
    return {
      words: searchCurriculum(q, lessons, words, 3).words,
      radicals: filterRadicals(COMMON_RADICALS, q).slice(0, 2),
    };
  }, [lessons, quickToolQuery, words]);

  const currentLeaderUser = useMemo(
    () =>
      profile && profile.uid !== 'demo-preview'
        ? {
            uid: profile.uid,
            name: profile.displayName,
            points: cultivation.tuVi,
            streakDays: streakCount,
          }
        : null,
    [cultivation.tuVi, profile, streakCount],
  );
  const realLeaderboardRows = useMemo(
    () => buildRealLeaderboardRows(leaderboardEntries, currentLeaderUser, leaderSortMode),
    [currentLeaderUser, leaderSortMode, leaderboardEntries],
  );
  const top3 = realLeaderboardRows.slice(0, 3);
  const ranks4To8 = realLeaderboardRows.slice(3, 8);

  const handleSelectBandCard = (bandId: '1-3' | '4-6' | '7-9', defaultLevel: number) => {
    if (activeBand.id !== bandId) {
      onSelectLevel(defaultLevel);
    }
    window.setTimeout(() => {
      levelPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 40);
  };

  const handleLaunchExamLevel = (lvl: number) => {
    onSelectLevel(lvl);
    onStartLevelExam(lvl);
  };

  const handleLaunchHotExam = (exam: ManagedHotExam) => {
    if (exam.hasQuestions && onStartHotExam) {
      onSelectLevel(exam.hskLevel);
      onStartHotExam(exam);
      return;
    }
    handleLaunchExamLevel(exam.hskLevel);
  };

  const handleQuickLink = (item: QuickLinkItem) => {
    if (typeof item.level === 'number') {
      onSelectLevel(item.level);
    }
    switch (item.action) {
      case 'vocab': {
        const target =
          publishedLessons.find((l) => l.hskLevel === (item.level ?? selectedLevel)) ||
          publishedLessons[0];
        if (target) onOpenLesson(target, 'vocab');
        break;
      }
      case 'grammar': {
        const target =
          publishedLessons.find((l) => l.hskLevel === (item.level ?? selectedLevel)) ||
          publishedLessons[0];
        if (target) onOpenLesson(target, 'reading');
        break;
      }
      case 'writing':
        onOpenGames ? onOpenGames('hanzi_stroke') : onOpenPracticeHub?.('writing');
        break;
      case 'listening':
        onOpenPracticeHub?.('dictation');
        break;
      case 'stories':
        onOpenPracticeHub?.('stories');
        break;
      case 'games':
        onOpenGames?.(null);
        break;
      case 'exam':
        onStartLevelExam(item.level ?? selectedLevel);
        break;
      case 'progress':
        onOpenProgress?.();
        break;
      case 'letters':
        lettersCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        break;
      case 'tools':
      default:
        if (item.toolId === 'placement') setPlacementOpen(true);
        else if (item.toolId === 'dictionary') onOpenHeaderModal?.('translate');
        else if (item.toolId === 'ai_talk') onOpenPracticeHub?.('speaking');
        else if (item.toolId === 'radicals') setActiveToolTab('radicals');
        else if (item.toolId === 'name') setActiveToolTab('name');
        else setActiveToolTab('pinyin');
        break;
    }
  };

  const triggerSlideAction = (action: 'exam' | 'practice' | 'games' | 'stories') => {
    if (action === 'practice') onOpenPracticeHub?.('overview');
    else if (action === 'games') onOpenGames?.(null);
    else if (action === 'stories') onOpenPracticeHub?.('stories');
    else onStartLevelExam(selectedLevel);
  };

  const heroSlides = cmsHeroSlides.map((slide) => ({
    badge: slide.badge,
    title: slide.title,
    subtitle: slide.subtitle,
    cta: slide.ctaLabel,
    bgClass:
      slide.theme === 'red'
        ? 'bg-gradient-to-br from-[#C8282E] via-[#B42126] to-[#8C181C]'
        : slide.theme === 'emerald'
          ? 'bg-gradient-to-br from-[#174830] via-[#1E5B3A] to-[#286B47]'
          : 'bg-gradient-to-br from-[#1E5B3A] via-[#1B5335] to-[#133D26]',
    onCta: () => triggerSlideAction(slide.action),
  }));

  const activeHero = heroSlides[heroSlide % Math.max(1, heroSlides.length)] || heroSlides[0];
  const activeGameSlideIndex = gameSlide % Math.max(1, cmsGameSlides.length);
  const activeGameSlide = cmsGameSlides[activeGameSlideIndex] || cmsGameSlides[0];

  return (
    <div className="space-y-5" data-testid="home-dashboard">
      {/* 1. HÀNG TÌM KIẾM TRÊN CÙNG (Có cành lá nhựa ruồi & bông tuyết trang trí phía trên) */}
      <section className="relative pt-3 space-y-3" data-testid="home-search-row">
        {/* Decorative top holly + snowflakes garland */}
        <div aria-hidden="true" className="pointer-events-none flex items-center justify-between px-2 -mb-2 text-[#1E5B3A]/30">
          <div className="flex items-center gap-2">
            <HollySprig className="w-10 h-8 -mt-2" />
            <SnowflakeGlyph className="w-4 h-4 text-[#C8282E]/35" />
            <SnowflakeGlyph className="w-3.5 h-3.5 text-[#1E5B3A]/30" />
          </div>
          <div className="hidden sm:flex items-center gap-4 text-[#1E5B3A]/25">
            <SnowflakeGlyph className="w-3.5 h-3.5" />
            <SnowflakeGlyph className="w-4 h-4 text-[#C8282E]/30" />
            <SnowflakeGlyph className="w-3.5 h-3.5" />
          </div>
          <div className="flex items-center gap-2">
            <SnowflakeGlyph className="w-3.5 h-3.5 text-[#1E5B3A]/30" />
            <HollySprig flip className="w-10 h-8 -mt-2" />
          </div>
        </div>

        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
          {/* Trái (~60%): Ô tìm kiếm bo tròn + nút pill đỏ "Tìm kiếm" bên trong */}
          <div ref={searchBoxRef} className="relative z-40 lg:w-[60%]" data-testid="home-search-section">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (searchQuery.trim()) setSearchDropdownOpen(true);
              }}
              className="rounded-full bg-white border border-[#EADFCC] shadow-[0_6px_20px_-12px_rgba(43,33,24,0.12)] focus-within:border-[#C8282E] focus-within:ring-2 focus-within:ring-[#C8282E]/15 flex items-center pl-4 pr-1.5 py-1.5 gap-2"
            >
              <Search className="w-5 h-5 text-[#C8282E] shrink-0" />
              <label htmlFor="home-dashboard-search" className="sr-only">
                Tìm đề HSK, từ vựng, ngữ pháp
              </label>
              <input
                id="home-dashboard-search"
                data-testid="home-search-input"
                type="text"
                value={searchQuery}
                onFocus={() => {
                  if (searchQuery.trim().length > 0) setSearchDropdownOpen(true);
                }}
                onChange={(e) => {
                  const nextVal = e.target.value;
                  setSearchQuery(nextVal);
                  setSearchDropdownOpen(nextVal.trim().length > 0);
                }}
                placeholder="Tìm đề HSK, từ vựng, ngữ pháp..."
                className="w-full py-1.5 bg-transparent text-sm text-[#2B2118] placeholder:text-[#6E5F51]/75 focus:outline-none min-w-0"
              />
              {hasQuery && (
                <button
                  type="button"
                  aria-label="Xóa từ khóa tìm kiếm"
                  onClick={() => {
                    setSearchQuery('');
                    setSearchDropdownOpen(false);
                  }}
                  className="w-8 h-8 rounded-full text-[#6E5F51] hover:bg-[#FFF3E0] flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <button
                type="submit"
                data-testid="home-search-submit"
                className="min-h-[38px] px-4 sm:px-5 rounded-full bg-[#C8282E] hover:bg-[#A91E23] text-white text-xs sm:text-sm font-extrabold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                Tìm kiếm
              </button>
            </form>

            {hasQuery && searchDropdownOpen && (
              <div
                data-testid="home-search-results"
                className="absolute left-0 right-0 mt-2 rounded-3xl bg-white border border-[#EADFCC] shadow-[0_22px_50px_-14px_rgba(43,33,24,0.22)] max-h-[65vh] overflow-y-auto divide-y divide-[#EADFCC]/80"
              >
                {totalSearchHits === 0 ? (
                  <div className="p-6 text-center text-sm text-[#6E5F51]">
                    Không tìm thấy đề thi, từ vựng hoặc ngữ pháp cho “{searchQuery.trim()}”.
                  </div>
                ) : (
                  <>
                    {matchingHotExams.length > 0 && (
                      <div className="p-3 space-y-1">
                        <p className="px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-[#C8282E]">
                          Bộ đề thi thử ({matchingHotExams.length})
                        </p>
                        {matchingHotExams.map((exam) => (
                          <button
                            key={exam.id}
                            type="button"
                            onClick={() => {
                              setSearchDropdownOpen(false);
                              handleLaunchHotExam(exam);
                            }}
                            className="w-full text-left px-3 py-2.5 rounded-2xl hover:bg-[#FFF3E0] flex items-center justify-between gap-3 cursor-pointer"
                          >
                            <span className="text-sm font-bold text-[#2B2118]">
                              {exam.title ? `${exam.title} · ` : ''}Mã đề {exam.code} · HSK {exam.hskLevel} ({exam.questionCount} câu)
                            </span>
                            <span className="text-xs font-bold text-[#C8282E]">Thi máy →</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {matchingSpotlightItems.length > 0 && (
                      <div className="p-3 space-y-1">
                        <p className="px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-[#1E5B3A]">
                          Từ vựng gợi ý ({matchingSpotlightItems.length})
                        </p>
                        {matchingSpotlightItems.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              setSearchDropdownOpen(false);
                              const idx = spotlightPool.findIndex((s) => s.hanzi === item.hanzi);
                              if (idx >= 0) setSpotlightIndex(idx);
                              const matchedWord = words.find((w) => w.hanzi === item.hanzi);
                              if (matchedWord) {
                                onSelectWord(matchedWord);
                              } else {
                                onSelectLevel(item.hskLevel);
                                const target =
                                  publishedLessons.find((l) => l.hskLevel === item.hskLevel) ||
                                  publishedLessons[0];
                                if (target) onOpenLesson(target, 'vocab');
                              }
                            }}
                            className="w-full text-left px-3 py-2.5 rounded-2xl hover:bg-[#FFF3E0] transition-colors flex items-center justify-between gap-3 cursor-pointer"
                          >
                            <div className="min-w-0 flex items-center gap-3 flex-wrap">
                              <span className="font-hanzi text-xl font-bold text-[#2B2118]">
                                {item.hanzi}
                              </span>
                              <span className="font-mono-num text-xs text-[#1E5B3A] font-semibold">
                                {item.pinyin}
                              </span>
                              <span className="text-sm text-[#6E5F51] truncate">{item.meaning}</span>
                            </div>
                            <span className="text-xs font-bold text-[#6E5F51] whitespace-nowrap shrink-0">
                              HSK {item.hskLevel}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    {searchResults.words.length > 0 && (
                      <div className="p-3 space-y-1">
                        <p className="px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-[#6E5F51]">
                          Từ vựng ({searchResults.words.length})
                        </p>
                        {searchResults.words.map((word) => (
                          <button
                            key={word.id}
                            type="button"
                            data-testid={`home-search-word-${word.id}`}
                            onClick={() => {
                              setSearchDropdownOpen(false);
                              onSelectWord(word);
                            }}
                            className="w-full text-left px-3 py-2.5 rounded-2xl hover:bg-[#FFF3E0] transition-colors flex items-center justify-between gap-3 cursor-pointer"
                          >
                            <div className="min-w-0 flex items-center gap-3 flex-wrap">
                              <span className="font-hanzi text-xl font-bold text-[#2B2118]">
                                {word.hanzi}
                              </span>
                              {isPinyinEnabledForLevel(word.hskLevel, hskConfigs) && (
                                <span className="font-mono-num text-xs text-[#1E5B3A] font-semibold">
                                  {word.pinyin}
                                </span>
                              )}
                              <span className="text-sm text-[#6E5F51] truncate">{word.meaning}</span>
                            </div>
                            <span className="text-xs font-bold text-[#6E5F51] whitespace-nowrap shrink-0">
                              HSK {word.hskLevel}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    {searchResults.grammars.length > 0 && (
                      <div className="p-3 space-y-1">
                        <p className="px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-[#6E5F51]">
                          Điểm ngữ pháp ({searchResults.grammars.length})
                        </p>
                        {searchResults.grammars.map((hit, idx) => (
                          <button
                            key={`${hit.lesson.id}-g-${hit.index}-${idx}`}
                            type="button"
                            data-testid={`home-search-grammar-${hit.lesson.id}-${hit.index}`}
                            onClick={() => {
                              setSearchDropdownOpen(false);
                              onSelectGrammar(hit.lesson, hit.index);
                            }}
                            className="w-full text-left px-3 py-2.5 rounded-2xl hover:bg-[#FFF3E0] transition-colors flex items-center justify-between gap-3 cursor-pointer"
                          >
                            <div className="min-w-0 space-y-0.5">
                              <span className="text-sm font-bold text-[#2B2118]">
                                {hit.grammar.title}
                              </span>
                              {hit.grammar.structure && (
                                <span className="ml-2 font-hanzi text-xs font-bold text-[#C8282E]">
                                  {hit.grammar.structure}
                                </span>
                              )}
                            </div>
                            <span className="text-xs font-bold text-[#6E5F51] whitespace-nowrap shrink-0">
                              HSK {hit.lesson.hskLevel}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    {searchResults.lessons.length > 0 && (
                      <div className="p-3 space-y-1">
                        <p className="px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-[#6E5F51]">
                          Bài học ({searchResults.lessons.length})
                        </p>
                        {searchResults.lessons.map((lesson) => (
                          <button
                            key={lesson.id}
                            type="button"
                            data-testid={`home-search-lesson-${lesson.id}`}
                            onClick={() => {
                              setSearchDropdownOpen(false);
                              onOpenLesson(lesson, 'vocab');
                            }}
                            className="w-full text-left px-3 py-2.5 rounded-2xl hover:bg-[#FFF3E0] transition-colors flex items-center justify-between gap-3 cursor-pointer"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-[#2B2118] truncate">
                                {lesson.title}
                              </p>
                              <p className="text-xs text-[#6E5F51] truncate">{lesson.description}</p>
                            </div>
                            <span className="text-xs font-bold text-[#1E5B3A] whitespace-nowrap shrink-0">
                              HSK {lesson.hskLevel} · Bài {lesson.order}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>

          {/* Phải (~40%): Ô dropdown bo tròn "Đang hot · Đề thi HSK 3.0 mới nhất" */}
          <div ref={hotMenuRef} className="relative z-20 lg:w-[40%]">
            <button
              type="button"
              data-testid="home-hot-dropdown-btn"
              aria-expanded={hotDropdownOpen}
              onClick={() => setHotDropdownOpen((p) => !p)}
              className="w-full min-h-[50px] px-4 py-2 rounded-full bg-white border border-[#EADFCC] hover:border-[#1E5B3A] shadow-[0_6px_20px_-12px_rgba(43,33,24,0.1)] flex items-center justify-between gap-2 cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Flame className="w-4 h-4 text-[#C8282E] shrink-0" />
                <span className="px-2.5 py-0.5 rounded-full bg-[#1E5B3A] text-white text-[11px] font-extrabold whitespace-nowrap shrink-0">
                  Đang hot
                </span>
                <span className="text-xs sm:text-sm font-bold text-[#2B2118] truncate">
                  · {selectedHotTopic}
                </span>
              </div>
              <ChevronDown
                className={`w-4 h-4 text-[#6E5F51] shrink-0 transition-transform ${
                  hotDropdownOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {hotDropdownOpen && (
              <div className="absolute left-0 right-0 mt-2 rounded-3xl bg-white border border-[#EADFCC] shadow-xl p-2 space-y-1 z-40">
                {[
                  {
                    label: 'Đề thi HSK 3.0 mới nhất',
                    onSelect: () => {
                      setSelectedHotTopic('Đề thi HSK 3.0 mới nhất');
                      hotExamsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    },
                  },
                  {
                    label: 'Chém chữ Thần Bút 3D',
                    onSelect: () => {
                      setSelectedHotTopic('Chém chữ Thần Bút 3D');
                      onOpenGames?.('hanzi_stroke');
                    },
                  },
                  {
                    label: 'Truyện HSK có Audio',
                    onSelect: () => {
                      setSelectedHotTopic('Truyện HSK có Audio');
                      onOpenPracticeHub?.('stories');
                    },
                  },
                  {
                    label: 'Luyện 4 kỹ năng chuẩn Bắc Kinh',
                    onSelect: () => {
                      setSelectedHotTopic('Luyện 4 kỹ năng chuẩn Bắc Kinh');
                      onOpenPracticeHub?.('overview');
                    },
                  },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => {
                      setHotDropdownOpen(false);
                      opt.onSelect();
                    }}
                    className="w-full text-left px-3.5 py-2.5 rounded-2xl text-xs sm:text-sm font-bold text-[#2B2118] hover:bg-[#FFF3E0] hover:text-[#C8282E] flex items-center justify-between cursor-pointer"
                  >
                    <span>{opt.label}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#C8282E]" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 2. THANH THÔNG BÁO (Rộng hết trang, tag xanh nhạt + chữ chạy ngang + 3 nút) */}
      <section
        data-testid="home-announcement-bar"
        className="rounded-3xl bg-white border border-[#EADFCC] px-4 py-3 shadow-[0_6px_20px_-14px_rgba(43,33,24,0.1)] flex flex-col lg:flex-row lg:items-center justify-between gap-3"
      >
        <div className="flex items-center gap-3 min-w-0 flex-1 overflow-hidden">
          <span className="px-3 py-1 rounded-full bg-[#E3F2DC] text-[#1E5B3A] text-[11px] font-extrabold whitespace-nowrap shrink-0">
            {siteConfig.tickerBadge || 'MỚI · THỬ NGAY'}
          </span>
          <div className="min-w-0 flex-1 overflow-hidden">
            <div className="home-marquee-track text-xs sm:text-sm font-semibold text-[#2B2118]">
              <span className="pr-10">
                {siteConfig.tickerText} ·
              </span>
              <span aria-hidden="true" className="pr-10">
                {siteConfig.tickerText} ·
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="ticker-try-60s-btn"
            onClick={() => {
              if (continueSummary) onOpenLesson(continueSummary.lesson, 'vocab');
              else onOpenPracticeHub?.('dictation');
            }}
            className="min-h-[36px] px-4 rounded-full bg-[#C8282E] hover:bg-[#A91E23] text-white text-xs font-extrabold whitespace-nowrap cursor-pointer transition-colors"
          >
            Thử học 60s miễn phí →
          </button>
          <button
            type="button"
            onClick={() => onOpenPracticeHub?.('stories')}
            className="min-h-[36px] px-3.5 rounded-full bg-[#FFF3E0] hover:bg-[#FFE6BD] border border-[#EADFCC] text-[#2B2118] text-xs font-extrabold whitespace-nowrap cursor-pointer transition-colors"
          >
            Truyện HSK
          </button>
          <button
            type="button"
            onClick={() => onOpenPracticeHub?.('speaking')}
            className="min-h-[36px] px-3.5 rounded-full bg-white hover:bg-[#FFF9F0] border border-[#EADFCC] text-[#2B2118] text-xs font-extrabold whitespace-nowrap cursor-pointer transition-colors"
          >
            Dê An An Talk AI
          </button>
        </div>
      </section>

      {/* 3. BỐ CỤC CHÍNH 2 CỘT (Trái ~62% / 7 cols · Phải ~38% / 5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* ====================== CỘT TRÁI (7/12 ≈ 58-62%) ====================== */}
        <div className="lg:col-span-7 space-y-6 min-w-0">
          {/* 1. Banner Slider Lớn */}
          <section
            data-testid="home-hero-slider"
            className={`relative rounded-3xl ${activeHero.bgClass} text-white overflow-hidden shadow-[0_14px_34px_-14px_rgba(30,91,58,0.45)] border border-[#1E5B3A]/20 p-5 sm:p-7 transition-colors`}
          >
            {/* Decorative falling snowflakes inside green banner */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
              <SnowflakeGlyph className="w-7 h-7 text-white/15 absolute top-5 left-1/3" />
              <SnowflakeGlyph className="w-5 h-5 text-white/20 absolute bottom-10 left-1/2" />
              <SnowflakeGlyph className="w-6 h-6 text-[#F6C453]/25 absolute top-14 right-1/3" />
              <HollySprig className="w-12 h-10 absolute top-2 right-2" flip />
            </div>

            <div className="relative z-10 flex flex-col sm:flex-row items-center justify-between gap-5">
              <div className="space-y-3 min-w-0 flex-1">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF3E0] text-[#2B2118] text-xs font-extrabold shadow-xs">
                  <Sparkles className="w-3.5 h-3.5 text-[#F6C453] fill-[#F6C453]" />
                  <span>{activeHero.badge}</span>
                </span>

                <h1 className="font-serif-vn text-2xl sm:text-[34px] font-extrabold tracking-tight uppercase leading-[1.12] text-white">
                  {activeHero.title}
                </h1>

                <p className="text-xs sm:text-sm text-white/90 leading-relaxed max-w-lg">
                  {activeHero.subtitle}
                </p>

                <div className="pt-1">
                  <button
                    type="button"
                    data-testid="hero-slider-cta"
                    onClick={activeHero.onCta}
                    className="min-h-[44px] px-5 py-2 rounded-full bg-[#C8282E] hover:bg-[#A91E23] border-2 border-white text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 shadow-md transition-transform hover:scale-[1.02] cursor-pointer"
                  >
                    <span>{activeHero.cta}</span>
                  </button>
                </div>
              </div>

              {/* Right Mascot Goat hugging red HSK book */}
              <div className="relative shrink-0">
                <div
                  aria-hidden="true"
                  className="absolute -inset-2 rounded-full bg-[#F6C453]/30 blur-md"
                />
                <div className="relative w-36 h-36 sm:w-44 sm:h-44 rounded-3xl border-2 border-[#F6C453]/65 bg-[#1E5B3A] overflow-hidden shadow-lg">
                  <img
                    src={GOAT_HERO_BOOK_SRC}
                    alt="Chú dê con mặc áo khoác Noel ôm quyển sách 汉语 HSK"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>

            {/* Slide dots */}
            <div className="relative z-10 flex items-center justify-center gap-2 pt-4">
              {heroSlides.map((s, idx) => (
                <button
                  key={s.badge}
                  type="button"
                  aria-label={`Chuyển đến slide ${idx + 1}`}
                  onClick={() => setHeroSlide(idx)}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    heroSlide === idx ? 'w-7 bg-[#F6C453]' : 'w-2 bg-white/45 hover:bg-white/75'
                  }`}
                />
              ))}
            </div>
          </section>

          {/* 2. Lưới 4 cột × 2 hàng ô nhỏ (2 cột trên điện thoại, 4 cột trên desktop) */}
          <section className="grid grid-cols-2 sm:grid-cols-4 gap-2.5" aria-label="Danh mục học nhanh">
            {[
              {
                label: 'HSK 1–3',
                sub: 'Nền tảng',
                iconBg: 'bg-[#E3F2DC]',
                icon: <Layers className="w-4 h-4 text-[#1E5B3A]" />,
                onClick: () => handleSelectBandCard('1-3', 1),
              },
              {
                label: 'HSK 4–6',
                sub: 'Trung – Cao',
                iconBg: 'bg-[#FCE8EC]',
                icon: <GraduationCap className="w-4 h-4 text-[#C8282E]" />,
                onClick: () => handleSelectBandCard('4-6', 4),
              },
              {
                label: 'HSK 7–9',
                sub: 'Chuyên sâu',
                iconBg: 'bg-[#FFF4D6]',
                icon: <Award className="w-4 h-4 text-[#8E5B24]" />,
                onClick: () => handleSelectBandCard('7-9', 7),
              },
              {
                label: 'HSKK · TOCFL',
                sub: 'Khẩu ngữ',
                iconBg: 'bg-[#E3F4FA]',
                icon: <Ear className="w-4 h-4 text-[#1E5B3A]" />,
                onClick: () => onOpenPracticeHub?.('speaking'),
              },
              {
                label: 'Từ vựng ↗',
                sub: 'Học & Ôn SRS',
                iconBg: 'bg-[#FCE8EC]',
                icon: <BookOpen className="w-4 h-4 text-[#C8282E]" />,
                onClick: () => {
                  const target = publishedLessons[0];
                  if (target) onOpenLesson(target, 'vocab');
                },
              },
              {
                label: 'Ngữ pháp ↗',
                sub: 'Cấu trúc câu',
                iconBg: 'bg-[#E3F2DC]',
                icon: <Sparkles className="w-4 h-4 text-[#1E5B3A]" />,
                onClick: () => {
                  const target = publishedLessons[0];
                  if (target) onOpenLesson(target, 'reading');
                },
              },
              {
                label: 'Luyện viết ↗',
                sub: 'Nét bút thuận',
                iconBg: 'bg-[#EFE8FC]',
                icon: <PenTool className="w-4 h-4 text-[#5B3FA8]" />,
                onClick: () =>
                  onOpenGames ? onOpenGames('hanzi_stroke') : onOpenPracticeHub?.('writing'),
              },
              {
                label: 'Luyện nghe ↗',
                sub: 'Chép chính tả',
                iconBg: 'bg-[#FFF4D6]',
                icon: <Volume2 className="w-4 h-4 text-[#C8282E]" />,
                onClick: () => onOpenPracticeHub?.('dictation'),
              },
            ].map((tile) => (
              <button
                key={tile.label}
                type="button"
                onClick={tile.onClick}
                className="p-2.5 sm:p-3 rounded-2xl bg-white border border-[#EADFCC] hover:border-[#F6C453] text-left flex items-center gap-2.5 card-lift cursor-pointer"
              >
                <div className={`w-9 h-9 rounded-xl ${tile.iconBg} flex items-center justify-center shrink-0`}>
                  {tile.icon}
                </div>
                <div className="min-w-0">
                  <p className="text-[12px] sm:text-[13px] font-extrabold text-[#2B2118] leading-tight">
                    {tile.label}
                  </p>
                  <p className="text-[11px] text-[#6E5F51] leading-tight mt-0.5">{tile.sub}</p>
                </div>
              </button>
            ))}
          </section>

          {/* 3. Khu "Đề thi hot hôm nay" (Chỉ hiện bộ đề đã có từ vựng HSK tương ứng) */}
          <section ref={hotExamsRef} className="space-y-4" data-testid="home-hot-exams">
            <HomeSectionHeader
              title="Đề thi hot hôm nay"
              linkLabel="Xem kho đề"
              onLinkClick={() => handleLaunchExamLevel(selectedLevel)}
              rightAdornment={<CandyCaneGlyph className="w-6 h-6" />}
            />

            {availableHotExams.length === 0 ? (
              <div
                data-testid="hot-exams-empty-state"
                className="rounded-3xl bg-white border border-[#EADFCC] p-6 text-center space-y-2 shadow-[0_8px_24px_-14px_rgba(43,33,24,0.1)]"
              >
                <p className="font-serif-vn text-base font-extrabold text-[#2B2118]">
                  {publishedHotExams.length === 0
                    ? 'Chưa có bộ đề thi hot nào được đăng tải'
                    : 'Chưa có bộ đề thi hot phù hợp với kho từ vựng hiện tại'}
                </p>
                <p className="text-xs text-[#6E5F51]">
                  {publishedHotExams.length === 0
                    ? 'Quản trị viên có thể thêm bộ đề thủ công hoặc nhập đề thi từ file Excel/CSV trong mục Quản trị.'
                    : 'Khi quản trị viên bổ sung từ vựng cho các cấp HSK hoặc nhập bộ đề có câu hỏi, danh sách đề thi sẽ hiển thị tại đây.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {availableHotExams.map((exam) => {
                  const levelTests = testResults.filter(
                    (t) =>
                      t.testType === 'level' &&
                      (exam.hasQuestions ? t.lessonId === exam.id : t.hskLevel === exam.hskLevel),
                  );
                  const bestResult =
                    levelTests.length > 0
                      ? levelTests.reduce((b, c) => (c.score > b.score ? c : b), levelTests[0])
                      : null;
                  const pct = bestResult ? Math.min(100, bestResult.score) : 0;

                return (
                  <article
                    key={exam.id}
                    data-testid={`hot-exam-card-${exam.code}`}
                    className="relative rounded-3xl bg-white border border-[#EADFCC] overflow-hidden shadow-[0_8px_24px_-14px_rgba(43,33,24,0.1)] card-lift flex flex-col justify-between"
                  >
                    <div aria-hidden="true" className="h-2 w-full candy-cane-red-white" />
                    <HollySprig className="w-9 h-7 absolute top-2 right-1.5 z-10" flip />

                    <div className="p-4 space-y-3">
                      <div className="flex items-start gap-3">
                        {/* Left: Paper Thumbnail + Views */}
                        <div className="w-20 shrink-0 space-y-1.5">
                          <div className="aspect-[3/4] rounded-xl bg-[#FFFDF9] border border-[#EADFCC] p-2 flex flex-col items-center justify-between text-center shadow-xs">
                            <span className="text-[8px] font-bold text-[#C8282E] tracking-tight">
                              汉语水平考试
                            </span>
                            <span className="font-serif-vn text-sm font-extrabold text-[#2B2118]">
                              HSK {exam.hskLevel}
                            </span>
                            <div className="w-full space-y-1">
                              <span className="block h-1 rounded-full bg-[#EADFCC]" />
                              <span className="block h-1 w-3/4 mx-auto rounded-full bg-[#EADFCC]" />
                            </div>
                          </div>
                          <div className="flex items-center justify-center gap-1 text-[11px] font-bold text-[#6E5F51]">
                            <Eye className="w-3.5 h-3.5 text-[#1E5B3A]" />
                            <span className="font-mono-num">
                              {exam.views.toLocaleString('vi-VN')}
                            </span>
                          </div>
                        </div>

                        {/* Right: Pills, Code, Publisher, Stats, Progress */}
                        <div className="min-w-0 flex-1 space-y-1.5 pr-4">
                          <div className="flex flex-wrap items-center gap-1">
                            <span className="px-2 py-0.5 rounded-full bg-[#FCE8EC] text-[#C8282E] text-[10px] font-extrabold">
                              HSK {exam.hskLevel}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-[#E0F2FE] text-[#0369A1] text-[10px] font-extrabold">
                              Chính thức
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] text-[10px] font-extrabold">
                              {exam.versionTag}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-[#E3F2DC] text-[#1E5B3A] text-[10px] font-extrabold">
                              MIỄN PHÍ
                            </span>
                          </div>

                          <h3 className="font-serif-vn text-base sm:text-lg font-extrabold text-[#2B2118]">
                            {exam.title ? exam.title : `Mã đề: ${exam.code}`}
                          </h3>
                          {exam.title && (
                            <p className="text-[11px] font-bold text-[#6E5F51]">
                              Mã đề: <span className="font-mono-num text-[#2B2118]">{exam.code}</span>
                            </p>
                          )}

                          <p className="text-xs text-[#6E5F51]">
                            Phát hành:{' '}
                            <span className="font-extrabold text-[#1E5B3A]">{exam.publisher}</span>
                          </p>

                          <div className="flex items-center gap-3 text-xs font-bold text-[#6E5F51]">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5 text-[#C8282E]" />
                              <span>{exam.durationMinutes} phút</span>
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <PenTool className="w-3.5 h-3.5 text-[#1E5B3A]" />
                              <span>{exam.questionCount} câu</span>
                            </span>
                          </div>

                          <div className="space-y-1 pt-0.5">
                            <div className="flex items-center justify-between text-[11px] font-bold">
                              <span className={bestResult ? 'text-[#1E5B3A]' : 'text-[#6E5F51]'}>
                                {bestResult ? `Đã làm (${bestResult.score}%)` : 'Chưa làm'}
                              </span>
                            </div>
                            <QiProgressBar percent={pct} heightClass="h-1.5" />
                          </div>
                        </div>
                      </div>

                      {/* Skill Chips */}
                      <div className="flex flex-wrap gap-1.5">
                        {exam.skills.map((sk) => (
                          <span
                            key={sk.label}
                            className="px-2.5 py-1 rounded-full bg-[#E3F2DC] text-[#1E5B3A] text-[11px] font-bold"
                          >
                            {sk.label}
                          </span>
                        ))}
                      </div>

                      {/* 2 Action Buttons */}
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setActivePdfExam(exam)}
                          className="flex-1 min-h-[38px] px-3 rounded-full bg-[#FFF3E0] hover:bg-[#FFE6BD] border border-[#EADFCC] text-xs font-extrabold text-[#2B2118] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Tải PDF</span>
                        </button>
                        <button
                          type="button"
                          data-testid={`hot-exam-start-${exam.code}`}
                          onClick={() => handleLaunchHotExam(exam)}
                          className="flex-1 min-h-[38px] px-3 rounded-full bg-[#C8282E] hover:bg-[#A91E23] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <MonitorPlay className="w-3.5 h-3.5" />
                          <span>Thi máy</span>
                        </button>
                      </div>
                    </div>
                  </article>
                  );
                })}
              </div>
            )}

            {hiddenHotExamsCount > 0 && (
              <p
                data-testid="hot-exams-hidden-note"
                className="px-4 py-2.5 rounded-2xl bg-[#FFFDF9] border border-[#EADFCC] text-xs font-medium text-[#6E5F51]"
              >
                Đang ẩn <strong className="font-mono-num text-[#2B2118]">{hiddenHotExamsCount}</strong> bộ đề cấp cao vì chưa có từ vựng HSK tương ứng trong kho dữ liệu.
              </p>
            )}
          </section>


          {/* 4. Khu "Bài viết blog nổi bật" */}
          <section className="rounded-3xl bg-white border border-[#EADFCC] overflow-hidden shadow-[0_8px_24px_-14px_rgba(43,33,24,0.1)]">
            <div aria-hidden="true" className="h-2.5 w-full candy-cane-strip" />
            <div className="p-5 space-y-4">
              <HomeSectionHeader
                title="Bài viết blog nổi bật"
                linkLabel="Xem tất cả"
                onLinkClick={() => publishedBlogPosts[0] && setActiveBlogPost(publishedBlogPosts[0])}
              />

              {publishedBlogPosts.length === 0 ? (
                <p className="text-xs text-[#6E5F51] py-4 text-center">
                  Chưa có bài viết nào được xuất bản.
                </p>
              ) : (
                <div className="space-y-3">
                  {publishedBlogPosts.map((post, idx) => (
                    <button
                      key={post.id}
                      type="button"
                      data-testid={`blog-post-${post.id}`}
                      onClick={() => setActiveBlogPost(post)}
                      className={`w-full text-left p-3.5 rounded-2xl border transition-colors flex items-center justify-between gap-3.5 card-lift cursor-pointer ${
                        idx === 0
                          ? 'bg-[#FFF3E0] border-[#F6C453]/65'
                          : 'bg-[#FFFDF9] border-[#EADFCC] hover:bg-[#FFF3E0]/55'
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <span className="w-7 h-7 rounded-lg bg-[#C8282E] text-white font-mono-num text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                          {post.rank}
                        </span>
                        <div className="min-w-0 space-y-1">
                          <h3 className="font-serif-vn text-sm sm:text-base font-extrabold text-[#C8282E] line-clamp-2 leading-snug">
                            {post.title}
                          </h3>
                          <p className="text-xs font-semibold text-[#6E5F51] inline-flex items-center gap-1.5">
                            <FileText className="w-3.5 h-3.5 text-[#1E5B3A] shrink-0" />
                            <span>
                              {post.category} · {post.readTime}
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="w-20 h-16 sm:w-24 sm:h-20 rounded-2xl overflow-hidden border border-[#EADFCC] bg-[#FFF9F0] shrink-0">
                        <img
                          src={GOAT_STUDY_GLASSES_SRC}
                          alt="Dê An An đeo kính học bên laptop"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* 5. Banner Slider Game ("CHÉM CHỮ THẦN BÚT" / "Mở rộng từ vựng siêu tốc") */}
          <section
            data-testid="home-game-slider"
            className="relative rounded-3xl overflow-hidden border border-[#EADFCC] shadow-[0_12px_30px_-14px_rgba(43,33,24,0.2)]"
          >
            <div className="relative min-h-[220px] sm:min-h-[245px] flex items-end">
              <img
                src={activeGameSlideIndex === 0 ? BANNER_STROKE_SRC : BANNER_VOCAB_NIGHT_SRC}
                alt={activeGameSlide.title}
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover"
              />
              <div
                aria-hidden="true"
                className={`absolute inset-0 ${
                  activeGameSlide.theme === 'red'
                    ? 'bg-gradient-to-r from-[#8C181C]/90 via-[#C8282E]/55 to-transparent'
                    : 'bg-gradient-to-r from-[#102E21]/90 via-[#1E5B3A]/60 to-transparent'
                }`}
              />

              <div className="relative z-10 w-full p-5 sm:p-7 flex flex-col sm:flex-row sm:items-end justify-between gap-4 text-white">
                <div className="space-y-2 max-w-md">
                  <span className="font-calligraphy text-lg sm:text-xl text-[#FFF3E0] block">
                    {activeGameSlide.badge}
                  </span>
                  <h2 className="font-serif-vn text-2xl sm:text-3xl font-extrabold uppercase tracking-tight leading-none">
                    {activeGameSlide.title}
                  </h2>

                  {activeGameSlideIndex === 0 && (
                    <div className="flex items-center gap-1.5 pt-1">
                      {['火', '山', '水', '爱'].map((ch) => (
                        <span
                          key={ch}
                          className="w-8 h-8 rounded-lg bg-[#F6C453] text-[#2B2118] font-hanzi text-base font-bold flex items-center justify-center shadow-sm"
                        >
                          {ch}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => triggerSlideAction(activeGameSlide.action)}
                      className="min-h-[40px] px-5 rounded-full bg-white hover:bg-[#FFF3E0] text-[#C8282E] text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 shadow-md cursor-pointer transition-colors"
                    >
                      <Gamepad2 className="w-4 h-4" />
                      <span>{activeGameSlide.ctaLabel}</span>
                    </button>
                  </div>
                </div>

                {/* Slide controls */}
                <div className="flex items-center gap-2 self-end">
                  {cmsGameSlides.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      aria-label={`Slide game ${idx + 1}`}
                      onClick={() => setGameSlide(idx)}
                      className={`h-2.5 rounded-full transition-all cursor-pointer ${
                        activeGameSlideIndex === idx ? 'w-7 bg-[#F6C453]' : 'w-2.5 bg-white/55'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* ====================== CỘT PHẢI (5/12 ≈ 38-42%) ====================== */}
        <aside className="lg:col-span-5 space-y-6 min-w-0">
          {/* 1. Thẻ "Kiểm tra trình độ" */}
          <section
            data-testid="home-placement-card"
            className="rounded-3xl bg-white border border-[#EADFCC] p-5 shadow-[0_8px_24px_-14px_rgba(43,33,24,0.1)] flex items-center justify-between gap-4"
          >
            <div className="space-y-2.5 min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="w-9 h-9 rounded-xl bg-[#E3F2DC] text-[#1E5B3A] flex items-center justify-center shrink-0">
                  <Signpost className="w-5 h-5" />
                </span>
                <h2 className="font-serif-vn text-lg font-extrabold text-[#2B2118]">
                  Kiểm tra trình độ
                </h2>
              </div>
              <p className="text-xs sm:text-[13px] text-[#6E5F51] leading-relaxed">
                Làm bài test miễn phí để biết trình độ hiện tại và nhận lộ trình học HSK phù hợp nhất!
              </p>
              <button
                type="button"
                data-testid="open-placement-test-btn"
                onClick={() => setPlacementOpen(true)}
                className="min-h-[40px] px-5 rounded-full bg-[#C8282E] hover:bg-[#A91E23] text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <span>Làm bài test ↗</span>
              </button>
            </div>

            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl bg-[#FFF3E0] border border-[#EADFCC] shadow-xs overflow-hidden shrink-0">
              <img
                src={GOAT_MASCOT_HERO_SRC}
                alt="Chú dê con đội mũ Noel ôm sách học tập"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </section>

          {/* 2. Thẻ "Công cụ học tiếng Trung" (viền kẹo gậy, lá nhựa ruồi góc trái, 2x4 grid + Tra cứu nhanh) */}
          <section
            data-testid="home-chinese-tools-card"
            className="relative rounded-3xl bg-white border border-[#EADFCC] overflow-hidden shadow-[0_8px_24px_-14px_rgba(43,33,24,0.1)]"
          >
            <div aria-hidden="true" className="h-2.5 w-full candy-cane-strip" />
            <HollySprig className="w-9 h-7 absolute top-2 left-1.5 z-10" />

            <div className="p-5 pt-6 space-y-4">
              <HomeSectionHeader
                title="Công cụ học tiếng Trung"
                linkLabel="Xem tất cả"
                onLinkClick={() => setActiveToolTab('pinyin')}
              />

              <div className="grid grid-cols-2 gap-2.5">
                {[
                  {
                    label: 'Bảng Pinyin',
                    bg: 'bg-[#FFF4D6]',
                    icon: <Volume2 className="w-4 h-4 text-[#8E5B24]" />,
                    onClick: () => setActiveToolTab('pinyin'),
                  },
                  {
                    label: '214 Bộ thủ',
                    bg: 'bg-[#E3F2DC]',
                    icon: <Layers className="w-4 h-4 text-[#1E5B3A]" />,
                    onClick: () => setActiveToolTab('radicals'),
                  },
                  {
                    label: 'Đổi tên Việt–Trung',
                    bg: 'bg-[#FCE8EC]',
                    icon: <Sparkles className="w-4 h-4 text-[#C8282E]" />,
                    onClick: () => setActiveToolTab('name'),
                  },
                  {
                    label: 'Luyện viết Hán tự',
                    bg: 'bg-[#EFE8FC]',
                    icon: <PenTool className="w-4 h-4 text-[#5B3FA8]" />,
                    onClick: () =>
                      onOpenGames ? onOpenGames('hanzi_stroke') : onOpenPracticeHub?.('writing'),
                  },
                  {
                    label: 'Từ điển Hán–Việt',
                    bg: 'bg-[#E3F4FA]',
                    icon: <BookOpen className="w-4 h-4 text-[#0369A1]" />,
                    onClick: () => onOpenHeaderModal?.('translate'),
                  },
                  {
                    label: 'Dịch AI Dê An An',
                    bg: 'bg-[#FFF3E0]',
                    icon: <Languages className="w-4 h-4 text-[#C8282E]" />,
                    onClick: () => onOpenHeaderModal?.('translate'),
                  },
                  {
                    label: 'Test trình độ',
                    bg: 'bg-[#E3F2DC]',
                    icon: <Signpost className="w-4 h-4 text-[#1E5B3A]" />,
                    onClick: () => setPlacementOpen(true),
                  },
                  {
                    label: 'Mở khóa VIP',
                    bg: 'bg-[#FEF3C7]',
                    icon: <Crown className="w-4 h-4 text-[#B45309]" />,
                    onClick: () => onOpenHeaderModal?.('vip'),
                  },
                ].map((tool) => (
                  <button
                    key={tool.label}
                    type="button"
                    onClick={tool.onClick}
                    className="p-2.5 rounded-2xl border border-[#EADFCC] bg-[#FFFDF9] hover:bg-[#FFF3E0]/70 text-left flex items-center gap-2.5 cursor-pointer transition-colors"
                  >
                    <span className={`w-8 h-8 rounded-xl ${tool.bg} flex items-center justify-center shrink-0`}>
                      {tool.icon}
                    </span>
                    <span className="text-xs font-extrabold text-[#2B2118] line-clamp-1">
                      {tool.label}
                    </span>
                  </button>
                ))}
              </div>

              {/* Tra cứu nhanh bottom row */}
              <div className="space-y-2 pt-1">
                <div className="p-2 rounded-2xl bg-[#FFF9F0] border border-[#EADFCC] flex flex-wrap sm:flex-nowrap items-center gap-2">
                  <img
                    src={GOAT_LOGO_SRC}
                    alt="Dê An An"
                    referrerPolicy="no-referrer"
                    className="w-7 h-7 rounded-full border border-[#EADFCC] shrink-0"
                  />
                  <span className="px-2.5 py-1 rounded-full bg-[#1E5B3A] text-white text-[10px] font-extrabold whitespace-nowrap shrink-0">
                    Tra cứu nhanh:
                  </span>
                  <input
                    type="text"
                    value={quickToolQuery}
                    onChange={(e) => setQuickToolQuery(e.target.value)}
                    placeholder="Tra nhanh Pinyin, nghĩa, bộ thủ..."
                    aria-label="Tra cứu nhanh Pinyin, nghĩa hoặc bộ thủ"
                    className="flex-1 min-w-[120px] bg-transparent text-xs text-[#2B2118] placeholder:text-[#6E5F51]/75 focus:outline-none"
                  />
                </div>

                {quickToolQuery.trim() && (
                  <div className="p-2.5 rounded-2xl bg-white border border-[#EADFCC] space-y-1.5 text-xs">
                    {quickToolHits.words.length === 0 && quickToolHits.radicals.length === 0 ? (
                      <p className="text-[#6E5F51] text-center py-1">
                        Không có kết quả cho “{quickToolQuery.trim()}”.
                      </p>
                    ) : (
                      <>
                        {quickToolHits.words.map((w) => (
                          <button
                            key={w.id}
                            type="button"
                            onClick={() => onSelectWord(w)}
                            className="w-full text-left px-2.5 py-1.5 rounded-xl hover:bg-[#FFF3E0] flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <span>
                              <strong className="font-hanzi text-base mr-1.5">{w.hanzi}</strong>
                              <span className="text-[#C8282E] font-bold">{w.pinyin}</span>
                            </span>
                            <span className="text-[#6E5F51] truncate">{w.meaning}</span>
                          </button>
                        ))}
                        {quickToolHits.radicals.map((r) => (
                          <button
                            key={r.radical}
                            type="button"
                            onClick={() => setActiveToolTab('radicals')}
                            className="w-full text-left px-2.5 py-1.5 rounded-xl hover:bg-[#E3F2DC]/60 flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <span>
                              <strong className="font-hanzi text-base text-[#1E5B3A] mr-1.5">
                                {r.radical}
                              </strong>
                              <span className="font-bold text-[#2B2118]">{r.sinoViet}</span>
                            </span>
                            <span className="text-[#6E5F51] truncate">{r.meaning}</span>
                          </button>
                        ))}
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* 3. Thẻ "Vinh danh" (Chỉ hiển thị bảng xếp hạng thật từ Firestore) */}
          <section
            data-testid="home-leaderboard-card"
            className="rounded-3xl bg-white border border-[#EADFCC] overflow-hidden shadow-[0_8px_24px_-14px_rgba(43,33,24,0.1)]"
          >
            <div aria-hidden="true" className="h-2.5 w-full candy-cane-strip" />
            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-[#F6C453]" />
                  <h2 className="font-serif-vn text-lg font-extrabold text-[#2B2118]">
                    Vinh danh
                  </h2>
                  <button
                    type="button"
                    aria-label="Thông tin bảng vinh danh"
                    onClick={() => setLeaderInfoOpen((p) => !p)}
                    className="text-[#6E5F51] hover:text-[#1E5B3A] cursor-pointer"
                  >
                    <Info className="w-4 h-4" />
                  </button>
                </div>

                {/* Điểm cao / Chuỗi ngày */}
                <div className="flex items-center gap-1 bg-[#FFF9F0] border border-[#EADFCC] p-1 rounded-full">
                  {(
                    [
                      { id: 'points', label: 'Điểm cao' },
                      { id: 'streak', label: 'Chuỗi ngày' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      data-testid={`leaderboard-tab-${tab.id}`}
                      onClick={() => setLeaderSortMode(tab.id)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold transition-colors cursor-pointer ${
                        leaderSortMode === tab.id
                          ? 'bg-[#C8282E] text-white'
                          : 'text-[#6E5F51] hover:text-[#2B2118]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {leaderInfoOpen && (
                <p className="p-2.5 rounded-2xl bg-[#FFF3E0] border border-[#EADFCC] text-[11px] text-[#6E5F51]">
                  Bảng vinh danh hiển thị thứ hạng thật của các học viên đã đăng nhập theo điểm tích lũy và chuỗi ngày học đều đặn.
                </p>
              )}

              {realLeaderboardRows.length === 0 ? (
                <div
                  data-testid="home-leaderboard-empty"
                  className="p-5 rounded-2xl bg-[#FFFDF9] border border-[#EADFCC] text-center space-y-2"
                >
                  <p className="text-xs font-bold text-[#2B2118]">
                    Chưa có học viên nào trên bảng vinh danh
                  </p>
                  <p className="text-[11px] text-[#6E5F51]">
                    Đăng nhập tài khoản và hoàn thành bài học hoặc thi thử để ghi danh thật lên bảng xếp hạng.
                  </p>
                </div>
              ) : (
                <>
                  {/* Podium Top 3 (#2 left, #1 center tallest, #3 right) */}
                  <div className="grid grid-cols-3 gap-2 items-end pt-2">
                    {/* Rank 2 */}
                    {top3[1] ? (
                      <div className="rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] p-2.5 text-center space-y-1.5">
                        <div className="mx-auto w-10 h-10 rounded-full border-2 border-[#60A5FA] font-extrabold text-xs text-[#1E3A8A] flex items-center justify-center" style={{ backgroundColor: top3[1].avatarBg }}>
                          {top3[1].initials}
                        </div>
                        <p className="text-xs font-extrabold text-[#2B2118] truncate">{top3[1].name}</p>
                        <span className="inline-block px-2 py-0.5 rounded-full bg-[#C8282E] text-white font-mono-num text-[10px] font-extrabold">
                          {top3[1].points} đ
                        </span>
                        <div className="flex items-center justify-center gap-1 text-[10px] font-bold text-[#6E5F51]">
                          <Flame className="w-3 h-3 text-[#C8282E]" />
                          <span>{top3[1].streakDays} ngày</span>
                        </div>
                        <p className="font-mono-num text-xl font-black text-[#2563EB] leading-none">2</p>
                      </div>
                    ) : (
                      <div aria-hidden="true" />
                    )}

                    {/* Rank 1 */}
                    {top3[0] && (
                      <div className="rounded-2xl bg-[#FEF3C7] border-2 border-[#F6C453] p-3 text-center space-y-1.5 shadow-sm">
                        <div className="flex justify-center">
                          <Crown className="w-5 h-5 text-[#B45309] fill-[#F6C453]" />
                        </div>
                        <div className="mx-auto w-12 h-12 rounded-full border-2 border-[#D97706] font-extrabold text-sm text-[#2B2118] flex items-center justify-center" style={{ backgroundColor: top3[0].avatarBg }}>
                          {top3[0].initials}
                        </div>
                        <div className="flex items-center justify-center gap-1">
                          <p className="text-xs font-extrabold text-[#2B2118] truncate">{top3[0].name}</p>
                          {top3[0].isCurrentUser && (
                            <span className="px-1.5 py-0.2 rounded-full bg-[#1E5B3A] text-white text-[9px] font-extrabold shrink-0">
                              Bạn
                            </span>
                          )}
                        </div>
                        <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#C8282E] text-white font-mono-num text-[11px] font-extrabold">
                          {top3[0].points} đ
                        </span>
                        <div className="flex items-center justify-center gap-1 text-[10px] font-bold text-[#6E5F51]">
                          <Flame className="w-3 h-3 text-[#C8282E]" />
                          <span>{top3[0].streakDays} ngày</span>
                        </div>
                        <p className="font-mono-num text-2xl font-black text-[#B45309] leading-none">1</p>
                      </div>
                    )}

                    {/* Rank 3 */}
                    {top3[2] ? (
                      <div className="rounded-2xl bg-[#E3F2DC] border border-[#BBF7D0] p-2.5 text-center space-y-1.5">
                        <div className="mx-auto w-10 h-10 rounded-full border-2 border-[#1E5B3A] font-extrabold text-xs text-[#1E5B3A] flex items-center justify-center" style={{ backgroundColor: top3[2].avatarBg }}>
                          {top3[2].initials}
                        </div>
                        <p className="text-xs font-extrabold text-[#2B2118] truncate">{top3[2].name}</p>
                        <span className="inline-block px-2 py-0.5 rounded-full bg-[#C8282E] text-white font-mono-num text-[10px] font-extrabold">
                          {top3[2].points} đ
                        </span>
                        <div className="flex items-center justify-center gap-1 text-[10px] font-bold text-[#6E5F51]">
                          <Flame className="w-3 h-3 text-[#C8282E]" />
                          <span>{top3[2].streakDays} ngày</span>
                        </div>
                        <p className="font-mono-num text-xl font-black text-[#1E5B3A] leading-none">3</p>
                      </div>
                    ) : (
                      <div aria-hidden="true" />
                    )}
                  </div>

                  {/* Ranks 4–8 */}
                  {ranks4To8.length > 0 && (
                    <div className="divide-y divide-[#EADFCC]/70">
                      {ranks4To8.map((row) => (
                        <div
                          key={row.uid}
                          className="py-2 flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="w-6 h-6 rounded-full bg-[#FFF3E0] border border-[#EADFCC] font-mono-num text-[11px] font-extrabold text-[#2B2118] flex items-center justify-center shrink-0">
                              {row.rank}
                            </span>
                            <div
                              className="w-7 h-7 rounded-full border border-[#EADFCC] text-[10px] font-extrabold text-[#2B2118] flex items-center justify-center shrink-0"
                              style={{ backgroundColor: row.avatarBg }}
                            >
                              {row.initials}
                            </div>
                            <span className="text-xs font-extrabold text-[#2B2118] truncate">
                              {row.name}
                            </span>
                            {row.isCurrentUser && (
                              <span className="px-1.5 py-0.5 rounded-full bg-[#1E5B3A] text-white text-[9px] font-extrabold shrink-0">
                                Bạn
                              </span>
                            )}
                            <span className="text-[10px] font-bold text-[#6E5F51] inline-flex items-center gap-0.5 shrink-0">
                              <Flame className="w-3 h-3 text-[#C8282E]" />
                              <span>{row.streakDays}</span>
                            </span>
                          </div>
                          <span className="font-mono-num text-[11px] font-extrabold text-[#C8282E] shrink-0">
                            {row.points} đ
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}

              {/* Leaderboard footer buttons */}
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    if (profile && profile.uid !== 'demo-preview') onOpenProgress?.();
                    else onOpenAccount?.();
                  }}
                  className="w-full min-h-[40px] px-4 rounded-full bg-[#F6C453] hover:bg-[#EBB63E] text-[#2B2118] text-xs font-extrabold cursor-pointer transition-colors"
                >
                  {profile && profile.uid !== 'demo-preview'
                    ? 'Xem vị trí & Tiến độ của bạn'
                    : 'Đăng nhập để vào bảng vàng'}
                </button>
                <button
                  type="button"
                  data-testid="open-top50-btn"
                  onClick={() => setTop50Open(true)}
                  className="w-full min-h-[38px] px-4 rounded-full border border-[#1E5B3A] bg-white hover:bg-[#E3F2DC]/45 text-[#1E5B3A] text-xs font-extrabold cursor-pointer transition-colors"
                >
                  Xem bảng Top 50 &gt;
                </button>
              </div>
            </div>
          </section>

          {/* 4. Thẻ "Từ vựng ngẫu nhiên" */}
          <section
            data-testid="home-random-vocab-card"
            className="rounded-3xl bg-white border border-[#EADFCC] p-5 shadow-[0_8px_24px_-14px_rgba(43,33,24,0.1)] space-y-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="font-serif-vn text-base sm:text-lg font-extrabold text-[#2B2118]">
                  Từ vựng ngẫu nhiên
                </h2>
                {currentSpotlight && (
                  <span className="px-2 py-0.5 rounded-full bg-[#E3F2DC] text-[#1E5B3A] text-[10px] font-extrabold">
                    HSK {currentSpotlight.hskLevel}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  aria-label="Từ vựng trước"
                  data-testid="spotlight-prev-btn"
                  disabled={spotlightPool.length <= 1}
                  onClick={() =>
                    setSpotlightIndex((i) => cycleSpotlightIndex(i, -1, spotlightPool.length))
                  }
                  className="w-7 h-7 rounded-full border border-[#EADFCC] bg-[#FFF9F0] hover:bg-[#FFF3E0] disabled:opacity-40 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-4 h-4 text-[#2B2118]" />
                </button>
                <button
                  type="button"
                  aria-label="Từ vựng tiếp theo"
                  data-testid="spotlight-next-btn"
                  disabled={spotlightPool.length <= 1}
                  onClick={() =>
                    setSpotlightIndex((i) => cycleSpotlightIndex(i, 1, spotlightPool.length))
                  }
                  className="w-7 h-7 rounded-full border border-[#EADFCC] bg-[#FFF9F0] hover:bg-[#FFF3E0] disabled:opacity-40 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronRight className="w-4 h-4 text-[#2B2118]" />
                </button>
                <button
                  type="button"
                  disabled={publishedLessons.length === 0}
                  onClick={() => {
                    const target = publishedLessons[0];
                    if (target) onOpenLesson(target, 'vocab');
                  }}
                  className="min-h-[30px] px-3 rounded-full bg-[#C8282E] hover:bg-[#A91E23] disabled:opacity-40 text-white text-[11px] font-extrabold cursor-pointer disabled:cursor-not-allowed"
                >
                  Kho từ →
                </button>
              </div>
            </div>

            {!currentSpotlight ? (
              <div
                data-testid="home-random-vocab-empty"
                className="p-4 rounded-2xl bg-[#FFFDF9] border border-[#EADFCC] text-center space-y-1"
              >
                <p className="text-xs font-bold text-[#2B2118]">
                  Chưa có từ vựng nổi bật nào được đăng tải
                </p>
                <p className="text-[11px] text-[#6E5F51]">
                  Thêm từ vựng hoặc từ nổi bật trong Quản trị để hiển thị tại đây.
                </p>
              </div>
            ) : (
              <>
                {/* Multi-color dashed divider */}
                <div aria-hidden="true" className="grid grid-cols-6 gap-1.5 h-1">
                  <span className="rounded-full bg-[#C8282E]" />
                  <span className="rounded-full bg-[#F6C453]" />
                  <span className="rounded-full bg-[#1E5B3A]" />
                  <span className="rounded-full bg-[#60A5FA]" />
                  <span className="rounded-full bg-[#C8282E]" />
                  <span className="rounded-full bg-[#F6C453]" />
                </div>

                <div className="flex items-center justify-between gap-3">
                  {/* Illustration + Dashed Hanzi Grid */}
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-16 h-16 rounded-2xl bg-[#FFF3E0] border border-[#EADFCC] flex items-center justify-center shrink-0">
                      <SpotlightVisualSvg kind={currentSpotlight.visualKind} />
                    </div>

                    <div className="w-16 h-16 rounded-2xl bg-[#FFFDF9] border-2 border-dashed border-[#C8282E]/50 relative flex items-center justify-center shrink-0">
                      <span aria-hidden="true" className="absolute inset-y-0 left-1/2 border-l border-dashed border-[#EADFCC]" />
                      <span aria-hidden="true" className="absolute inset-x-0 top-1/2 border-t border-dashed border-[#EADFCC]" />
                      <span className="relative font-hanzi text-3xl font-bold text-[#2B2118]">
                        {currentSpotlight.hanzi}
                      </span>
                    </div>

                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm font-extrabold text-[#C8282E]">
                          {currentSpotlight.pinyin}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[#FFF3E0] text-[#8E5B24] text-[10px] font-extrabold">
                          {currentSpotlight.sinoViet}
                        </span>
                      </div>
                      <p className="text-sm font-bold text-[#2B2118] line-clamp-2">
                        {currentSpotlight.meaning}
                      </p>
                    </div>
                  </div>

                  <img
                    src={GOAT_MASCOT_HERO_SRC}
                    alt="Dê An An"
                    referrerPolicy="no-referrer"
                    className="hidden sm:block w-14 h-14 rounded-2xl border border-[#EADFCC] object-cover shrink-0"
                  />
                </div>

                {/* Cream Example Box */}
                <div className="p-3 rounded-2xl bg-[#FFF3E0] border border-[#EADFCC] flex items-center justify-between gap-2.5">
                  <p className="text-xs text-[#2B2118] leading-relaxed">
                    <strong className="font-hanzi text-sm">{currentSpotlight.exampleHanzi}</strong>{' '}
                    · <span className="text-[#C8282E] font-bold">{currentSpotlight.examplePinyin}</span>{' '}
                    — {currentSpotlight.exampleMeaning}
                  </p>
                  <button
                    type="button"
                    aria-label={`Nghe ví dụ ${currentSpotlight.exampleHanzi}`}
                    onClick={() => speakChinese(currentSpotlight.exampleHanzi)}
                    className="w-8 h-8 rounded-full bg-white border border-[#EADFCC] text-[#1E5B3A] hover:bg-[#E3F2DC] flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
              </>
            )}
          </section>

          {/* 5. Thẻ "1001 Bức thư" / "Từ lóng Gen Z" */}
          <section
            ref={lettersCardRef}
            data-testid="home-1001-letters-card"
            className="rounded-3xl bg-white border border-[#EADFCC] overflow-hidden shadow-[0_8px_24px_-14px_rgba(43,33,24,0.1)]"
          >
            <div className="p-5 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="letters-tab-btn"
                    onClick={() => {
                      setLetterMode('letters');
                      setLetterIndex(0);
                    }}
                    className={`min-h-[32px] px-3 rounded-full text-xs font-extrabold cursor-pointer transition-colors ${
                      letterMode === 'letters'
                        ? 'bg-[#1E5B3A] text-white'
                        : 'bg-[#FFF9F0] border border-[#EADFCC] text-[#2B2118]'
                    }`}
                  >
                    1001 Bức thư
                  </button>
                  <button
                    type="button"
                    data-testid="slang-tab-btn"
                    onClick={() => {
                      setLetterMode('slang');
                      setLetterIndex(0);
                    }}
                    className={`min-h-[32px] px-3 rounded-full text-xs font-extrabold cursor-pointer transition-colors ${
                      letterMode === 'slang'
                        ? 'bg-[#1E5B3A] text-white'
                        : 'bg-[#FFF9F0] border border-[#EADFCC] text-[#2B2118]'
                    }`}
                  >
                    Từ lóng Gen Z
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Bức thư trước"
                    onClick={() =>
                      setLetterIndex((i) => cycleSpotlightIndex(i, -1, letterList.length))
                    }
                    className="w-7 h-7 rounded-full border border-[#EADFCC] bg-[#FFF9F0] hover:bg-[#FFF3E0] flex items-center justify-center cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5 text-[#2B2118]" />
                  </button>
                  <button
                    type="button"
                    aria-label="Bức thư tiếp theo"
                    onClick={() =>
                      setLetterIndex((i) => cycleSpotlightIndex(i, 1, letterList.length))
                    }
                    className="w-7 h-7 rounded-full border border-[#EADFCC] bg-[#FFF9F0] hover:bg-[#FFF3E0] flex items-center justify-center cursor-pointer"
                  >
                    <ArrowRight className="w-3.5 h-3.5 text-[#2B2118]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenPracticeHub?.('stories')}
                    className="min-h-[30px] px-3 rounded-full bg-[#C8282E] hover:bg-[#A91E23] text-white text-[11px] font-extrabold cursor-pointer"
                  >
                    Xem thêm →
                  </button>
                </div>
              </div>

              {!currentLetter ? (
                <p className="text-xs text-[#6E5F51] py-4 text-center">
                  Chưa có nội dung nào trong mục này.
                </p>
              ) : (
                <>
                  <div className="flex items-center gap-2">
                    <img
                      src={GOAT_LOGO_SRC}
                      alt="Dê An An"
                      referrerPolicy="no-referrer"
                      className="w-7 h-7 rounded-full border border-[#EADFCC] shrink-0"
                    />
                    <span className="px-3 py-1 rounded-full bg-[#E3F2DC] text-[#1E5B3A] text-xs font-extrabold">
                      {currentLetter.tag}
                    </span>
                  </div>

                  {/* Character-by-character Hanzi with red Pinyin directly above each char */}
                  <div className="p-3 rounded-2xl bg-[#FFFDF9] border border-[#EADFCC] flex flex-wrap gap-x-1 gap-y-2 leading-none">
                    {currentLetter.tokens.map((tk, ti) => (
                      <span key={`${currentLetter.id}-${ti}`} className="inline-flex flex-col items-center">
                        <span className="text-[10px] font-bold text-[#C8282E] min-h-[13px]">
                          {tk.pinyin}
                        </span>
                        <span className="font-hanzi text-lg sm:text-[20px] font-bold text-[#2B2118] mt-0.5">
                          {tk.char}
                        </span>
                      </span>
                    ))}
                  </div>

                  <div className="p-3 rounded-2xl bg-[#FFF3E0] border border-[#EADFCC] text-xs font-semibold text-[#2B2118]">
                    {currentLetter.translation}
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        speakChinese(currentLetter.tokens.map((t) => t.char).join(''))
                      }
                      className="flex-1 min-h-[38px] px-4 rounded-full border border-[#EADFCC] bg-white hover:bg-[#FFF3E0] text-xs font-extrabold text-[#2B2118] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4 text-[#1E5B3A]" />
                      <span>Nghe</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSaveQuickWordToSrs?.(currentLetter.saveWord);
                        setSavedLetterIds((prev) => ({ ...prev, [currentLetter.id]: true }));
                      }}
                      className={`flex-1 min-h-[38px] px-4 rounded-full border text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                        savedLetterIds[currentLetter.id]
                          ? 'border-[#1E5B3A] bg-[#E3F2DC] text-[#1E5B3A]'
                          : 'border-[#EADFCC] bg-white hover:bg-[#FFF3E0] text-[#2B2118]'
                      }`}
                    >
                      {savedLetterIds[currentLetter.id] ? (
                        <BookmarkCheck className="w-4 h-4" />
                      ) : (
                        <BookmarkPlus className="w-4 h-4 text-[#C8282E]" />
                      )}
                      <span>
                        {savedLetterIds[currentLetter.id]
                          ? `Đã lưu "${currentLetter.saveWord.hanzi}" ✓`
                          : 'Lưu'}
                      </span>
                    </button>
                  </div>
                </>
              )}
            </div>
            <div aria-hidden="true" className="h-2.5 w-full candy-cane-strip" />
          </section>
        </aside>
      </div>

      {/* LỘ TRÌNH & TIẾN ĐỘ CÁ NHÂN (Full-width cân đối dưới lưới 2 cột) */}
      <section className="space-y-4">
        <HomeSectionHeader
          title="Lộ trình cá nhân & Thử thách hôm nay"
          linkLabel="Luyện 4 kỹ năng"
          onLinkClick={() => onOpenPracticeHub?.('overview')}
        />

        {/* Tiếp tục học + Ôn hôm nay + Thử thách 0/3 */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <ScrollCard className="p-5 space-y-3" data-testid="home-continue-card">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#1E5B3A] inline-flex items-center gap-1.5">
                <GraduationCap className="w-4 h-4" />
                <span>Tiếp tục học · {stageLabel}</span>
              </span>
              <button
                type="button"
                onClick={onOpenFocusMode}
                className="text-xs font-bold text-[#6E5F51] hover:text-[#1E5B3A] cursor-pointer"
              >
                Tập trung
              </button>
            </div>

            {loadingData ? (
              <p className="text-sm text-[#6E5F51]">Đang tải bài học...</p>
            ) : continueSummary ? (
              <>
                <div className="space-y-1">
                  <p className="text-xs font-bold text-[#C8282E]">
                    HSK {continueSummary.lesson.hskLevel} · Bài {continueSummary.lesson.order} ·{' '}
                    <span className="font-mono-num">{continueSummary.completionPercent}%</span>
                  </p>
                  <h3 className="font-serif-vn text-base font-extrabold text-[#2B2118] truncate">
                    {continueSummary.lesson.title}
                  </h3>
                </div>
                <QiProgressBar percent={continueSummary.completionPercent} heightClass="h-1.5" />
                <button
                  type="button"
                  data-testid="home-continue-btn"
                  onClick={() =>
                    onOpenLesson(
                      continueSummary.lesson,
                      continueSummary.nextTab as ContinueStepTab,
                    )
                  }
                  className="w-full min-h-[40px] px-4 rounded-full bg-[#1E5B3A] hover:bg-[#17462C] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Vào học ngay</span>
                </button>
              </>
            ) : (
              <p className="text-xs text-[#6E5F51]">Chưa có bài học nào được mở.</p>
            )}

            {cultivation.isBreakthroughBlockedByExam && cultivation.missingExamLevel && (
              <button
                type="button"
                disabled={!breakthroughEligibility?.allowed}
                onClick={() => onStartLevelExam(cultivation.missingExamLevel!)}
                className="w-full min-h-[38px] px-3 rounded-full bg-[#C8282E] text-white text-xs font-bold disabled:bg-[#6E5F51] cursor-pointer"
              >
                Thi tổng hợp HSK {cultivation.missingExamLevel}
              </button>
            )}
          </ScrollCard>

          <ScrollCard className="p-5 space-y-3" data-testid="home-review-card">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#C8282E] inline-flex items-center gap-1.5">
                <RotateCcw className="w-4 h-4" />
                <span>Ôn hôm nay (SRS)</span>
              </span>
              <span className="font-mono-num text-xs font-bold text-[#1E5B3A]">
                {cultivation.tuVi} điểm · {streakCount} ngày
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#6E5F51]">
              <strong className="font-mono-num text-lg text-[#C8282E]">{dueCount}</strong> từ đến hạn ·{' '}
              <strong className="font-mono-num text-[#1E5B3A]">{masteredCount}</strong> đã thuộc ·{' '}
              <strong className="font-mono-num text-[#2B2118]">{mistakeCount}</strong> từ sai
            </p>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={onOpenMistakes}
                className="flex-1 min-h-[40px] px-3 rounded-full border border-[#EADFCC] bg-[#FFF9F0] hover:bg-[#FFF3E0] text-xs font-extrabold text-[#2B2118] cursor-pointer"
              >
                Sổ từ sai ({mistakeCount})
              </button>
              <button
                type="button"
                data-testid="home-start-review-btn"
                onClick={onOpenReview}
                className="flex-1 min-h-[40px] px-3 rounded-full bg-[#C8282E] hover:bg-[#A91E23] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Bắt đầu ôn</span>
              </button>
            </div>
          </ScrollCard>

          <ScrollCard className="p-5 space-y-3" data-testid="home-daily-challenge">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-serif-vn text-sm sm:text-base font-extrabold text-[#2B2118]">
                  Thử thách hôm nay (+{DAILY_CHALLENGE_BONUS_POINTS} điểm)
                </h3>
                <p className="text-[11px] text-[#6E5F51]">
                  1 trắc nghiệm · 1 ghép câu · 1 ôn từ sai
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span
                  data-testid="daily-challenge-progress"
                  className="font-mono-num text-xs font-extrabold text-[#1E5B3A] bg-[#E3F2DC] px-2.5 py-1 rounded-full"
                >
                  {challengeSummary.progressLabel}
                </span>
                {challengeSummary.isAllDone && (
                  <span
                    data-testid="daily-challenge-completed-badge"
                    className="text-xs font-extrabold text-[#1E5B3A]"
                  >
                    Hoàn thành
                  </span>
                )}
              </div>
            </div>
            <QiProgressBar
              percent={Math.round((challengeSummary.completedCount / challengeSummary.totalCount) * 100)}
              heightClass="h-1.5"
            />
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                data-testid="challenge-quiz-btn"
                onClick={onStartQuizChallenge}
                className="p-2 rounded-xl border border-[#EADFCC] bg-[#FFF9F0] hover:bg-[#FFF3E0] text-left flex items-center gap-1.5 cursor-pointer"
              >
                {dailyChallenge.quizDone ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#1E5B3A] shrink-0" />
                ) : (
                  <Circle className="w-3.5 h-3.5 text-[#F6C453] shrink-0" />
                )}
                <span className="text-[11px] font-bold text-[#2B2118] truncate">Trắc nghiệm</span>
              </button>
              <button
                type="button"
                data-testid="challenge-sentence-btn"
                onClick={onStartSentenceChallenge}
                className="p-2 rounded-xl border border-[#EADFCC] bg-[#FFF9F0] hover:bg-[#FFF3E0] text-left flex items-center gap-1.5 cursor-pointer"
              >
                {dailyChallenge.sentenceDone ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#1E5B3A] shrink-0" />
                ) : (
                  <Puzzle className="w-3.5 h-3.5 text-[#F6C453] shrink-0" />
                )}
                <span className="text-[11px] font-bold text-[#2B2118] truncate">Ghép câu</span>
              </button>
              <button
                type="button"
                data-testid="challenge-mistake-btn"
                onClick={onStartMistakeChallenge}
                className="p-2 rounded-xl border border-[#EADFCC] bg-[#FFF9F0] hover:bg-[#FFF3E0] text-left flex items-center gap-1.5 cursor-pointer"
              >
                {dailyChallenge.mistakeDone ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#1E5B3A] shrink-0" />
                ) : (
                  <RotateCcw className="w-3.5 h-3.5 text-[#C8282E] shrink-0" />
                )}
                <span className="text-[11px] font-bold text-[#2B2118] truncate">Ôn từ sai</span>
              </button>
            </div>
          </ScrollCard>
        </div>

        {/* Chọn cấp HSK 1-3, 4-6, 7-9 + Danh sách bài học */}
        <div ref={levelPanelRef} data-testid="home-level-bands" className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {bandStats.map(({ band, lessonCount, wordCount }) => {
              const isSelected = activeBand.id === band.id;
              return (
                <button
                  key={band.id}
                  type="button"
                  data-testid={`level-band-card-${band.id}`}
                  aria-pressed={isSelected}
                  onClick={() => handleSelectBandCard(band.id, band.defaultLevel)}
                  className={`p-3.5 rounded-2xl border text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#E3F2DC] border-[#1E5B3A]'
                      : 'bg-white border-[#EADFCC] hover:bg-[#FFF3E0]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-serif-vn text-base font-extrabold text-[#2B2118]">
                      {band.title}
                    </span>
                    <span className="text-[11px] font-bold text-[#1E5B3A]">{band.subtitle}</span>
                  </div>
                  <p className="font-mono-num text-[11px] text-[#6E5F51] mt-1">
                    {lessonCount} bài · {wordCount} từ
                  </p>
                </button>
              );
            })}
          </div>

          <ScrollCard className="p-4 sm:p-5 space-y-3" data-testid="level-lessons-panel">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EADFCC]">
              <div>
                <h3 className="font-serif-vn text-base font-extrabold text-[#2B2118]">
                  {getNeutralHskLevelLabel(selectedLevel)}
                </h3>
                <p className="text-xs text-[#6E5F51]">{selectedLevelInfo.subtitle}</p>
              </div>
              <div className="flex items-center gap-1.5" role="tablist">
                {activeBand.levels.map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    role="tab"
                    aria-selected={selectedLevel === lvl}
                    data-testid={`level-tab-hsk-${lvl}`}
                    onClick={() => onSelectLevel(lvl)}
                    className={`min-h-[34px] px-3 rounded-full text-xs font-extrabold border cursor-pointer ${
                      selectedLevel === lvl
                        ? 'bg-[#1E5B3A] text-white border-[#1E5B3A]'
                        : 'bg-[#FFF9F0] text-[#2B2118] border-[#EADFCC]'
                    }`}
                  >
                    HSK {lvl}
                  </button>
                ))}
              </div>
            </div>

            {levelLessons.length === 0 ? (
              <p className="text-xs text-[#6E5F51] text-center py-4" data-testid="level-empty-state">
                HSK {selectedLevel} đang được cập nhật bài học mới.
              </p>
            ) : (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'all', label: `Tất cả (${levelLessons.length})` },
                        {
                          id: 'pending',
                          label: `Chưa xong (${levelLessons.length - completedLevelLessonCount})`,
                        },
                        { id: 'done', label: `Đã xong (${completedLevelLessonCount})` },
                      ] as const
                    ).map((chip) => (
                      <button
                        key={chip.id}
                        type="button"
                        onClick={() => onChangeStatusFilter(chip.id)}
                        className={`min-h-[32px] px-3 rounded-full text-xs font-bold border cursor-pointer ${
                          lessonStatusFilter === chip.id
                            ? 'bg-[#C8282E] text-white border-[#C8282E]'
                            : 'bg-[#FFF9F0] text-[#2B2118] border-[#EADFCC]'
                        }`}
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                  <span className="font-mono-num text-xs font-bold text-[#1E5B3A]">
                    {getLevelCompletionPercent(selectedLevel, publishedLessons, lessonProgressMap)}% hoàn thành
                  </span>
                </div>

                <div
                  data-testid="lesson-archive-list"
                  className="divide-y divide-[#EADFCC] max-h-[260px] overflow-y-auto pr-1"
                >
                  {filteredLevelLessons.map((lesson) => {
                    const count = words.filter((w) => w.lessonId === lesson.id).length;
                    const pct = getLessonCompletionPercent(lessonProgressMap[lesson.id]);
                    return (
                      <button
                        key={lesson.id}
                        type="button"
                        data-testid={`lesson-card-${lesson.id}`}
                        onClick={() => onOpenLesson(lesson, 'vocab')}
                        className="w-full text-left py-2.5 px-2 hover:bg-[#FFF3E0]/70 rounded-xl flex items-center justify-between gap-3 cursor-pointer"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-[#C8282E]">
                            HSK {lesson.hskLevel} · Bài {lesson.order} · {count} từ ({pct}%)
                          </p>
                          <p className="text-sm font-extrabold text-[#2B2118] truncate">
                            {lesson.title}
                          </p>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[#6E5F51] shrink-0" />
                      </button>
                    );
                  })}
                </div>

                {cumulativeLevelWordsCount > 0 && (
                  <button
                    type="button"
                    disabled={!selectedLevelEligibility.allowed}
                    onClick={() => onStartLevelExam(selectedLevel)}
                    className="w-full min-h-[40px] px-4 rounded-full bg-[#C8282E] hover:bg-[#A91E23] disabled:bg-[#6E5F51] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
                  >
                    {selectedLevelEligibility.allowed ? (
                      <FileCheck2 className="w-4 h-4" />
                    ) : (
                      <Lock className="w-4 h-4" />
                    )}
                    <span>
                      {!selectedLevelEligibility.meetsCooldown
                        ? `Kiểm tra tổng hợp HSK ${selectedLevel} · Chờ ${formatCooldownRemaining(selectedLevelEligibility.cooldownRemainingMs)}`
                        : selectedLevelPassedExam
                          ? `Đã đạt kiểm tra tổng hợp HSK ${selectedLevel} (${selectedLevelBestExam?.correctCount ?? LEVEL_EXAM_MIN_CORRECT}/${LEVEL_EXAM_TOTAL_QUESTIONS})`
                          : `Kiểm tra tổng hợp HSK ${selectedLevel} (${LEVEL_EXAM_TOTAL_QUESTIONS} câu)`}
                    </span>
                  </button>
                )}
              </div>
            )}
          </ScrollCard>
        </div>
      </section>

      {/* 4. KHU LIÊN KẾT NHANH (5 cột) + FOOTER */}
      <HomeFooter
        siteConfig={siteConfig}
        onQuickLink={handleQuickLink}
        onOpenVipModal={() => onOpenHeaderModal?.('vip')}
        onOpenHelpModal={() => onOpenHeaderModal?.('utilities')}
      />

      {/* INTERACTIVE MODALS FOR HOMEPAGE TOOLS & PREVIEWS */}
      <PlacementTestModal
        open={placementOpen}
        onClose={() => setPlacementOpen(false)}
        onSelectRecommendedLevel={(lvl) => handleSelectBandCard(getBandForLevel(lvl).id, lvl)}
      />

      <ChineseToolsModal
        activeTab={activeToolTab}
        onChangeTab={(t) => setActiveToolTab(t)}
        onClose={() => setActiveToolTab(null)}
      />

      <Top50LeaderboardModal
        open={top50Open}
        sortMode={leaderSortMode}
        leaderboardEntries={leaderboardEntries}
        currentUser={currentLeaderUser ?? undefined}
        onChangeSortMode={(m) => setLeaderSortMode(m)}
        onClose={() => setTop50Open(false)}
      />

      <BlogArticleModal
        post={activeBlogPost}
        onClose={() => setActiveBlogPost(null)}
        onPracticeNow={() => onOpenPracticeHub?.('overview')}
      />

      <ExamPdfPreviewModal
        exam={activePdfExam}
        onClose={() => setActivePdfExam(null)}
        onStartComputerExam={(exam) => handleLaunchHotExam(exam)}
      />
    </div>
  );
};
