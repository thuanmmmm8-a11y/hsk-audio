import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  ChevronDown,
  Crown,
  Ear,
  FileCheck2,
  FileText,
  Gamepad2,
  Globe,
  Grid2x2,
  Keyboard,
  Layers,
  LogIn,
  Menu,
  PenTool,
  Puzzle,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Store,
  Swords,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import { DEFAULT_SITE_HOME_CONFIG } from '../data/homeContent';
import type {
  Lesson,
  SiteHomeConfig,
  SrsProgress,
  TestResult,
  UserProfile,
  VocabWord,
} from '../types/hsk';
import type { GameId } from '../utils/gamesEngine';
import { buildMenuDescriptions, buildTopNavStats } from '../utils/navMenu';
import type { NotificationPermissionState, ReminderSettings } from '../utils/studyReminder';
import type { HeaderModalKind } from './HeaderUtilityModals';
import type { PracticeSubView } from './PracticeHubView';

const GOAT_LOGO_SRC = '/src/assets/images/goat_santa_logo_1796979828006.jpg';

export type TopActiveSection =
  | 'hsk_lessons'
  | 'vocab'
  | 'grammar'
  | 'reading'
  | 'practice_hub'
  | 'stories'
  | 'review'
  | 'exam'
  | 'sentence'
  | 'mistakes'
  | 'games'
  | 'progress'
  | 'admin';

type DropdownKey = 'learn' | 'practice' | 'games' | 'explore' | null;

interface NavDropdownItem {
  id: string;
  label: string;
  description: string;
  icon: React.ReactNode;
  active: boolean;
  onSelect: () => void;
}

interface TopNavbarProps {
  activeSection: TopActiveSection;
  selectedLevel: number;
  streakCount: number;
  lessons: Lesson[];
  words: VocabWord[];
  srsMap: Record<string, SrsProgress>;
  testResults: TestResult[];
  storiesCount?: number;
  siteConfig?: SiteHomeConfig;
  isAdminUser: boolean;
  profile: UserProfile | null;
  notificationPermission: NotificationPermissionState;
  reminderSettings: ReminderSettings;
  audioEnabled: boolean;
  onNavigateHome: () => void;
  onOpenHskLessons: () => void;
  onOpenVocab: () => void;
  onOpenGrammar: () => void;
  onOpenReading: () => void;
  onOpenPracticeHub: (subView?: PracticeSubView) => void;
  onOpenReview: () => void;
  onOpenExam: () => void;
  onOpenSentence: () => void;
  onOpenMistakes: () => void;
  onOpenGames: (gameId?: GameId | null) => void;
  onOpenProgress: () => void;
  onOpenAdmin: () => void;
  onOpenSearch: () => void;
  onOpenReminderSettings: () => void;
  onToggleAudio: () => void;
  onOpenAccount: () => void;
  onOpenHeaderModal: (modal: HeaderModalKind) => void;
  unreadNotificationCount: number;
  inboxOpen: boolean;
  onToggleInbox: () => void;
  onCloseInbox: () => void;
  inboxPopoverNode: React.ReactNode;
}

export const TopNavbar: React.FC<TopNavbarProps> = ({
  activeSection,
  selectedLevel,
  streakCount,
  lessons,
  words,
  srsMap,
  testResults,
  storiesCount = 8,
  siteConfig = DEFAULT_SITE_HOME_CONFIG,
  isAdminUser,
  profile,
  notificationPermission,
  reminderSettings,
  onNavigateHome,
  onOpenHskLessons,
  onOpenVocab,
  onOpenGrammar,
  onOpenReading,
  onOpenPracticeHub,
  onOpenReview,
  onOpenExam,
  onOpenSentence,
  onOpenMistakes,
  onOpenGames,
  onOpenProgress,
  onOpenAdmin,
  onOpenSearch,
  onOpenAccount,
  onOpenHeaderModal,
  unreadNotificationCount,
  inboxOpen,
  onToggleInbox,
  onCloseInbox,
  inboxPopoverNode,
}) => {
  const [openDropdown, setOpenDropdown] = useState<DropdownKey>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileExpandedGroup, setMobileExpandedGroup] = useState<
    'learn' | 'practice' | 'games' | 'explore' | null
  >('practice');
  const [logoImgFailed, setLogoImgFailed] = useState(false);

  const headerRef = useRef<HTMLElement | null>(null);
  const hoverTimerRef = useRef<number | null>(null);
  const openDropdownRef = useRef<DropdownKey>(null);
  const lastHoverOpenTimeRef = useRef<number>(0);
  const onCloseInboxRef = useRef(onCloseInbox);
  onCloseInboxRef.current = onCloseInbox;

  const setDropdown = (next: DropdownKey) => {
    openDropdownRef.current = next;
    setOpenDropdown(next);
  };

  const stats = useMemo(
    () =>
      buildTopNavStats({
        lessons,
        words,
        srsMap,
        testResults,
        selectedLevel,
      }),
    [lessons, words, srsMap, testResults, selectedLevel],
  );

  const descriptions = useMemo(
    () => buildMenuDescriptions(stats, selectedLevel, storiesCount, 8),
    [stats, selectedLevel, storiesCount],
  );

  const clearHoverTimer = () => {
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
  };

  const handleOpenHover = (key: Exclude<DropdownKey, null>) => {
    clearHoverTimer();
    if (openDropdownRef.current !== key) {
      lastHoverOpenTimeRef.current = Date.now();
      setDropdown(key);
    }
  };

  const handleTriggerClick = (key: Exclude<DropdownKey, null>) => {
    clearHoverTimer();
    const justOpenedByHover =
      openDropdownRef.current === key && Date.now() - lastHoverOpenTimeRef.current < 450;
    if (justOpenedByHover) {
      lastHoverOpenTimeRef.current = 0;
      return;
    }
    setDropdown(openDropdownRef.current === key ? null : key);
  };

  const handleScheduleCloseHover = () => {
    clearHoverTimer();
    hoverTimerRef.current = window.setTimeout(() => {
      lastHoverOpenTimeRef.current = 0;
      setDropdown(null);
    }, 140);
  };

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (headerRef.current && target && !headerRef.current.contains(target)) {
        lastHoverOpenTimeRef.current = 0;
        setDropdown(null);
        setMobileMenuOpen(false);
        onCloseInboxRef.current();
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        lastHoverOpenTimeRef.current = 0;
        setDropdown(null);
        setMobileMenuOpen(false);
        onCloseInboxRef.current();
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      clearHoverTimer();
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const closeAllMenus = (preserveInbox = false) => {
    clearHoverTimer();
    lastHoverOpenTimeRef.current = 0;
    setDropdown(null);
    setMobileMenuOpen(false);
    if (!preserveInbox) {
      onCloseInbox();
    }
  };

  const learnItems: NavDropdownItem[] = [
    {
      id: 'hsk_lessons',
      label: 'Bài học theo cấp HSK',
      description: descriptions.hskLessons,
      icon: <Layers className="w-5 h-5" />,
      active: activeSection === 'hsk_lessons',
      onSelect: () => {
        closeAllMenus();
        onOpenHskLessons();
      },
    },
    {
      id: 'vocab',
      label: 'Từ vựng',
      description: descriptions.vocab,
      icon: <BookOpen className="w-5 h-5" />,
      active: activeSection === 'vocab',
      onSelect: () => {
        closeAllMenus();
        onOpenVocab();
      },
    },
    {
      id: 'grammar',
      label: 'Ngữ pháp',
      description: descriptions.grammar,
      icon: <Sparkles className="w-5 h-5" />,
      active: activeSection === 'grammar',
      onSelect: () => {
        closeAllMenus();
        onOpenGrammar();
      },
    },
    {
      id: 'reading',
      label: 'Bài đọc',
      description: descriptions.reading,
      icon: <FileText className="w-5 h-5" />,
      active: activeSection === 'reading',
      onSelect: () => {
        closeAllMenus();
        onOpenReading();
      },
    },
  ];

  const practiceItems: NavDropdownItem[] = [
    {
      id: 'practice_hub',
      label: 'Luyện tập 4 kỹ năng',
      description: descriptions.practiceHub,
      icon: <Ear className="w-5 h-5" />,
      active: activeSection === 'practice_hub',
      onSelect: () => {
        closeAllMenus();
        onOpenPracticeHub('overview');
      },
    },
    {
      id: 'stories',
      label: 'Truyện HSK có Audio',
      description: descriptions.stories,
      icon: <BookOpen className="w-5 h-5" />,
      active: activeSection === 'stories',
      onSelect: () => {
        closeAllMenus();
        onOpenPracticeHub('stories');
      },
    },
    {
      id: 'review',
      label: 'Ôn hôm nay',
      description: descriptions.reviewToday,
      icon: <RotateCcw className="w-5 h-5" />,
      active: activeSection === 'review',
      onSelect: () => {
        closeAllMenus();
        onOpenReview();
      },
    },
    {
      id: 'exam',
      label: 'Kiểm tra',
      description: descriptions.exam,
      icon: <FileCheck2 className="w-5 h-5" />,
      active: activeSection === 'exam',
      onSelect: () => {
        closeAllMenus();
        onOpenExam();
      },
    },
    {
      id: 'sentence',
      label: 'Ghép câu',
      description: descriptions.sentence,
      icon: <Puzzle className="w-5 h-5" />,
      active: activeSection === 'sentence',
      onSelect: () => {
        closeAllMenus();
        onOpenSentence();
      },
    },
    {
      id: 'mistakes',
      label: 'Sổ từ sai',
      description: descriptions.mistakes,
      icon: <AlertTriangle className="w-5 h-5" />,
      active: activeSection === 'mistakes',
      onSelect: () => {
        closeAllMenus();
        onOpenMistakes();
      },
    },
  ];

  const gameItems: NavDropdownItem[] = [
    {
      id: 'game_pinyin_rain',
      label: 'Chém chữ Gõ Pinyin',
      description: 'Gõ nhanh Pinyin không dấu của chữ Hán đang rơi',
      icon: <Keyboard className="w-5 h-5" />,
      active: false,
      onSelect: () => {
        closeAllMenus();
        onOpenGames('pinyin_rain');
      },
    },
    {
      id: 'game_hanzi_stroke',
      label: 'Thần Bút Chém Chữ',
      description: 'Luyện vẽ tay đúng thứ tự nét bút thuận Hán tự',
      icon: <PenTool className="w-5 h-5" />,
      active: false,
      onSelect: () => {
        closeAllMenus();
        onOpenGames('hanzi_stroke');
      },
    },
    {
      id: 'game_sentence_bridge',
      label: 'Xây Cầu Ghép Câu',
      description: 'Chạm khối từ Hán xếp thành câu đúng ngữ pháp HSK',
      icon: <Puzzle className="w-5 h-5" />,
      active: false,
      onSelect: () => {
        closeAllMenus();
        onOpenGames('sentence_bridge');
      },
    },
    {
      id: 'game_pair_match',
      label: 'Nối Cặp Siêu Tốc',
      description: 'Lật thẻ ghép chữ Hán – nghĩa tiếng Việt trong 90 giây',
      icon: <Grid2x2 className="w-5 h-5" />,
      active: false,
      onSelect: () => {
        closeAllMenus();
        onOpenGames('pair_match');
      },
    },
    {
      id: 'game_wordle_hanngu',
      label: 'Đoán Từ Hán 6 Lượt',
      description: 'Suy luận Pinyin chuẩn từ gợi ý màu sắc qua 6 lượt',
      icon: <Sparkles className="w-5 h-5" />,
      active: false,
      onSelect: () => {
        closeAllMenus();
        onOpenGames('wordle_hanngu');
      },
    },
    {
      id: 'game_duel_1v1',
      label: 'Đấu Trường 1v1',
      description: 'Thử thách 15 giây/câu so kè điểm Elo cùng Bot HSK',
      icon: <Swords className="w-5 h-5" />,
      active: false,
      onSelect: () => {
        closeAllMenus();
        onOpenGames('duel_1v1');
      },
    },
  ];

  const exploreItems: NavDropdownItem[] = [
    {
      id: 'explore_stories',
      label: 'Kho Truyện Phân Cấp HSK 1–6',
      description: `${storiesCount} truyện nhiều chương kèm audio & lưu SRS`,
      icon: <BookOpen className="w-5 h-5" />,
      active: activeSection === 'stories',
      onSelect: () => {
        closeAllMenus();
        onOpenPracticeHub('stories');
      },
    },
    {
      id: 'explore_mindmap',
      label: 'Sơ Đồ Từ Ghép Hán Ngữ',
      description: 'Mở rộng mạng lưới từ ghép từ chữ Hán gốc',
      icon: <Layers className="w-5 h-5" />,
      active: false,
      onSelect: () => {
        closeAllMenus();
        onOpenGames('compound_mindmap');
      },
    },
    {
      id: 'explore_progress',
      label: 'Tiến độ & Bảng xếp hạng',
      description: 'Theo dõi tổng điểm, chuỗi ngày học và thành tích',
      icon: <Award className="w-5 h-5" />,
      active: activeSection === 'progress',
      onSelect: () => {
        closeAllMenus();
        onOpenProgress();
      },
    },
    {
      id: 'explore_guides',
      label: 'Cẩm nang luyện thi HSK',
      description: 'Chiến lược nghe, nói, đọc, viết giúp tối ưu điểm',
      icon: <Sparkles className="w-5 h-5" />,
      active: false,
      onSelect: () => {
        closeAllMenus();
        onOpenHeaderModal('utilities');
      },
    },
  ];

  const isLearnActive =
    activeSection === 'hsk_lessons' ||
    activeSection === 'vocab' ||
    activeSection === 'grammar' ||
    activeSection === 'reading';

  const isPracticeActive =
    activeSection === 'practice_hub' ||
    activeSection === 'stories' ||
    activeSection === 'review' ||
    activeSection === 'exam' ||
    activeSection === 'sentence' ||
    activeSection === 'mistakes';

  const isGamesActive = activeSection === 'games';

  const bellBadgeCount = Math.min(99, Math.max(0, unreadNotificationCount));

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-40 bg-[#FFFDF9]/95 backdrop-blur-sm border-b border-[#EADFCC] shadow-[0_2px_12px_-6px_rgba(43,33,24,0.08)]"
    >
      <div className="max-w-7xl mx-auto h-[68px] px-3 sm:px-6 flex items-center justify-between gap-3">
        {/* Left: Chibi Goat Logo + Site Name + Version Badge + Subtitle */}
        <button
          type="button"
          onClick={() => {
            closeAllMenus();
            onNavigateHome();
          }}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer group"
        >
          <div className="w-10 h-10 rounded-2xl bg-[#FFF9F0] border border-[#EADFCC] overflow-hidden flex items-center justify-center shrink-0">
            {!logoImgFailed ? (
              <img
                src={GOAT_LOGO_SRC}
                alt="Linh vật Dê An An"
                referrerPolicy="no-referrer"
                onError={() => setLogoImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="font-serif-vn text-base font-extrabold text-[#C8282E]">H</span>
            )}
          </div>
          <div className="leading-none">
            <div className="flex items-center gap-1.5">
              <span className="font-serif-vn text-base sm:text-lg font-extrabold tracking-tight text-[#C8282E] group-hover:text-[#A91E23] transition-colors">
                {siteConfig.brandName}
              </span>
              <span className="px-1.5 py-0.5 rounded-full bg-[#E3F2DC] text-[#1E5B3A] font-mono-num text-[10px] font-extrabold leading-none">
                3.0
              </span>
            </div>
            <span className="block text-[9.5px] font-bold tracking-[0.14em] uppercase text-[#6E5F51] mt-0.5">
              KHẢO THÍ THÔNG MINH
            </span>
          </div>
        </button>

        {/* Center: Desktop Nav (Học, Luyện, Game, Khám phá, Dịch, Hữu ích, Shop, Hội, VIP) */}
        <nav
          className="hidden xl:flex items-center gap-0.5 relative"
          aria-label="Điều hướng chính"
        >
          {/* Dropdown: Học */}
          <div
            className="relative"
            onMouseEnter={() => handleOpenHover('learn')}
            onMouseLeave={handleScheduleCloseHover}
          >
            <button
              type="button"
              data-testid="nav-trigger-learn"
              aria-expanded={openDropdown === 'learn'}
              aria-haspopup="true"
              onClick={() => handleTriggerClick('learn')}
              className={`min-h-[38px] px-2.5 py-1.5 rounded-full text-[13px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                openDropdown === 'learn' || isLearnActive
                  ? 'bg-[#E3F2DC] text-[#1E5B3A]'
                  : 'text-[#2B2118] hover:bg-[#FFF9F0] hover:text-[#1E5B3A]'
              }`}
            >
              <span>Học</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  openDropdown === 'learn' ? 'rotate-180' : ''
                }`}
              />
            </button>

            {openDropdown === 'learn' && (
              <div
                data-testid="mega-menu-learn"
                className="absolute left-0 top-full pt-2.5 z-50 w-[min(620px,calc(100vw-2rem))]"
              >
                <div className="bg-white rounded-3xl border border-[#EADFCC] shadow-[0_24px_60px_-15px_rgba(43,33,24,0.2)] overflow-hidden">
                  <div className="px-5 py-3 border-b border-[#EADFCC] flex items-center justify-between gap-3">
                    <span className="text-xs font-bold tracking-wider uppercase text-[#6E5F51]">
                      CHƯƠNG TRÌNH HỌC HSK
                    </span>
                    <span className="text-xs font-bold text-[#1E5B3A] bg-[#E3F2DC] px-2.5 py-0.5 rounded-full">
                      HSK 1–9 · {stats.publishedLessonCount} bài
                    </span>
                  </div>
                  <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {learnItems.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        data-testid={`mega-item-${item.id}`}
                        onClick={item.onSelect}
                        className={`group w-full text-left p-3 rounded-2xl border transition-colors flex items-start gap-3 cursor-pointer ${
                          item.active
                            ? 'bg-[#FFF9F0] border-[#EADFCC]'
                            : 'bg-white border-transparent hover:bg-[#FFF9F0] hover:border-[#EADFCC]'
                        }`}
                      >
                        <div className="w-10 h-10 rounded-xl border border-[#EADFCC] bg-[#FFF9F0] text-[#1E5B3A] flex items-center justify-center shrink-0">
                          {item.icon}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-[#2B2118] group-hover:text-[#C8282E] truncate">
                            {item.label}
                          </p>
                          <p className="text-xs text-[#6E5F51] mt-0.5 line-clamp-2">
                            {item.description}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Dropdown: Luyện (pill #E3F2DC + #1E5B3A when active) */}
          <div
            className="relative"
            onMouseEnter={() => handleOpenHover('practice')}
            onMouseLeave={handleScheduleCloseHover}
          >
            <button
              type="button"
              data-testid="nav-trigger-practice"
              aria-expanded={openDropdown === 'practice'}
              aria-haspopup="true"
              onClick={() => handleTriggerClick('practice')}
              className={`min-h-[38px] px-3 py-1.5 rounded-full text-[13px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                openDropdown === 'practice' || isPracticeActive
                  ? 'bg-[#E3F2DC] text-[#1E5B3A]'
                  : 'text-[#2B2118] hover:bg-[#FFF9F0] hover:text-[#1E5B3A]'
              }`}
            >
              <span>Luyện</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  openDropdown === 'practice' ? 'rotate-180' : ''
                }`}
              />
            </button>

            {openDropdown === 'practice' && (
              <div
                data-testid="mega-menu-practice"
                className="absolute left-1/2 -translate-x-1/2 top-full pt-2.5 z-50 w-[min(660px,calc(100vw-2rem))]"
              >
                <div className="bg-white rounded-3xl border border-[#EADFCC] shadow-[0_24px_60px_-15px_rgba(43,33,24,0.2)] overflow-hidden">
                  <div className="px-5 py-3 border-b border-[#EADFCC] flex items-center justify-between gap-3">
                    <span className="text-xs font-bold tracking-wider uppercase text-[#6E5F51]">
                      LUYỆN TẬP 4 KỸ NĂNG &amp; KHẢO THÍ
                    </span>
                    <span className="text-xs font-bold text-[#1E5B3A] bg-[#E3F2DC] px-2.5 py-0.5 rounded-full">
                      Cần ôn: {stats.dueWordCount} từ · Từ sai: {stats.mistakeWordCount}
                    </span>
                  </div>
                  <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {practiceItems.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        data-testid={`mega-item-${item.id}`}
                        onClick={item.onSelect}
                        className={`group w-full text-left p-3 rounded-2xl border transition-colors flex items-start gap-3 cursor-pointer ${
                          item.active
                            ? 'bg-[#E3F2DC]/45 border-[#C3DFBA]'
                            : 'bg-white border-transparent hover:bg-[#FFF9F0] hover:border-[#EADFCC]'
                        }`}
                      >
                        <div className="w-10 h-10 rounded-xl border border-[#EADFCC] bg-[#FFF9F0] text-[#C8282E] flex items-center justify-center shrink-0">
                          {item.icon}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-[#2B2118] group-hover:text-[#1E5B3A] truncate">
                            {item.label}
                          </p>
                          <p className="text-xs text-[#6E5F51] mt-0.5 line-clamp-2">
                            {item.description}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                  <div className="px-5 py-3 bg-[#FFF9F0] border-t border-[#EADFCC] flex items-center justify-between gap-3">
                    <span className="text-xs font-medium text-[#6E5F51]">
                      Chuỗi chuyên cần: {streakCount} ngày liên tục
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        closeAllMenus();
                        onOpenPracticeHub('overview');
                      }}
                      className="min-h-[36px] px-4 py-1.5 rounded-full bg-[#1E5B3A] hover:bg-[#17462C] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>Vào Luyện 4 Kỹ Năng</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Dropdown: Game */}
          <div
            className="relative"
            onMouseEnter={() => handleOpenHover('games')}
            onMouseLeave={handleScheduleCloseHover}
          >
            <button
              type="button"
              data-testid="nav-trigger-games"
              aria-expanded={openDropdown === 'games'}
              aria-haspopup="true"
              onClick={() => handleTriggerClick('games')}
              className={`min-h-[38px] px-2.5 py-1.5 rounded-full text-[13px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                openDropdown === 'games' || isGamesActive
                  ? 'bg-[#E3F2DC] text-[#1E5B3A]'
                  : 'text-[#2B2118] hover:bg-[#FFF9F0] hover:text-[#1E5B3A]'
              }`}
            >
              <span>Game</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  openDropdown === 'games' ? 'rotate-180' : ''
                }`}
              />
            </button>

            {openDropdown === 'games' && (
              <div
                data-testid="mega-menu-games"
                className="absolute left-1/2 -translate-x-1/2 top-full pt-2.5 z-50 w-[min(660px,calc(100vw-2rem))]"
              >
                <div className="bg-white rounded-3xl border border-[#EADFCC] shadow-[0_24px_60px_-15px_rgba(43,33,24,0.2)] overflow-hidden">
                  <div className="px-5 py-3 border-b border-[#EADFCC] flex items-center justify-between gap-3">
                    <span className="text-xs font-bold tracking-wider uppercase text-[#6E5F51]">
                      KHO TRÒ CHƠI HSK 1–9
                    </span>
                    <span className="text-xs font-bold text-[#1E5B3A] bg-[#E3F2DC] px-2.5 py-0.5 rounded-full">
                      8 trò chơi tương tác
                    </span>
                  </div>
                  <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {gameItems.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        data-testid={`mega-item-${item.id}`}
                        onClick={item.onSelect}
                        className="group w-full text-left p-3 rounded-2xl border bg-white border-transparent hover:bg-[#FFF9F0] hover:border-[#EADFCC] transition-colors flex items-start gap-3 cursor-pointer"
                      >
                        <div className="w-10 h-10 rounded-xl border border-[#EADFCC] bg-[#FFF9F0] text-[#C8282E] flex items-center justify-center shrink-0">
                          {item.icon}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-[#2B2118] group-hover:text-[#C8282E] truncate">
                            {item.label}
                          </p>
                          <p className="text-xs text-[#6E5F51] mt-0.5 line-clamp-2">
                            {item.description}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                  <div className="px-5 py-3 bg-[#FFF9F0] border-t border-[#EADFCC] flex items-center justify-between gap-3">
                    <span className="text-xs font-medium text-[#6E5F51]">
                      {descriptions.games}
                    </span>
                    <button
                      type="button"
                      data-testid="mega-view-all-games"
                      onClick={() => {
                        closeAllMenus();
                        onOpenGames(null);
                      }}
                      className="min-h-[36px] px-4 py-1.5 rounded-full bg-[#C8282E] hover:bg-[#A91E23] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>Xem tất cả Game</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Dropdown: Khám phá */}
          <div
            className="relative"
            onMouseEnter={() => handleOpenHover('explore')}
            onMouseLeave={handleScheduleCloseHover}
          >
            <button
              type="button"
              data-testid="nav-trigger-explore"
              aria-expanded={openDropdown === 'explore'}
              aria-haspopup="true"
              onClick={() => handleTriggerClick('explore')}
              className={`min-h-[38px] px-2.5 py-1.5 rounded-full text-[13px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                openDropdown === 'explore'
                  ? 'bg-[#E3F2DC] text-[#1E5B3A]'
                  : 'text-[#2B2118] hover:bg-[#FFF9F0] hover:text-[#1E5B3A]'
              }`}
            >
              <span>Khám phá</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  openDropdown === 'explore' ? 'rotate-180' : ''
                }`}
              />
            </button>

            {openDropdown === 'explore' && (
              <div
                data-testid="mega-menu-explore"
                className="absolute left-1/2 -translate-x-1/2 top-full pt-2.5 z-50 w-[min(560px,calc(100vw-2rem))]"
              >
                <div className="bg-white rounded-3xl border border-[#EADFCC] shadow-[0_24px_60px_-15px_rgba(43,33,24,0.2)] p-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {exploreItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={item.onSelect}
                      className="group w-full text-left p-3 rounded-2xl border bg-white border-transparent hover:bg-[#FFF9F0] hover:border-[#EADFCC] transition-colors flex items-start gap-3 cursor-pointer"
                    >
                      <div className="w-10 h-10 rounded-xl border border-[#EADFCC] bg-[#FFF9F0] text-[#1E5B3A] flex items-center justify-center shrink-0">
                        {item.icon}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-[#2B2118] group-hover:text-[#1E5B3A] truncate">
                          {item.label}
                        </p>
                        <p className="text-xs text-[#6E5F51] mt-0.5 line-clamp-2">
                          {item.description}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Direct Links: Dịch, Hữu ích, Shop, Hội */}
          <button
            type="button"
            data-testid="nav-link-translate"
            onClick={() => {
              closeAllMenus();
              onOpenHeaderModal('translate');
            }}
            className="min-h-[38px] px-2.5 py-1.5 rounded-full text-[13px] font-bold text-[#2B2118] hover:bg-[#FFF9F0] hover:text-[#1E5B3A] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            Dịch
          </button>

          <button
            type="button"
            data-testid="nav-link-utilities"
            onClick={() => {
              closeAllMenus();
              onOpenHeaderModal('utilities');
            }}
            className="min-h-[38px] px-2.5 py-1.5 rounded-full text-[13px] font-bold text-[#2B2118] hover:bg-[#FFF9F0] hover:text-[#1E5B3A] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            Hữu ích
          </button>

          <button
            type="button"
            data-testid="nav-link-shop"
            onClick={() => {
              closeAllMenus();
              onOpenHeaderModal('shop');
            }}
            className="min-h-[38px] px-2.5 py-1.5 rounded-full text-[13px] font-bold text-[#2B2118] hover:bg-[#FFF9F0] hover:text-[#1E5B3A] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            Shop
          </button>

          <button
            type="button"
            data-testid="nav-link-progress"
            onClick={() => {
              closeAllMenus();
              onOpenProgress();
            }}
            className={`min-h-[38px] px-2.5 py-1.5 rounded-full text-[13px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              activeSection === 'progress'
                ? 'bg-[#E3F2DC] text-[#1E5B3A]'
                : 'text-[#2B2118] hover:bg-[#FFF9F0] hover:text-[#1E5B3A]'
            }`}
          >
            Hội
          </button>

          {isAdminUser && (
            <button
              type="button"
              data-testid="nav-link-admin"
              onClick={() => {
                closeAllMenus();
                onOpenAdmin();
              }}
              className={`min-h-[38px] px-2.5 py-1.5 rounded-full text-[13px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                activeSection === 'admin'
                  ? 'bg-[#E3F2DC] text-[#1E5B3A]'
                  : 'text-[#2B2118] hover:bg-[#FFF9F0] hover:text-[#1E5B3A]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Quản trị</span>
            </button>
          )}

          {/* Golden Pill: VIP */}
          <button
            type="button"
            data-testid="nav-btn-vip"
            onClick={() => {
              closeAllMenus();
              onOpenHeaderModal('vip');
            }}
            className="ml-1 min-h-[36px] px-3.5 py-1.5 rounded-full bg-[#F6C453] hover:bg-[#EBB63E] text-[#2B2118] text-[13px] font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-xs transition-colors cursor-pointer"
          >
            <Crown className="w-3.5 h-3.5" />
            <span>VIP</span>
          </button>
        </nav>

        {/* Right: 3 Outline Circles (Search, Globe, Bell with red badge) + Red Account Circle + Mobile Menu */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            data-testid="header-search-btn"
            onClick={() => {
              closeAllMenus();
              onOpenSearch();
            }}
            aria-label="Tìm kiếm bài học và từ vựng"
            title="Tìm kiếm bài học & từ vựng (Ctrl+K)"
            className="w-10 h-10 rounded-full border border-[#EADFCC] bg-white hover:bg-[#FFF9F0] text-[#2B2118] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <Search className="w-4 h-4" />
          </button>

          <button
            type="button"
            data-testid="header-globe-btn"
            onClick={() => {
              closeAllMenus();
              onOpenHeaderModal('locale');
            }}
            aria-label="Chọn cấp độ HSK và âm thanh"
            title={`Đang chọn HSK ${selectedLevel}`}
            className="hidden sm:flex w-10 h-10 rounded-full border border-[#EADFCC] bg-white hover:bg-[#FFF9F0] text-[#2B2118] items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <Globe className="w-4 h-4" />
          </button>

          <div className="relative">
            <button
              type="button"
              data-testid="header-reminder-btn"
              aria-expanded={inboxOpen}
              aria-haspopup="dialog"
              onClick={() => {
                closeAllMenus(true);
                onToggleInbox();
              }}
              aria-label={
                bellBadgeCount > 0
                  ? `Hộp thư thông báo (${bellBadgeCount} chưa đọc)`
                  : 'Hộp thư thông báo'
              }
              title={
                notificationPermission === 'granted' && reminderSettings.enabled
                  ? `Hộp thư & Nhắc nhở (${reminderSettings.reminderTime})`
                  : 'Hộp thư thông báo & Nhắc nhở'
              }
              className={`relative w-10 h-10 rounded-full border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                inboxOpen
                  ? 'border-[#1E5B3A] bg-[#E3F2DC] text-[#1E5B3A]'
                  : 'border-[#EADFCC] bg-white hover:bg-[#FFF9F0] text-[#2B2118]'
              }`}
            >
              <Bell className="w-4 h-4" />
              {bellBadgeCount > 0 && (
                <span
                  data-testid="header-bell-badge"
                  className="absolute -top-1 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#C8282E] text-white font-mono-num text-[10px] font-bold flex items-center justify-center border-2 border-white"
                >
                  {bellBadgeCount}
                </span>
              )}
            </button>
            {inboxPopoverNode}
          </div>

          <button
            type="button"
            data-testid="header-account-btn"
            onClick={() => {
              closeAllMenus();
              onOpenAccount();
            }}
            aria-label={profile ? `Tài khoản: ${profile.displayName}` : 'Đăng nhập tài khoản'}
            title={profile ? profile.displayName : 'Đăng nhập'}
            className="w-10 h-10 rounded-full bg-[#C8282E] hover:bg-[#A91E23] text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer shadow-xs"
          >
            {profile ? <UserIcon className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
          </button>

          {/* Mobile/Tablet Hamburger */}
          <button
            type="button"
            data-testid="mobile-menu-toggle"
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Đóng menu điều hướng' : 'Mở menu điều hướng'}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="xl:hidden w-10 h-10 rounded-2xl border border-[#EADFCC] bg-white text-[#2B2118] hover:bg-[#FFF9F0] flex items-center justify-center shrink-0 cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile/Tablet Accordion Drawer */}
      {mobileMenuOpen && (
        <div
          data-testid="mobile-nav-drawer"
          className="xl:hidden bg-white border-t border-[#EADFCC] shadow-xl max-h-[calc(100dvh-4.25rem)] overflow-y-auto px-4 py-3 space-y-2"
        >
          {/* Học */}
          <div className="rounded-2xl border border-[#EADFCC] overflow-hidden bg-[#FFF9F0]/60">
            <button
              type="button"
              onClick={() => setMobileExpandedGroup((p) => (p === 'learn' ? null : 'learn'))}
              className={`w-full min-h-[44px] px-4 py-2 flex items-center justify-between text-left text-sm font-bold cursor-pointer ${
                mobileExpandedGroup === 'learn' || isLearnActive
                  ? 'bg-[#E3F2DC] text-[#1E5B3A]'
                  : 'text-[#2B2118]'
              }`}
            >
              <span>Học ({stats.publishedLessonCount} bài)</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform ${
                  mobileExpandedGroup === 'learn' ? 'rotate-180' : ''
                }`}
              />
            </button>
            {mobileExpandedGroup === 'learn' && (
              <div className="p-2 space-y-1 bg-white border-t border-[#EADFCC]">
                {learnItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.onSelect}
                    className="w-full text-left p-2.5 rounded-xl hover:bg-[#FFF9F0] flex items-center gap-3 cursor-pointer"
                  >
                    <span className="text-[#1E5B3A]">{item.icon}</span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#2B2118]">{item.label}</p>
                      <p className="text-xs text-[#6E5F51]">{item.description}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Luyện */}
          <div className="rounded-2xl border border-[#EADFCC] overflow-hidden bg-[#FFF9F0]/60">
            <button
              type="button"
              onClick={() => setMobileExpandedGroup((p) => (p === 'practice' ? null : 'practice'))}
              className={`w-full min-h-[44px] px-4 py-2 flex items-center justify-between text-left text-sm font-bold cursor-pointer ${
                mobileExpandedGroup === 'practice' || isPracticeActive
                  ? 'bg-[#E3F2DC] text-[#1E5B3A]'
                  : 'text-[#2B2118]'
              }`}
            >
              <span>Luyện 4 kỹ năng &amp; Khảo thí</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform ${
                  mobileExpandedGroup === 'practice' ? 'rotate-180' : ''
                }`}
              />
            </button>
            {mobileExpandedGroup === 'practice' && (
              <div className="p-2 space-y-1 bg-white border-t border-[#EADFCC]">
                {practiceItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.onSelect}
                    className="w-full text-left p-2.5 rounded-xl hover:bg-[#FFF9F0] flex items-center gap-3 cursor-pointer"
                  >
                    <span className="text-[#C8282E]">{item.icon}</span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#2B2118]">{item.label}</p>
                      <p className="text-xs text-[#6E5F51]">{item.description}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Game */}
          <div className="rounded-2xl border border-[#EADFCC] overflow-hidden bg-[#FFF9F0]/60">
            <button
              type="button"
              onClick={() => setMobileExpandedGroup((p) => (p === 'games' ? null : 'games'))}
              className={`w-full min-h-[44px] px-4 py-2 flex items-center justify-between text-left text-sm font-bold cursor-pointer ${
                mobileExpandedGroup === 'games' || isGamesActive
                  ? 'bg-[#E3F2DC] text-[#1E5B3A]'
                  : 'text-[#2B2118]'
              }`}
            >
              <span>Game (8 trò chơi HSK)</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform ${
                  mobileExpandedGroup === 'games' ? 'rotate-180' : ''
                }`}
              />
            </button>
            {mobileExpandedGroup === 'games' && (
              <div className="p-2 space-y-1 bg-white border-t border-[#EADFCC]">
                {gameItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.onSelect}
                    className="w-full text-left p-2.5 rounded-xl hover:bg-[#FFF9F0] flex items-center gap-3 cursor-pointer"
                  >
                    <span className="text-[#C8282E]">{item.icon}</span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#2B2118]">{item.label}</p>
                      <p className="text-xs text-[#6E5F51]">{item.description}</p>
                    </div>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    closeAllMenus();
                    onOpenGames(null);
                  }}
                  className="w-full min-h-[40px] rounded-xl bg-[#C8282E] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>Xem tất cả trò chơi</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Quick grid for Dịch, Hữu ích, Shop, Hội, VIP */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                closeAllMenus();
                onOpenHeaderModal('translate');
              }}
              className="min-h-[42px] px-3 rounded-xl border border-[#EADFCC] bg-white text-xs font-bold text-[#2B2118] cursor-pointer"
            >
              Dịch &amp; Từ điển
            </button>
            <button
              type="button"
              onClick={() => {
                closeAllMenus();
                onOpenHeaderModal('utilities');
              }}
              className="min-h-[42px] px-3 rounded-xl border border-[#EADFCC] bg-white text-xs font-bold text-[#2B2118] cursor-pointer"
            >
              Hữu ích
            </button>
            <button
              type="button"
              onClick={() => {
                closeAllMenus();
                onOpenHeaderModal('shop');
              }}
              className="min-h-[42px] px-3 rounded-xl border border-[#EADFCC] bg-white text-xs font-bold text-[#2B2118] inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Store className="w-3.5 h-3.5 text-[#C8282E]" />
              <span>Shop</span>
            </button>
            <button
              type="button"
              onClick={() => {
                closeAllMenus();
                onOpenProgress();
              }}
              className="min-h-[42px] px-3 rounded-xl border border-[#EADFCC] bg-white text-xs font-bold text-[#2B2118] inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Users className="w-3.5 h-3.5 text-[#1E5B3A]" />
              <span>Hội · Tiến độ</span>
            </button>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                closeAllMenus();
                onOpenHeaderModal('vip');
              }}
              className="flex-1 min-h-[42px] px-3 rounded-xl bg-[#F6C453] text-xs font-extrabold text-[#2B2118] inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Crown className="w-4 h-4" />
              <span>Hạng VIP &amp; Thành tích</span>
            </button>
            {isAdminUser && (
              <button
                type="button"
                onClick={() => {
                  closeAllMenus();
                  onOpenAdmin();
                }}
                className="min-h-[42px] px-4 rounded-xl border border-[#EADFCC] bg-white text-xs font-bold text-[#1E5B3A] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Quản trị</span>
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
