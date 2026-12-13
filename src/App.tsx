import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { motion, useReducedMotion } from 'framer-motion';
import { AdminStudio } from './components/AdminStudio';
import { AuthGateView } from './components/AuthGateView';
import { AuthModal } from './components/AuthModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExamCelebrationOverlay } from './components/ExamCelebrationOverlay';
import { FloatingGoatHelper } from './components/FloatingGoatHelper';
import { GamesHubView } from './components/GamesHubView';
import { HeaderUtilityModals, type HeaderModalKind } from './components/HeaderUtilityModals';
import { HomeDashboard } from './components/HomeDashboard';
import { HotExamPlayer } from './components/HotExamPlayer';
import {
  LessonWorkspace,
  type LessonTab,
  type LessonTabRequest,
} from './components/LessonWorkspace';
import type { MiniGameFinishPayload } from './components/MiniGamesArena';
import { MistakeNotebookView } from './components/MistakeNotebookView';
import { NotificationInbox } from './components/NotificationInbox';
import { PracticeHubView, type PracticeSubView } from './components/PracticeHubView';
import { ProgressView } from './components/ProgressView';
import { ReminderSettingsModal } from './components/ReminderSettingsModal';
import { SearchModal } from './components/SearchModal';
import { SeclusionOverlay } from './components/SeclusionOverlay';
import { SrsReviewView } from './components/SrsReviewView';
import { StudyReminderFloatingPrompt } from './components/StudyReminderFloatingPrompt';
import { TestRunner } from './components/TestRunner';
import { TopNavbar, type TopActiveSection } from './components/TopNavbar';
import { WelcomeGreetingOverlay } from './components/WelcomeGreetingOverlay';
import {
  BreakthroughModal,
  ScrollCard,
  TuViBurstOverlay,
  XianxiaBackdrop,
  type TuViBurstItem,
} from './components/XianxiaDecor';
import {
  canAccessAdminStudio,
  canEnterCultivationApp,
} from './config/auth';
import {
  CULTIVATION_REWARDS,
  checkBreakthrough,
  evaluateExamCelebration,
  getBestRealmExamResult,
  getCultivationStatus,
  hasPassedRealmBreakthroughExam,
  isExcellentExamScore,
  resolveHighestRealmIndex,
  type BreakthroughEvent,
  type ExamCelebrationEvent,
} from './config/cultivation';
import {
  checkLevelExamEligibility,
  createDefaultHskConfigsMap,
  getCumulativeLevelExamWords,
  getTestCooldownRemainingMs,
  isPinyinEnabledForLevel,
} from './config/hskSettings';
import type { StoryVocabNote } from './data/gradedStories';
import { SEED_LESSON_HSK1_1, SEED_WORDS_HSK1_1 } from './data/seedHsk1';
import { auth } from './lib/firebase';
import {
  adminSaveHskLevelConfig,
  ensureUserProfile,
  fetchActiveNotifications,
  fetchAdminCurriculum,
  fetchHskLevelConfigs,
  fetchPublishedCurriculum,
  fetchSiteCmsContent,
  fetchTopLeaderboardUsers,
  fetchUserNotificationReads,
  fetchUserStudyState,
  getCachedHskLevelConfigs,
  getEmptySiteCmsContent,
  markAllNotificationsReadFirestore,
  markNotificationReadFirestore,
  saveUserLessonProgress,
  saveUserSrs,
  saveUserTestResult,
  syncLeaderboardEntry,
  syncUserCultivation,
} from './services/firestoreService';
import type {
  HskLevelConfig,
  LeaderboardEntry,
  Lesson,
  LessonProgress,
  ManagedHotExam,
  SiteCmsContent,
  SrsProgress,
  SrsRating,
  TestResult,
  UserProfile,
  VocabWord,
} from './types/hsk';
import {
  calculateNextReview,
  createInitialSrs,
  getDueWords,
  getLessonCompletionPercent,
  getMasteredWordCount,
  getMistakeWords,
  getTodayISODate,
  resolveMistakeProgress,
  updateStreak,
} from './utils/srs';
import {
  completeDailyChallengeTask,
  loadDailyChallenge,
  saveDailyChallenge,
  type DailyChallengeState,
  type DailyChallengeTask,
} from './utils/dailyChallenge';
import {
  loadGameHubStats,
  recordGameSessionResult,
  saveGameHubStats,
  type GameHubStats,
  type GameId,
} from './utils/gamesEngine';
import {
  getNeutralHskLevelLabel,
  getNeutralStageLabel,
  pickContinueLesson,
} from './utils/dashboard';
import {
  loadAudioEnabled,
  playBreakthroughBell,
  playChimeSuccess,
  playChimeWrong,
  saveAudioEnabled,
} from './utils/xianxiaAudio';
import { resolveSubmittedTuViBreakdown } from './utils/examSession';
import {
  dispatchBrowserNotification,
  ensureReminderServiceWorker,
  getBrowserNotificationPermission,
  loadReminderSettings,
  requestBrowserNotificationPermission,
  saveReminderSettings,
} from './utils/notificationBridge';
import {
  buildStudyReminderPayload,
  createWelcomeNotificationPayload,
  evaluateDueReminderNotification,
  shouldShowPermissionPrompt,
  type NotificationPermissionState,
  type ReminderSettings,
  type StudyReminderPayload,
} from './utils/studyReminder';
import {
  buildInboxNotifications,
  loadGuestReadNotificationIds,
  saveGuestReadNotificationIds,
  type AppNotification,
  type NotificationLinkTarget,
} from './utils/notifications';

type NavTab = 'learn' | 'practice' | 'games' | 'review' | 'mistakes' | 'progress' | 'admin';

const WELCOME_SESSION_KEY = 'hanngu_welcomed_uid';
const WELCOME_NOTIF_TS_KEY = 'hanngu_welcome_notif_ts_v1';

function AppContent() {
  const prefersReducedMotion = useReducedMotion();
  const [activeNav, setActiveNav] = useState<NavTab>(() => {
    if (typeof window !== 'undefined') {
      const tab = new URLSearchParams(window.location.search).get('tab');
      if (tab === 'review') return 'review';
      if (tab === 'practice') return 'practice';
      if (tab === 'games') return 'games';
    }
    return 'learn';
  });
  const [selectedLevel, setSelectedLevel] = useState<number>(1);
  const [lessonStatusFilter, setLessonStatusFilter] = useState<'all' | 'pending' | 'done'>('all');
  const [seclusionOpen, setSeclusionOpen] = useState(false);
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const [levelTestActive, setLevelTestActive] = useState(false);
  const [activeHotExam, setActiveHotExam] = useState<ManagedHotExam | null>(null);
  const [examLocked, setExamLocked] = useState(false);
  const [examExitRequestTick, setExamExitRequestTick] = useState(0);
  const [searchOpen, setSearchOpen] = useState(false);
  const [headerModal, setHeaderModal] = useState<HeaderModalKind>(null);
  const [lessonTabRequest, setLessonTabRequest] = useState<LessonTabRequest | null>(null);
  const [workspaceTabState, setWorkspaceTabState] = useState<{
    tab: LessonTab;
    readingSubTab: 'all' | 'text' | 'grammar';
  }>({ tab: 'vocab', readingSubTab: 'all' });

  const handleWorkspaceTabChange = useCallback(
    (tab: LessonTab, readingSubTab: 'all' | 'text' | 'grammar') => {
      setWorkspaceTabState((prev) =>
        prev.tab === tab && prev.readingSubTab === readingSubTab ? prev : { tab, readingSubTab },
      );
    },
    [],
  );

  const isDemoPreview = useMemo(
    () =>
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('demo') === '1',
    [],
  );

  // Auth & Profile
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [needsEmailVerification, setNeedsEmailVerification] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [welcomeGreetingPending, setWelcomeGreetingPending] = useState(false);
  const wasSignedInRef = useRef(false);

  // Curriculum, CMS content & Admin level config (100% from Firestore)
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [words, setWords] = useState<VocabWord[]>([]);
  const [hskConfigs, setHskConfigs] = useState<Record<number, HskLevelConfig>>(() =>
    createDefaultHskConfigsMap(),
  );
  const [cmsContent, setCmsContent] = useState<SiteCmsContent>(() => getEmptySiteCmsContent());
  const [leaderboardEntries, setLeaderboardEntries] = useState<LeaderboardEntry[]>([]);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [loadingData, setLoadingData] = useState(true);

  // Study state (Firestore-synced per authenticated user)
  const [srsMap, setSrsMap] = useState<Record<string, SrsProgress>>({});
  const [lessonProgressMap, setLessonProgressMap] = useState<Record<string, LessonProgress>>({});
  const [testResults, setTestResults] = useState<TestResult[]>([]);
  const [streakCount, setStreakCount] = useState<number>(0);
  const [lastStudyDate, setLastStudyDate] = useState<string>('');
  const [tuVi, setTuVi] = useState<number>(0);

  // Daily challenge & game/practice state
  const [practiceSubView, setPracticeSubView] = useState<PracticeSubView>('overview');
  const [requestedGameId, setRequestedGameId] = useState<GameId | null>(null);
  const [gameStats, setGameStats] = useState<GameHubStats>(() =>
    loadGameHubStats('', getTodayISODate()),
  );
  const [dailyChallenge, setDailyChallenge] = useState<DailyChallengeState>(() =>
    loadDailyChallenge('', getTodayISODate()),
  );
  const [audioEnabled, setAudioEnabled] = useState<boolean>(() => loadAudioEnabled());
  const [comboCount, setComboCount] = useState<number>(0);
  const [bursts, setBursts] = useState<TuViBurstItem[]>([]);
  const [breakthroughEvent, setBreakthroughEvent] = useState<BreakthroughEvent | null>(null);
  const [examCelebrationEvent, setExamCelebrationEvent] = useState<ExamCelebrationEvent | null>(null);

  // Device study & review notifications
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermissionState>(
    () => getBrowserNotificationPermission(),
  );
  const [reminderSettings, setReminderSettings] = useState<ReminderSettings>(() =>
    loadReminderSettings(''),
  );
  const [reminderSettingsOpen, setReminderSettingsOpen] = useState(false);
  const [activeReminderToast, setActiveReminderToast] = useState<StudyReminderPayload | null>(
    null,
  );
  const [inboxOpen, setInboxOpen] = useState(false);
  const [adminNotifications, setAdminNotifications] = useState<AppNotification[]>([]);
  const [readNotificationIds, setReadNotificationIds] = useState<Record<string, boolean>>(() =>
    loadGuestReadNotificationIds(),
  );
  const [welcomeNotifCreatedAtMs] = useState<number>(() => {
    if (typeof localStorage === 'undefined') return Date.now();
    try {
      const raw = Number(localStorage.getItem(WELCOME_NOTIF_TS_KEY));
      if (Number.isFinite(raw) && raw > 0) return raw;
      const now = Date.now();
      localStorage.setItem(WELCOME_NOTIF_TS_KEY, String(now));
      return now;
    } catch {
      return Date.now();
    }
  });

  // Refs to keep rapid sequential awards consistent
  const dailyChallengeRef = useRef<DailyChallengeState>(dailyChallenge);
  const gameStatsRef = useRef<GameHubStats>(gameStats);
  const tuViRef = useRef<number>(tuVi);
  const testResultsRef = useRef<TestResult[]>(testResults);
  const streakRef = useRef<{ count: number; date: string }>({
    count: streakCount,
    date: lastStudyDate,
  });
  const comboRef = useRef<number>(comboCount);
  const srsMapRef = useRef<Record<string, SrsProgress>>(srsMap);
  const highestRealmRef = useRef<number>(1);

  useEffect(() => {
    dailyChallengeRef.current = dailyChallenge;
  }, [dailyChallenge]);

  useEffect(() => {
    gameStatsRef.current = gameStats;
  }, [gameStats]);

  useEffect(() => {
    tuViRef.current = tuVi;
  }, [tuVi]);

  useEffect(() => {
    testResultsRef.current = testResults;
  }, [testResults]);

  useEffect(() => {
    streakRef.current = { count: streakCount, date: lastStudyDate };
  }, [streakCount, lastStudyDate]);

  useEffect(() => {
    comboRef.current = comboCount;
  }, [comboCount]);

  useEffect(() => {
    srsMapRef.current = srsMap;
  }, [srsMap]);

  const loadCurriculum = useCallback(async (isAdminUser: boolean) => {
    setLoadingData(true);
    try {
      const isDemoMode =
        typeof window !== 'undefined' &&
        new URLSearchParams(window.location.search).get('demo') === '1';
      if (isDemoMode && !isAdminUser) {
        setLessons([SEED_LESSON_HSK1_1]);
        setWords(SEED_WORDS_HSK1_1);
        setHskConfigs(getCachedHskLevelConfigs());
        setCmsContent(getEmptySiteCmsContent());
        setLeaderboardEntries([]);
        return;
      }
      const [curriculumData, configs, loadedCms, topUsers] = await Promise.all([
        isAdminUser ? fetchAdminCurriculum() : fetchPublishedCurriculum(),
        fetchHskLevelConfigs(),
        fetchSiteCmsContent(),
        fetchTopLeaderboardUsers(50).catch(() => []),
      ]);
      setLessons(curriculumData.lessons);
      setWords(curriculumData.words);
      setHskConfigs(configs);
      setCmsContent(loadedCms);
      setLeaderboardEntries(topUsers);
    } finally {
      setLoadingData(false);
    }
  }, []);

  const handleSaveHskConfig = useCallback(
    async (config: HskLevelConfig) => {
      if (!canAccessAdminStudio(profile, needsEmailVerification) || !profile) return;
      const saved = await adminSaveHskLevelConfig(config, profile.uid);
      setHskConfigs((prev) => ({ ...prev, [saved.hskLevel]: saved }));
    },
    [profile, needsEmailVerification],
  );

  const hydrateAuthenticatedUser = useCallback(
    async (firebaseUser: NonNullable<typeof auth.currentUser>) => {
      try {
        const res = await ensureUserProfile(firebaseUser);
        setProfile(res.profile);
        setNeedsEmailVerification(res.needsEmailVerification);

        if (!canEnterCultivationApp(res.profile, res.needsEmailVerification)) {
          wasSignedInRef.current = false;
          setWelcomeGreetingPending(false);
          setLoadingData(false);
          setAuthReady(true);
          return;
        }

        let alreadyWelcomed = false;
        try {
          alreadyWelcomed = sessionStorage.getItem(WELCOME_SESSION_KEY) === res.profile.uid;
        } catch {
          alreadyWelcomed = false;
        }
        if (!wasSignedInRef.current && !alreadyWelcomed) {
          setWelcomeGreetingPending(true);
        }
        wasSignedInRef.current = true;

        setStreakCount(res.profile.streakCount);
        setLastStudyDate(res.profile.lastStudyDate);
        setTuVi(res.profile.tuVi);
        tuViRef.current = res.profile.tuVi;
        streakRef.current = {
          count: res.profile.streakCount,
          date: res.profile.lastStudyDate,
        };

        const userState = await fetchUserStudyState(firebaseUser.uid);
        srsMapRef.current = userState.srsMap;
        setSrsMap(userState.srsMap);
        setLessonProgressMap(userState.lessonProgressMap);
        setTestResults(userState.testResults);
        testResultsRef.current = userState.testResults;

        const hydratedCultivation = getCultivationStatus(res.profile.tuVi, userState.testResults);
        const resolvedHighest = resolveHighestRealmIndex(
          res.profile.highestRealmIndex,
          hydratedCultivation.currentStage.majorIndex,
        );
        highestRealmRef.current = resolvedHighest;
        setProfile({ ...res.profile, highestRealmIndex: resolvedHighest });

        void syncLeaderboardEntry({
          uid: res.profile.uid,
          displayName: res.profile.displayName,
          tuVi: res.profile.tuVi,
          highestRealmIndex: resolvedHighest,
          streakCount: res.profile.streakCount,
        }).catch(() => undefined);

        setAuthReady(true);
        await loadCurriculum(canAccessAdminStudio(res.profile, res.needsEmailVerification));
      } catch (err) {
        console.error('Failed to hydrate authenticated user:', err);
        setProfile(null);
        setNeedsEmailVerification(false);
        setWelcomeGreetingPending(false);
        wasSignedInRef.current = false;
        setLoadingData(false);
        setAuthReady(true);
      }
    },
    [loadCurriculum],
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        wasSignedInRef.current = false;
        setWelcomeGreetingPending(false);
        try {
          sessionStorage.removeItem(WELCOME_SESSION_KEY);
        } catch {
          // Ignore storage errors
        }
        if (isDemoPreview) {
          const today = getTodayISODate();
          setProfile({
            uid: 'demo-preview',
            displayName: 'Học viên (Xem thử)',
            role: 'hocvien',
            streakCount: 1,
            lastStudyDate: today,
            tuVi: 15,
            highestRealmIndex: 1,
          });
          setNeedsEmailVerification(false);
          setStreakCount(1);
          setLastStudyDate(today);
          setTuVi(15);
          tuViRef.current = 15;
          highestRealmRef.current = 1;
          streakRef.current = { count: 1, date: today };
          setAuthReady(true);
          await loadCurriculum(false);
          return;
        }
        setProfile(null);
        setNeedsEmailVerification(false);
        setAuthModalOpen(false);
        setActiveNav('learn');
        setActiveLessonId(null);
        setLevelTestActive(false);
        setActiveHotExam(null);
        setLessons([]);
        setWords([]);
        setCmsContent(getEmptySiteCmsContent());
        setLeaderboardEntries([]);
        srsMapRef.current = {};
        setSrsMap({});
        setLessonProgressMap({});
        setTestResults([]);
        testResultsRef.current = [];
        setStreakCount(0);
        setLastStudyDate('');
        setTuVi(0);
        tuViRef.current = 0;
        highestRealmRef.current = 1;
        streakRef.current = { count: 0, date: '' };
        setLoadingData(false);
        setAuthReady(true);
        return;
      }

      await hydrateAuthenticatedUser(firebaseUser);
    });
    return () => unsub();
  }, [hydrateAuthenticatedUser, isDemoPreview, loadCurriculum]);

  const handleReloadVerification = useCallback(async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    await hydrateAuthenticatedUser(auth.currentUser);
  }, [hydrateAuthenticatedUser]);

  const handleDismissWelcomeGreeting = useCallback(() => {
    if (profile) {
      try {
        sessionStorage.setItem(WELCOME_SESSION_KEY, profile.uid);
      } catch {
        // Ignore storage errors
      }
    }
    setWelcomeGreetingPending(false);
  }, [profile]);

  const activeUserId = profile?.uid || '';
  const canSyncCloud = canEnterCultivationApp(profile, needsEmailVerification) && !isDemoPreview;
  const canRenderWorkspace = canSyncCloud || isDemoPreview;
  const isAdminUser = canAccessAdminStudio(profile, needsEmailVerification) && !isDemoPreview;

  const refreshCmsContent = useCallback(async () => {
    if (!canSyncCloud) return;
    try {
      const latest = await fetchSiteCmsContent();
      setCmsContent(latest);
    } catch (err) {
      console.warn('Không thể tải lại nội dung CMS:', err);
    }
  }, [canSyncCloud]);

  const refreshNotifications = useCallback(async () => {
    if (!canSyncCloud || !profile) {
      setAdminNotifications([]);
      setReadNotificationIds(loadGuestReadNotificationIds());
      return;
    }
    try {
      const [notifs, reads] = await Promise.all([
        fetchActiveNotifications({
          isVip: Boolean(profile.isVip),
          isAdmin: canAccessAdminStudio(profile, needsEmailVerification),
        }),
        fetchUserNotificationReads(profile.uid),
      ]);
      setAdminNotifications(notifs);
      setReadNotificationIds(reads);
    } catch (err) {
      console.warn('Không thể tải hộp thư thông báo:', err);
    }
  }, [canSyncCloud, needsEmailVerification, profile]);

  useEffect(() => {
    void refreshNotifications();
  }, [refreshNotifications]);

  useEffect(() => {
    setReminderSettings(loadReminderSettings(activeUserId));
    const todayKey = getTodayISODate();
    const loadedChallenge = loadDailyChallenge(activeUserId, todayKey);
    dailyChallengeRef.current = loadedChallenge;
    setDailyChallenge(loadedChallenge);
    const loadedGames = loadGameHubStats(activeUserId, todayKey);
    gameStatsRef.current = loadedGames;
    setGameStats(loadedGames);
  }, [activeUserId]);

  useEffect(() => {
    if (notificationPermission === 'granted') {
      void ensureReminderServiceWorker();
    }
  }, [notificationPermission]);

  useEffect(() => {
    const syncPermission = () => {
      setNotificationPermission(getBrowserNotificationPermission());
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncPermission();
      }
    };
    window.addEventListener('focus', syncPermission);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('focus', syncPermission);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const handleMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; targetTab?: string } | undefined;
      if (data?.type === 'HANNGU_NAVIGATE_TAB') {
        const nextTab = data.targetTab === 'review' ? 'review' : 'learn';
        setActiveNav(nextTab);
        setActiveLessonId(null);
        setLevelTestActive(false);
        setActiveHotExam(null);
      }
    };
    navigator.serviceWorker.addEventListener('message', handleMessage);
    return () => navigator.serviceWorker.removeEventListener('message', handleMessage);
  }, []);

  const updateReminderSettings = useCallback(
    (patch: Partial<ReminderSettings>) => {
      setReminderSettings((prev) => {
        const next = { ...prev, ...patch };
        saveReminderSettings(activeUserId, next);
        return next;
      });
    },
    [activeUserId],
  );

  const navigateFromNotification = useCallback((targetTab: 'learn' | 'review') => {
    setActiveReminderToast(null);
    setReminderSettingsOpen(false);
    if (examLocked) {
      setExamExitRequestTick((t) => t + 1);
      return;
    }
    setActiveNav(targetTab);
    setActiveLessonId(null);
    setLevelTestActive(false);
    setActiveHotExam(null);
  }, [examLocked]);

  const handleRequestNotificationPermission = useCallback(
    async (options?: { suppressWelcome?: boolean }) => {
      const nextPermission = await requestBrowserNotificationPermission();
      setNotificationPermission(nextPermission);
      if (nextPermission === 'granted') {
        updateReminderSettings({ enabled: true });
        if (!options?.suppressWelcome) {
          const welcomePayload = createWelcomeNotificationPayload(reminderSettings.reminderTime);
          setActiveReminderToast(welcomePayload);
          playChimeSuccess(audioEnabled, 1);
          void dispatchBrowserNotification(welcomePayload, navigateFromNotification);
        }
      }
      return nextPermission;
    },
    [audioEnabled, navigateFromNotification, reminderSettings.reminderTime, updateReminderSettings],
  );

  const handleDismissPermissionPrompt = useCallback(() => {
    updateReminderSettings({ lastPromptDismissedAt: Date.now() });
  }, [updateReminderSettings]);

  const handleSendTestNotification = useCallback(async () => {
    const currentDueCount = getDueWords(words, srsMap, Date.now()).length;
    const currentMistakeCount = getMistakeWords(words, srsMap).length;
    const payload = buildStudyReminderPayload({
      dueCount: currentDueCount,
      mistakeCount: currentMistakeCount,
      streakCount,
      hasStudiedToday: lastStudyDate === getTodayISODate(),
      kind: 'test',
    });
    setActiveReminderToast(payload);
    playChimeSuccess(audioEnabled, 1);
    const result = await dispatchBrowserNotification(payload, navigateFromNotification);
    const latestPermission = getBrowserNotificationPermission();
    setNotificationPermission(latestPermission);
    return { result, permission: latestPermission };
  }, [audioEnabled, lastStudyDate, navigateFromNotification, srsMap, streakCount, words]);

  const toggleAudio = () => {
    const next = !audioEnabled;
    setAudioEnabled(next);
    saveAudioEnabled(next);
    if (next) {
      playChimeSuccess(true, 1);
    }
  };

  const bumpStreak = useCallback(
    (overrideTuVi?: number) => {
      const today = getTodayISODate();
      const updated = updateStreak(streakRef.current.count, streakRef.current.date, today);
      if (
        updated.streakCount !== streakRef.current.count ||
        updated.lastStudyDate !== streakRef.current.date
      ) {
        streakRef.current = { count: updated.streakCount, date: updated.lastStudyDate };
        setStreakCount(updated.streakCount);
        setLastStudyDate(updated.lastStudyDate);
        if (canSyncCloud && profile) {
          void syncUserCultivation(
            profile.uid,
            updated.streakCount,
            updated.lastStudyDate,
            overrideTuVi ?? tuViRef.current,
            profile.displayName,
            highestRealmRef.current,
          );
        }
      }
    },
    [canSyncCloud, profile],
  );

  const triggerTuViBurst = useCallback((amount: number, label?: string) => {
    const id = Date.now() + Math.floor(Math.random() * 10000);
    setBursts((prev) => [...prev.slice(-2), { id, amount, label }]);
    window.setTimeout(() => {
      setBursts((prev) => prev.filter((b) => b.id !== id));
    }, 1350);
  }, []);

  const awardCultivation = useCallback(
    (
      amount: number,
      options?: {
        isCorrectAnswer?: boolean;
        label?: string;
        prevTestResults?: TestResult[];
        nextTestResults?: TestResult[];
        suppressBreakthroughModal?: boolean;
        forceBreakthroughBell?: boolean;
      },
    ) => {
      if (amount <= 0) return;

      let nextCombo = comboRef.current;
      if (options?.isCorrectAnswer) {
        nextCombo = comboRef.current + 1;
        comboRef.current = nextCombo;
        setComboCount(nextCombo);
      }

      const prevVal = tuViRef.current;
      const nextVal = prevVal + amount;
      tuViRef.current = nextVal;
      setTuVi(nextVal);

      triggerTuViBurst(amount, options?.label);

      const prevTests = options?.prevTestResults ?? testResultsRef.current;
      const nextTests = options?.nextTestResults ?? testResultsRef.current;
      const bt = checkBreakthrough(prevVal, nextVal, prevTests, nextTests);
      if (bt && !options?.suppressBreakthroughModal) {
        setBreakthroughEvent(bt);
      }
      if (bt || options?.forceBreakthroughBell) {
        playBreakthroughBell(audioEnabled);
      } else {
        playChimeSuccess(audioEnabled, options?.isCorrectAnswer ? nextCombo : 1);
      }

      const today = getTodayISODate();
      const updatedStreak = updateStreak(streakRef.current.count, streakRef.current.date, today);
      streakRef.current = {
        count: updatedStreak.streakCount,
        date: updatedStreak.lastStudyDate,
      };
      setStreakCount(updatedStreak.streakCount);
      setLastStudyDate(updatedStreak.lastStudyDate);

      const nextCultivation = getCultivationStatus(nextVal, nextTests);
      const nextHighestRealm = resolveHighestRealmIndex(
        highestRealmRef.current,
        nextCultivation.currentStage.majorIndex,
      );
      highestRealmRef.current = nextHighestRealm;

      setProfile((prev) =>
        prev
          ? {
              ...prev,
              tuVi: nextVal,
              streakCount: updatedStreak.streakCount,
              lastStudyDate: updatedStreak.lastStudyDate,
              highestRealmIndex: Math.max(prev.highestRealmIndex ?? 1, nextHighestRealm),
            }
          : prev,
      );

      if (canSyncCloud && profile) {
        void syncUserCultivation(
          profile.uid,
          updatedStreak.streakCount,
          updatedStreak.lastStudyDate,
          nextVal,
          profile.displayName,
          nextHighestRealm,
        );
      }
    },
    [audioEnabled, canSyncCloud, profile, triggerTuViBurst],
  );

  const handleWrongAnswer = useCallback(() => {
    comboRef.current = 0;
    setComboCount(0);
    playChimeWrong(audioEnabled);
  }, [audioEnabled]);

  const handleRecordWordReview = useCallback(
    (
      word: VocabWord,
      rating: SrsRating,
      options?: { awardTuVi?: boolean; resetComboOnWrong?: boolean },
    ) => {
      const now = Date.now();
      const existing = srsMapRef.current[word.id] || createInitialSrs(activeUserId, word, now);
      const next = calculateNextReview(existing, rating, now);
      const nextMap = { ...srsMapRef.current, [word.id]: next };
      srsMapRef.current = nextMap;
      setSrsMap(nextMap);

      if (canSyncCloud && profile) {
        void saveUserSrs(profile.uid, next);
      }

      if (options?.awardTuVi) {
        if (rating === 'again') {
          if (options.resetComboOnWrong !== false) {
            handleWrongAnswer();
          }
        } else {
          awardCultivation(CULTIVATION_REWARDS.CORRECT_ANSWER, { isCorrectAnswer: true });
        }
      }

      bumpStreak();
    },
    [activeUserId, canSyncCloud, profile, bumpStreak, awardCultivation, handleWrongAnswer],
  );

  const handleResolveMistake = useCallback(
    (word: VocabWord) => {
      const existing = srsMapRef.current[word.id];
      if (!existing) return;

      const { next, resolved } = resolveMistakeProgress(existing, Date.now());
      if (!resolved) return;

      const nextMap = { ...srsMapRef.current, [word.id]: next };
      srsMapRef.current = nextMap;
      setSrsMap(nextMap);

      if (canSyncCloud && profile) {
        void saveUserSrs(profile.uid, next);
      }

      awardCultivation(CULTIVATION_REWARDS.CORRECT_ANSWER, { isCorrectAnswer: true });
      bumpStreak();
    },
    [canSyncCloud, profile, awardCultivation, bumpStreak],
  );

  const handleMarkSectionDone = useCallback(
    (
      lessonId: string,
      hskLevel: number,
      patch: Partial<LessonProgress>,
      bonusLabel?: string,
    ) => {
      const prevEntry = lessonProgressMap[lessonId];
      const newlyCompletedSection =
        (patch.vocabDone && !prevEntry?.vocabDone) ||
        (patch.translateDone && !prevEntry?.translateDone) ||
        (patch.sentenceDone && !prevEntry?.sentenceDone) ||
        (patch.writingDone && !prevEntry?.writingDone);

      setLessonProgressMap((prev) => {
        const base: LessonProgress = prev[lessonId] || {
          userId: activeUserId,
          lessonId,
          hskLevel,
          vocabDone: false,
          translateDone: false,
          sentenceDone: false,
          writingDone: false,
          miniTestPassed: false,
          bestScore: 0,
        };
        const updated: LessonProgress = {
          ...base,
          ...patch,
          bestScore: Math.max(base.bestScore, patch.bestScore ?? 0),
        };
        if (canSyncCloud && profile) {
          void saveUserLessonProgress(profile.uid, updated);
        }
        return { ...prev, [lessonId]: updated };
      });

      if (newlyCompletedSection) {
        awardCultivation(CULTIVATION_REWARDS.EXERCISE_COMPLETE_BONUS, {
          label: bonusLabel || 'Hoàn thành bài tập',
        });
      } else {
        bumpStreak();
      }
    },
    [activeUserId, canSyncCloud, profile, lessonProgressMap, awardCultivation, bumpStreak],
  );

  const handleCompleteDailyChallenge = useCallback(
    (task: DailyChallengeTask) => {
      const todayKey = getTodayISODate();
      const res = completeDailyChallengeTask(dailyChallengeRef.current, task, todayKey);
      if (!res.changed) return;
      dailyChallengeRef.current = res.nextState;
      setDailyChallenge(res.nextState);
      saveDailyChallenge(activeUserId, res.nextState);
      if (res.newlyCompletedAll && res.bonusPoints > 0) {
        awardCultivation(res.bonusPoints, { label: 'Hoàn thành Thử thách hôm nay' });
      }
    },
    [activeUserId, awardCultivation],
  );

  const handleFinishMiniGame = useCallback(
    (payload: MiniGameFinishPayload) => {
      const todayKey = getTodayISODate();
      const res = recordGameSessionResult(gameStatsRef.current, {
        gameId: payload.gameId,
        score: payload.score,
        eloDelta: payload.eloDelta,
        todayDateKey: todayKey,
      });
      gameStatsRef.current = res.nextStats;
      setGameStats(res.nextStats);
      saveGameHubStats(activeUserId, res.nextStats);

      const totalPoints = payload.pointsEarned + res.trioBonusPoints;
      if (totalPoints > 0) {
        awardCultivation(totalPoints, {
          label: res.newlyCompletedTrio
            ? `${payload.summaryText} · Hoàn thành Bộ 3 Game (+${res.trioBonusPoints})`
            : payload.summaryText,
        });
      } else {
        bumpStreak();
      }
    },
    [activeUserId, awardCultivation, bumpStreak],
  );

  const handleSaveStoryVocabToSrs = useCallback(
    (note: StoryVocabNote, hskLevel: number): boolean => {
      const matched = words.find((w) => w.hanzi === note.hanzi);
      const wordToRecord: VocabWord = matched || {
        id: `story_vocab_${note.hanzi}`,
        lessonId: `story_hsk${hskLevel}`,
        hskLevel,
        order: 1,
        hanzi: note.hanzi,
        pinyin: note.pinyin,
        meaning: note.meaning,
        exampleHanzi: '',
        examplePinyin: '',
        exampleMeaning: '',
        sentenceTokens: [],
        isPublished: true,
      };
      handleRecordWordReview(wordToRecord, 'hard', { awardTuVi: false });
      return true;
    },
    [handleRecordWordReview, words],
  );

  const handleTestComplete = useCallback(
    (
      result: TestResult,
      wrongWordIds: string[],
      correctWordIds: string[],
      options?: { forcedExit?: boolean },
    ) => {
      const prevTests = testResultsRef.current;
      const nextTests = [result, ...prevTests];
      testResultsRef.current = nextTests;
      setTestResults(nextTests);
      setNowMs(Date.now());
      if (canSyncCloud && profile) {
        void saveUserTestResult(profile.uid, result);
      }

      if (result.testType === 'mini' && result.lessonId) {
        const base = lessonProgressMap[result.lessonId] || {
          userId: activeUserId,
          lessonId: result.lessonId,
          hskLevel: result.hskLevel,
          vocabDone: false,
          translateDone: false,
          sentenceDone: false,
          writingDone: false,
          miniTestPassed: false,
          bestScore: 0,
        };
        const updated: LessonProgress = {
          ...base,
          miniTestPassed: base.miniTestPassed || result.score >= 70,
          bestScore: Math.max(base.bestScore, result.score),
        };
        setLessonProgressMap((prev) => ({ ...prev, [result.lessonId]: updated }));
        if (canSyncCloud && profile) {
          void saveUserLessonProgress(profile.uid, updated);
        }
      }

      const wordById = new Map(words.map((w) => [w.id, w]));
      wrongWordIds.forEach((wid) => {
        const w = wordById.get(wid);
        if (w) handleRecordWordReview(w, 'again');
      });
      correctWordIds.forEach((wid) => {
        const w = wordById.get(wid);
        if (w) handleRecordWordReview(w, 'good');
      });

      // Cộng +1 điểm cho mỗi câu đúng và điểm thưởng hoàn thành (không cộng thưởng khi thoát sớm)
      const { bonusPoints, totalEarned } = resolveSubmittedTuViBreakdown({
        testType: result.testType,
        correctCount: result.correctCount,
        forcedExit: options?.forcedExit,
      });
      const prevTuVi = tuViRef.current;
      const isExcellent =
        !options?.forcedExit && isExcellentExamScore(result.correctCount, result.totalQuestions);

      if (totalEarned > 0) {
        awardCultivation(totalEarned, {
          label: options?.forcedExit
            ? `Nộp bài giữa chừng (+${totalEarned} điểm)`
            : result.testType === 'level'
              ? `Thi tổng hợp HSK (+${bonusPoints} điểm)`
              : `Mini Test (+${bonusPoints} điểm)`,
          prevTestResults: prevTests,
          nextTestResults: nextTests,
          suppressBreakthroughModal: isExcellent,
          forceBreakthroughBell: isExcellent,
        });
      }

      if (!options?.forcedExit) {
        handleCompleteDailyChallenge('quiz');
      }

      if (isExcellent) {
        const celebration = evaluateExamCelebration({
          result,
          prevTuVi,
          nextTuVi: prevTuVi + totalEarned,
          prevTestResults: prevTests,
          nextTestResults: nextTests,
        });
        if (celebration) {
          setExamCelebrationEvent(celebration);
        }
      }
    },
    [
      activeUserId,
      canSyncCloud,
      profile,
      words,
      lessonProgressMap,
      handleRecordWordReview,
      awardCultivation,
      handleCompleteDailyChallenge,
    ],
  );

  const publishedLessons = useMemo(
    () => lessons.filter((l) => l.isPublished),
    [lessons],
  );
  const levelLessons = useMemo(
    () =>
      publishedLessons
        .filter((l) => l.hskLevel === selectedLevel)
        .sort((a, b) => a.order - b.order),
    [publishedLessons, selectedLevel],
  );
  const levelWords = useMemo(
    () => words.filter((w) => w.hskLevel === selectedLevel && w.isPublished),
    [words, selectedLevel],
  );
  const cumulativeLevelWords = useMemo(
    () => getCumulativeLevelExamWords(selectedLevel, words),
    [selectedLevel, words],
  );

  const activeLesson = useMemo(
    () => lessons.find((l) => l.id === activeLessonId) || null,
    [lessons, activeLessonId],
  );
  const activeLessonWords = useMemo(() => {
    if (!activeLesson) return [];
    return words
      .filter((w) => w.lessonId === activeLesson.id)
      .sort((a, b) => a.order - b.order);
  }, [words, activeLesson]);

  const publishedStoriesCount = useMemo(
    () => cmsContent.stories.filter((s) => s.isPublished !== false).length,
    [cmsContent.stories],
  );
  const dueCount = useMemo(() => getDueWords(words, srsMap, Date.now()).length, [words, srsMap]);
  const mistakeCount = useMemo(() => getMistakeWords(words, srsMap).length, [words, srsMap]);
  const masteredCount = useMemo(() => getMasteredWordCount(srsMap), [srsMap]);
  const cultivation = useMemo(() => getCultivationStatus(tuVi, testResults), [tuVi, testResults]);
  const highestRealmIndex = useMemo(
    () => resolveHighestRealmIndex(profile?.highestRealmIndex, cultivation.currentStage.majorIndex),
    [profile?.highestRealmIndex, cultivation.currentStage.majorIndex],
  );
  const selectedLevelBestExam = useMemo(
    () => getBestRealmExamResult(selectedLevel, testResults),
    [selectedLevel, testResults],
  );
  const selectedLevelPassedExam = useMemo(
    () => hasPassedRealmBreakthroughExam(selectedLevel, testResults),
    [selectedLevel, testResults],
  );
  const currentStageLabel = useMemo(
    () =>
      getNeutralStageLabel(
        cultivation.currentStage.majorIndex,
        cultivation.currentStage.tierIndex,
        cultivation.isAtRealmPeak,
      ),
    [cultivation.currentStage.majorIndex, cultivation.currentStage.tierIndex, cultivation.isAtRealmPeak],
  );

  const levelCooldownRemainingMs = useMemo(
    () =>
      getTestCooldownRemainingMs({
        testType: 'level',
        userId: activeUserId,
        testResults,
        nowMs,
      }),
    [activeUserId, testResults, nowMs],
  );
  const miniCooldownRemainingMs = useMemo(
    () =>
      getTestCooldownRemainingMs({
        testType: 'mini',
        userId: activeUserId,
        testResults,
        nowMs,
      }),
    [activeUserId, testResults, nowMs],
  );

  useEffect(() => {
    if (levelCooldownRemainingMs <= 0 && miniCooldownRemainingMs <= 0) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [levelCooldownRemainingMs, miniCooldownRemainingMs]);

  useEffect(() => {
    if (!canSyncCloud || loadingData || welcomeGreetingPending) return;

    const checkAndDispatchReminder = () => {
      const now = Date.now();
      const todayIso = getTodayISODate();
      const payload = evaluateDueReminderNotification({
        settings: reminderSettings,
        permission: notificationPermission,
        dueCount,
        mistakeCount,
        lastStudyDate,
        streakCount,
        todayIso,
        nowMs: now,
      });
      if (!payload) return;

      updateReminderSettings({
        lastNotifiedDate: todayIso,
        lastReviewNotifiedAt:
          payload.kind === 'srs_review' ? now : reminderSettings.lastReviewNotifiedAt,
      });

      void dispatchBrowserNotification(payload, navigateFromNotification);
      if (document.visibilityState === 'visible') {
        setActiveReminderToast(payload);
      }
    };

    checkAndDispatchReminder();
    const interval = window.setInterval(checkAndDispatchReminder, 60_000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkAndDispatchReminder();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [
    canSyncCloud,
    loadingData,
    welcomeGreetingPending,
    reminderSettings,
    notificationPermission,
    dueCount,
    mistakeCount,
    lastStudyDate,
    streakCount,
    updateReminderSettings,
    navigateFromNotification,
  ]);

  const selectedLevelEligibility = useMemo(
    () =>
      checkLevelExamEligibility({
        hskLevel: selectedLevel,
        config: hskConfigs[selectedLevel],
        currentStageIndex: cultivation.currentStage.stageIndex,
        currentMajorIndex: cultivation.currentStage.majorIndex,
        tuVi: cultivation.tuVi,
        lessons: publishedLessons,
        lessonProgressMap,
        testResults,
        userId: activeUserId,
        nowMs,
      }),
    [
      selectedLevel,
      hskConfigs,
      cultivation.currentStage.stageIndex,
      cultivation.currentStage.majorIndex,
      cultivation.tuVi,
      publishedLessons,
      lessonProgressMap,
      testResults,
      activeUserId,
      nowMs,
    ],
  );

  const breakthroughEligibility = useMemo(() => {
    if (!cultivation.missingExamLevel) return null;
    return checkLevelExamEligibility({
      hskLevel: cultivation.missingExamLevel,
      config: hskConfigs[cultivation.missingExamLevel],
      currentStageIndex: cultivation.currentStage.stageIndex,
      currentMajorIndex: cultivation.currentStage.majorIndex,
      tuVi: cultivation.tuVi,
      lessons: publishedLessons,
      lessonProgressMap,
      testResults,
      userId: activeUserId,
      nowMs,
    });
  }, [
    cultivation.missingExamLevel,
    hskConfigs,
    cultivation.currentStage.stageIndex,
    cultivation.currentStage.majorIndex,
    cultivation.tuVi,
    publishedLessons,
    lessonProgressMap,
    testResults,
    activeUserId,
    nowMs,
  ]);

  const surroundingAnimate = seclusionOpen
    ? prefersReducedMotion
      ? { opacity: 0.14 }
      : { opacity: 0.14, scale: 0.985 }
    : prefersReducedMotion
      ? { opacity: 1 }
      : { opacity: 1, scale: 1 };

  const surroundingTransition = {
    duration: prefersReducedMotion ? 0.2 : 0.6,
    ease: [0.22, 1, 0.36, 1] as const,
  };

  const requestGuardedNavigation = useCallback(
    (action: () => void) => {
      if (examLocked) {
        setExamExitRequestTick((t) => t + 1);
        return;
      }
      action();
    },
    [examLocked],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        requestGuardedNavigation(() => setSearchOpen((prev) => !prev));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [requestGuardedNavigation]);

  const openHskLessons = useCallback(() => {
    requestGuardedNavigation(() => {
      setActiveNav('learn');
      setActiveLessonId(null);
      setLevelTestActive(false);
      setActiveHotExam(null);
    });
  }, [requestGuardedNavigation]);

  const openLessonSection = useCallback(
    (
      tab: LessonTab,
      readingSubTab?: 'all' | 'text' | 'grammar',
      targetWordId?: string,
      targetLessonOverride?: Lesson,
      grammarIndex?: number,
    ) => {
      requestGuardedNavigation(() => {
        const wordTarget = targetWordId
          ? words.find((w) => w.id === targetWordId)
          : undefined;
        const targetLesson =
          targetLessonOverride ||
          (wordTarget && publishedLessons.find((l) => l.id === wordTarget.lessonId)) ||
          activeLesson ||
          levelLessons[0] ||
          publishedLessons[0] ||
          null;

        setActiveNav('learn');
        setLevelTestActive(false);
        setActiveHotExam(null);

        if (!targetLesson) {
          setActiveLessonId(null);
          return;
        }

        setSelectedLevel(targetLesson.hskLevel);
        setActiveLessonId(targetLesson.id);
        setLessonTabRequest({
          tab,
          readingSubTab,
          grammarIndex,
          wordId: targetWordId,
          nonce: Date.now() + Math.floor(Math.random() * 1000),
        });
      });
    },
    [activeLesson, levelLessons, publishedLessons, requestGuardedNavigation, words],
  );

  const openExamSection = useCallback(() => {
    requestGuardedNavigation(() => {
      setActiveHotExam(null);
      if (selectedLevelEligibility.allowed) {
        setActiveNav('learn');
        setActiveLessonId(null);
        setLevelTestActive(true);
        return;
      }
      const targetLesson = activeLesson || levelLessons[0] || publishedLessons[0] || null;
      if (targetLesson) {
        setActiveNav('learn');
        setLevelTestActive(false);
        setSelectedLevel(targetLesson.hskLevel);
        setActiveLessonId(targetLesson.id);
        setLessonTabRequest({
          tab: 'minitest',
          nonce: Date.now() + Math.floor(Math.random() * 1000),
        });
        return;
      }
      setActiveNav('learn');
      setActiveLessonId(null);
      setLevelTestActive(false);
    });
  }, [
    activeLesson,
    levelLessons,
    publishedLessons,
    requestGuardedNavigation,
    selectedLevelEligibility.allowed,
  ]);

  const openPracticeHub = useCallback(
    (subView: PracticeSubView = 'overview') => {
      requestGuardedNavigation(() => {
        setPracticeSubView(subView);
        setActiveNav('practice');
        setActiveLessonId(null);
        setLevelTestActive(false);
        setActiveHotExam(null);
      });
    },
    [requestGuardedNavigation],
  );

  const openGamesHub = useCallback(
    (gameId: GameId | null = null) => {
      requestGuardedNavigation(() => {
        setRequestedGameId(gameId);
        setActiveNav('games');
        setActiveLessonId(null);
        setLevelTestActive(false);
        setActiveHotExam(null);
      });
    },
    [requestGuardedNavigation],
  );

  const inboxNotifications = useMemo(
    () =>
      buildInboxNotifications({
        adminNotifications,
        readIds: readNotificationIds,
        isVip: Boolean(profile?.isVip),
        dueCount,
        todayDateKey: getTodayISODate(),
        nowMs,
        welcomeCreatedAtMs: welcomeNotifCreatedAtMs,
      }),
    [
      adminNotifications,
      dueCount,
      nowMs,
      profile?.isVip,
      readNotificationIds,
      welcomeNotifCreatedAtMs,
    ],
  );

  const unreadNotificationCount = useMemo(
    () => inboxNotifications.filter((n) => !n.isRead).length,
    [inboxNotifications],
  );

  const handleMarkNotificationRead = useCallback(
    (notificationId: string) => {
      setReadNotificationIds((prev) => {
        if (prev[notificationId]) return prev;
        const next = { ...prev, [notificationId]: true };
        if (!canSyncCloud) {
          saveGuestReadNotificationIds(next);
        }
        return next;
      });
      if (canSyncCloud && profile) {
        void markNotificationReadFirestore(profile.uid, notificationId).catch((err) => {
          console.warn('Không thể lưu trạng thái đã đọc thông báo:', err);
        });
      }
    },
    [canSyncCloud, profile],
  );

  const handleMarkAllNotificationsRead = useCallback(() => {
    const allIds = inboxNotifications.map((n) => n.id);
    if (allIds.length === 0) return;
    setReadNotificationIds((prev) => {
      const next = { ...prev };
      for (const id of allIds) {
        next[id] = true;
      }
      if (!canSyncCloud) {
        saveGuestReadNotificationIds(next);
      }
      return next;
    });
    if (canSyncCloud && profile) {
      void markAllNotificationsReadFirestore(profile.uid, allIds).catch((err) => {
        console.warn('Không thể đánh dấu đọc tất cả thông báo:', err);
      });
    }
  }, [canSyncCloud, inboxNotifications, profile]);

  const handleNavigateFromInbox = useCallback(
    (target: NotificationLinkTarget) => {
      setInboxOpen(false);
      if (target === 'learn') {
        openHskLessons();
      } else if (target === 'review') {
        requestGuardedNavigation(() => {
          setActiveNav('review');
          setActiveLessonId(null);
          setLevelTestActive(false);
        });
      } else if (target === 'practice') {
        openPracticeHub('overview');
      } else if (target === 'stories') {
        openPracticeHub('stories');
      } else if (target === 'games') {
        openGamesHub(null);
      } else if (target === 'mistakes') {
        requestGuardedNavigation(() => {
          setActiveNav('mistakes');
          setActiveLessonId(null);
          setLevelTestActive(false);
        });
      } else if (target === 'progress') {
        requestGuardedNavigation(() => {
          setActiveNav('progress');
          setActiveLessonId(null);
          setLevelTestActive(false);
        });
      } else if (target === 'vip') {
        requestGuardedNavigation(() => setHeaderModal('vip'));
      }
    },
    [openGamesHub, openHskLessons, openPracticeHub, requestGuardedNavigation],
  );

  const activeTopSection: TopActiveSection = useMemo(() => {
    if (activeNav === 'games') return 'games';
    if (activeNav === 'practice') {
      return practiceSubView === 'stories' ? 'stories' : 'practice_hub';
    }
    if (activeNav === 'review') return 'review';
    if (activeNav === 'mistakes') return 'mistakes';
    if (activeNav === 'progress') return 'progress';
    if (activeNav === 'admin') return 'admin';
    if (levelTestActive || activeHotExam) return 'exam';
    if (activeLesson) {
      if (workspaceTabState.tab === 'vocab') return 'vocab';
      if (workspaceTabState.tab === 'reading') {
        return workspaceTabState.readingSubTab === 'grammar' ? 'grammar' : 'reading';
      }
      if (workspaceTabState.tab === 'sentence') return 'sentence';
      if (workspaceTabState.tab === 'minitest') return 'exam';
    }
    return 'hsk_lessons';
  }, [activeHotExam, activeLesson, activeNav, levelTestActive, practiceSubView, workspaceTabState]);

  return (
    <div className="relative min-h-screen bg-[#FFF9F0] text-[#2B2118] flex flex-col">
      <XianxiaBackdrop />

      {!authReady ? (
        <div className="relative z-10 flex-1 flex items-center justify-center px-4">
          <ScrollCard className="px-6 py-5 bg-white border border-[#EADFCC] text-center">
            <p className="font-serif-vn text-base font-bold text-[#2B2118]">
              Đang tải dữ liệu học tập...
            </p>
          </ScrollCard>
        </div>
      ) : !canRenderWorkspace ? (
        <AuthGateView
          profile={profile}
          needsEmailVerification={needsEmailVerification}
          onVerificationReload={handleReloadVerification}
        />
      ) : welcomeGreetingPending && profile ? (
        <WelcomeGreetingOverlay
          displayName={profile.displayName}
          sealChar={cultivation.currentStage.sealChar}
          realmLabel={currentStageLabel}
          onContinue={handleDismissWelcomeGreeting}
        />
      ) : (
        <>
          <TuViBurstOverlay bursts={bursts} comboCount={comboCount} />
          <BreakthroughModal event={breakthroughEvent} onClose={() => setBreakthroughEvent(null)} />
          <ExamCelebrationOverlay
            event={examCelebrationEvent}
            onClose={() => setExamCelebrationEvent(null)}
          />
      <SeclusionOverlay
        open={seclusionOpen}
        onClose={() => setSeclusionOpen(false)}
        audioEnabled={audioEnabled}
        onToggleAudio={toggleAudio}
        currentStage={cultivation.currentStage}
        stageLabel={currentStageLabel}
        tuVi={cultivation.tuVi}
        streakCount={streakCount}
      />

      <motion.div
        data-seclusion-active={seclusionOpen ? 'true' : 'false'}
        aria-hidden={seclusionOpen || undefined}
        animate={surroundingAnimate}
        transition={surroundingTransition}
        className={`flex-1 flex flex-col ${seclusionOpen ? 'pointer-events-none select-none' : ''}`}
      >
      <TopNavbar
        activeSection={activeTopSection}
        selectedLevel={selectedLevel}
        streakCount={streakCount}
        lessons={lessons}
        words={words}
        srsMap={srsMap}
        testResults={testResults}
        storiesCount={publishedStoriesCount}
        siteConfig={cmsContent.siteHomeConfig}
        isAdminUser={isAdminUser}
        profile={profile}
        notificationPermission={notificationPermission}
        reminderSettings={reminderSettings}
        audioEnabled={audioEnabled}
        onNavigateHome={openHskLessons}
        onOpenHskLessons={openHskLessons}
        onOpenVocab={() => openLessonSection('vocab')}
        onOpenGrammar={() => openLessonSection('reading', 'grammar')}
        onOpenReading={() => openLessonSection('reading', 'text')}
        onOpenPracticeHub={openPracticeHub}
        onOpenReview={() =>
          requestGuardedNavigation(() => {
            setActiveNav('review');
            setActiveLessonId(null);
            setLevelTestActive(false);
            setActiveHotExam(null);
          })
        }
        onOpenExam={openExamSection}
        onOpenSentence={() => openLessonSection('sentence')}
        onOpenMistakes={() =>
          requestGuardedNavigation(() => {
            setActiveNav('mistakes');
            setActiveLessonId(null);
            setLevelTestActive(false);
            setActiveHotExam(null);
          })
        }
        onOpenGames={openGamesHub}
        onOpenProgress={() =>
          requestGuardedNavigation(() => {
            setActiveNav('progress');
            setActiveLessonId(null);
            setLevelTestActive(false);
            setActiveHotExam(null);
          })
        }
        onOpenAdmin={() =>
          requestGuardedNavigation(() => {
            setActiveNav('admin');
            setActiveLessonId(null);
            setLevelTestActive(false);
            setActiveHotExam(null);
          })
        }
        onOpenSearch={() => requestGuardedNavigation(() => setSearchOpen(true))}
        onOpenReminderSettings={() =>
          requestGuardedNavigation(() => setReminderSettingsOpen(true))
        }
        onToggleAudio={toggleAudio}
        onOpenAccount={() => requestGuardedNavigation(() => setAuthModalOpen(true))}
        onOpenHeaderModal={(modal) => requestGuardedNavigation(() => setHeaderModal(modal))}
        unreadNotificationCount={unreadNotificationCount}
        inboxOpen={inboxOpen}
        onToggleInbox={() => setInboxOpen((prev) => !prev)}
        onCloseInbox={() => setInboxOpen(false)}
        inboxPopoverNode={
          <NotificationInbox
            isOpen={inboxOpen}
            onClose={() => setInboxOpen(false)}
            notifications={inboxNotifications}
            isAuthenticated={canSyncCloud}
            onMarkRead={handleMarkNotificationRead}
            onMarkAllRead={handleMarkAllNotificationsRead}
            onOpenReminderSettings={() =>
              requestGuardedNavigation(() => setReminderSettingsOpen(true))
            }
            onOpenAuth={() => requestGuardedNavigation(() => setAuthModalOpen(true))}
            onNavigateLink={handleNavigateFromInbox}
          />
        }
      />

      {/* Main Content */}
      <main
        className={`relative z-10 flex-1 w-full mx-auto px-4 sm:px-6 py-5 pb-24 sm:pb-16 space-y-5 ${
          activeNav === 'learn' && !activeLesson && !levelTestActive && !activeHotExam
            ? 'max-w-7xl'
            : 'max-w-6xl'
        }`}
      >
        {/* TAB: BẢNG ĐIỀU KHIỂN (TRANG CHỦ) */}
        {activeNav === 'learn' && (
          <>
            {activeHotExam ? (
              <HotExamPlayer
                exam={activeHotExam}
                userId={activeUserId}
                initialShowPinyin={isPinyinEnabledForLevel(activeHotExam.hskLevel, hskConfigs)}
                externalExitRequestTick={examExitRequestTick}
                onExamLockChange={setExamLocked}
                onComplete={handleTestComplete}
                onExit={() => setActiveHotExam(null)}
              />
            ) : levelTestActive ? (
              <TestRunner
                title={`Kiểm tra tổng hợp · ${getNeutralHskLevelLabel(selectedLevel)}`}
                testType="level"
                hskLevel={selectedLevel}
                lessonId={`hsk${selectedLevel}_tong_hop`}
                targetWords={cumulativeLevelWords}
                distractorPool={words}
                userId={activeUserId}
                showPinyin={isPinyinEnabledForLevel(selectedLevel, hskConfigs)}
                cooldownRemainingMs={selectedLevelEligibility.cooldownRemainingMs}
                externalExitRequestTick={examExitRequestTick}
                onExamLockChange={setExamLocked}
                onComplete={handleTestComplete}
                onExit={() => setLevelTestActive(false)}
              />
            ) : activeLesson ? (
              <LessonWorkspace
                key={activeLesson.id}
                lesson={activeLesson}
                lessonWords={activeLessonWords}
                levelWords={levelWords}
                allLessons={publishedLessons}
                allWords={words}
                progress={lessonProgressMap[activeLesson.id]}
                srsMap={srsMap}
                hskConfigs={hskConfigs}
                miniCooldownRemainingMs={miniCooldownRemainingMs}
                userId={activeUserId}
                externalExitRequestTick={examExitRequestTick}
                requestedTab={lessonTabRequest}
                onActiveTabChange={handleWorkspaceTabChange}
                onExamLockChange={setExamLocked}
                onBack={() => setActiveLessonId(null)}
                onMarkSectionDone={handleMarkSectionDone}
                onRecordWordReview={handleRecordWordReview}
                onAwardCorrect={() =>
                  awardCultivation(CULTIVATION_REWARDS.CORRECT_ANSWER, { isCorrectAnswer: true })
                }
                onRecordWrong={handleWrongAnswer}
                onTestComplete={handleTestComplete}
                onCompleteQuizStep={() => handleCompleteDailyChallenge('quiz')}
                onCompleteSentenceStep={() => handleCompleteDailyChallenge('sentence')}
              />
            ) : (
              <HomeDashboard
                lessons={lessons}
                words={words}
                lessonProgressMap={lessonProgressMap}
                hskConfigs={hskConfigs}
                testResults={testResults}
                profile={profile}
                cmsContent={cmsContent}
                leaderboardEntries={leaderboardEntries}
                selectedLevel={selectedLevel}
                lessonStatusFilter={lessonStatusFilter}
                loadingData={loadingData}
                dueCount={dueCount}
                mistakeCount={mistakeCount}
                masteredCount={masteredCount}
                streakCount={streakCount}
                cultivation={cultivation}
                breakthroughEligibility={breakthroughEligibility}
                selectedLevelEligibility={selectedLevelEligibility}
                selectedLevelBestExam={selectedLevelBestExam}
                selectedLevelPassedExam={selectedLevelPassedExam}
                cumulativeLevelWordsCount={cumulativeLevelWords.length}
                dailyChallenge={dailyChallenge}
                onSelectLevel={(lvl) => setSelectedLevel(lvl)}
                onChangeStatusFilter={(filter) => setLessonStatusFilter(filter)}
                onOpenLesson={(lesson, tab = 'vocab') => {
                  openLessonSection(tab, undefined, undefined, lesson);
                }}
                onSelectWord={(word) => {
                  openLessonSection('vocab', undefined, word.id);
                }}
                onSelectGrammar={(lesson, grammarIndex) => {
                  openLessonSection('reading', 'grammar', undefined, lesson, grammarIndex);
                }}
                onOpenReview={() =>
                  requestGuardedNavigation(() => {
                    setActiveNav('review');
                    setActiveLessonId(null);
                    setLevelTestActive(false);
                  })
                }
                onOpenMistakes={() =>
                  requestGuardedNavigation(() => {
                    setActiveNav('mistakes');
                    setActiveLessonId(null);
                    setLevelTestActive(false);
                  })
                }
                onOpenFocusMode={() => setSeclusionOpen(true)}
                onOpenPracticeHub={(sub) => openPracticeHub(sub ?? 'overview')}
                onOpenGames={(gameId) => openGamesHub(gameId ?? null)}
                onOpenProgress={() =>
                  requestGuardedNavigation(() => {
                    setActiveNav('progress');
                    setActiveLessonId(null);
                    setLevelTestActive(false);
                  })
                }
                onOpenHeaderModal={(modal) =>
                  requestGuardedNavigation(() => setHeaderModal(modal))
                }
                onOpenAccount={() =>
                  requestGuardedNavigation(() => setAuthModalOpen(true))
                }
                onSaveQuickWordToSrs={(note) => {
                  handleSaveStoryVocabToSrs(
                    {
                      hanzi: note.hanzi,
                      pinyin: note.pinyin,
                      meaning: note.meaning,
                    },
                    note.hskLevel,
                  );
                }}
                onStartLevelExam={(targetLevel) => {
                  if (typeof targetLevel === 'number') {
                    setSelectedLevel(targetLevel);
                  }
                  setActiveLessonId(null);
                  setActiveHotExam(null);
                  setLevelTestActive(true);
                }}
                onStartHotExam={(exam) => {
                  setActiveLessonId(null);
                  setLevelTestActive(false);
                  setActiveHotExam(exam);
                }}
                onStartQuizChallenge={() => {
                  const target =
                    pickContinueLesson(publishedLessons, lessonProgressMap)?.lesson ||
                    levelLessons[0] ||
                    publishedLessons[0];
                  if (target) {
                    openLessonSection('translate', undefined, undefined, target);
                  }
                }}
                onStartSentenceChallenge={() => {
                  const target =
                    pickContinueLesson(publishedLessons, lessonProgressMap)?.lesson ||
                    levelLessons[0] ||
                    publishedLessons[0];
                  if (target) {
                    openLessonSection('sentence', undefined, undefined, target);
                  }
                }}
                onStartMistakeChallenge={() =>
                  requestGuardedNavigation(() => {
                    setActiveNav('mistakes');
                    setActiveLessonId(null);
                    setLevelTestActive(false);
                  })
                }
              />
            )}
          </>
        )}

        {/* TAB: LUYỆN TẬP 4 KỸ NĂNG */}
        {activeNav === 'practice' && (
          <PracticeHubView
            lessons={lessons}
            words={words}
            stories={cmsContent.stories}
            selectedLevel={selectedLevel}
            streakCount={streakCount}
            dueCount={dueCount}
            mistakeCount={mistakeCount}
            masteredCount={masteredCount}
            testResults={testResults}
            gameStats={gameStats}
            audioEnabled={audioEnabled}
            initialView={practiceSubView}
            onSelectLevel={(lvl) => setSelectedLevel(lvl)}
            onNavigateHome={openHskLessons}
            onOpenDictionary={() => requestGuardedNavigation(() => setHeaderModal('translate'))}
            onOpenVocab={() => openLessonSection('vocab')}
            onOpenExam={openExamSection}
            onOpenReview={() =>
              requestGuardedNavigation(() => {
                setActiveNav('review');
                setActiveLessonId(null);
                setLevelTestActive(false);
              })
            }
            onOpenMistakes={() =>
              requestGuardedNavigation(() => {
                setActiveNav('mistakes');
                setActiveLessonId(null);
                setLevelTestActive(false);
              })
            }
            onOpenSentence={() => openLessonSection('sentence')}
            onOpenReading={() => openLessonSection('reading', 'text')}
            onLaunchGame={(gameId) => openGamesHub(gameId ?? null)}
            onAwardPracticePoints={(pts, label) => awardCultivation(pts, { label })}
            onSaveStoryVocab={handleSaveStoryVocabToSrs}
          />
        )}

        {/* TAB: KHO TRÒ CHƠI */}
        {activeNav === 'games' && (
          <GamesHubView
            words={words}
            hskConfigs={hskConfigs}
            audioEnabled={audioEnabled}
            stats={gameStats}
            initialGameId={requestedGameId}
            onFinishGame={handleFinishMiniGame}
          />
        )}

        {/* TAB: ÔN HÔM NAY (SRS) */}
        {activeNav === 'review' && (
          <SrsReviewView
            words={words}
            srsMap={srsMap}
            hskConfigs={hskConfigs}
            onRateWord={(word, rating) =>
              handleRecordWordReview(word, rating, { awardTuVi: true })
            }
            onGoStudy={() => setActiveNav('learn')}
          />
        )}

        {/* TAB: SỔ TỪ SAI */}
        {activeNav === 'mistakes' && (
          <MistakeNotebookView
            words={words}
            srsMap={srsMap}
            hskConfigs={hskConfigs}
            onResolveMistake={handleResolveMistake}
            mistakeChallengeDone={dailyChallenge.mistakeDone}
            onCompleteMistakeChallenge={() => handleCompleteDailyChallenge('mistake')}
          />
        )}

        {/* TAB: TIẾN ĐỘ & THÀNH TÍCH */}
        {activeNav === 'progress' && (
          <ProgressView
            lessons={lessons}
            words={words}
            lessonProgressMap={lessonProgressMap}
            srsMap={srsMap}
            testResults={testResults}
            streakCount={streakCount}
            tuVi={tuVi}
            profile={profile}
            highestRealmIndex={highestRealmIndex}
            isAdminUser={isAdminUser}
            canSyncCloud={canSyncCloud}
          />
        )}

        {/* TAB: QUẢN TRỊ */}
        {activeNav === 'admin' && isAdminUser && profile && (
          <AdminStudio
            adminUid={profile.uid}
            lessons={lessons}
            words={words}
            hskConfigs={hskConfigs}
            onSaveHskConfig={handleSaveHskConfig}
            onRefresh={() => loadCurriculum(true)}
            onCmsContentChanged={refreshCmsContent}
            onNotificationsChanged={() => void refreshNotifications()}
          />
        )}
      </main>
      </motion.div>

          <SearchModal
            isOpen={searchOpen}
            onClose={() => setSearchOpen(false)}
            lessons={lessons}
            words={words}
            hskConfigs={hskConfigs}
            onSelectLesson={(lesson) => {
              openLessonSection('vocab', undefined, undefined, lesson);
            }}
            onSelectWord={(word) => {
              openLessonSection('vocab', undefined, word.id);
            }}
            onSelectGrammar={(lesson, grammarIndex) => {
              openLessonSection('reading', 'grammar', undefined, lesson, grammarIndex);
            }}
          />

          <AuthModal
            isOpen={authModalOpen}
            onClose={() => setAuthModalOpen(false)}
            profile={profile}
            needsEmailVerification={needsEmailVerification}
            testResults={testResults}
          />

          <ReminderSettingsModal
            isOpen={reminderSettingsOpen}
            onClose={() => setReminderSettingsOpen(false)}
            permission={notificationPermission}
            settings={reminderSettings}
            dueCount={dueCount}
            onRequestPermission={handleRequestNotificationPermission}
            onUpdateSettings={updateReminderSettings}
            onSendTestNotification={handleSendTestNotification}
          />

          <HeaderUtilityModals
            openModal={headerModal}
            onClose={() => setHeaderModal(null)}
            lessons={lessons}
            words={words}
            tuVi={tuVi}
            streakCount={streakCount}
            masteredCount={masteredCount}
            selectedLevel={selectedLevel}
            stageLabel={currentStageLabel}
            audioEnabled={audioEnabled}
            isAdminUser={isAdminUser}
            isVip={Boolean(profile?.isVip)}
            onSelectLevel={(lvl) => setSelectedLevel(lvl)}
            onToggleAudio={toggleAudio}
            onOpenWord={(word) => openLessonSection('vocab', undefined, word.id)}
            onOpenPractice={(sub) => openPracticeHub(sub ?? 'overview')}
            onOpenReminders={() => setReminderSettingsOpen(true)}
            onOpenAdmin={() =>
              requestGuardedNavigation(() => {
                setActiveNav('admin');
                setActiveLessonId(null);
                setLevelTestActive(false);
              })
            }
          />

          {!seclusionOpen &&
            !examLocked &&
            !breakthroughEvent &&
            !examCelebrationEvent &&
            !authModalOpen &&
            !reminderSettingsOpen &&
            !searchOpen &&
            !headerModal &&
            !activeReminderToast && (
              <FloatingGoatHelper
                lessons={lessons}
                words={words}
                dueCount={dueCount}
                selectedLevel={selectedLevel}
                isAuthenticated={canSyncCloud}
                isVip={Boolean(profile?.isVip)}
                userId={activeUserId}
                audioEnabled={audioEnabled}
                inboxOpen={inboxOpen}
                onBeforeOpen={() => setInboxOpen(false)}
                onOpenPractice={(sub) => openPracticeHub(sub ?? 'overview')}
                onOpenReview={() =>
                  requestGuardedNavigation(() => {
                    setActiveNav('review');
                    setActiveLessonId(null);
                    setLevelTestActive(false);
                  })
                }
                onOpenGames={() => openGamesHub(null)}
                onOpenWord={(word) => openLessonSection('vocab', undefined, word.id)}
                onOpenAuth={() => requestGuardedNavigation(() => setAuthModalOpen(true))}
                onOpenVip={() => requestGuardedNavigation(() => setHeaderModal('vip'))}
              />
            )}

          {!seclusionOpen &&
            !examLocked &&
            !breakthroughEvent &&
            !examCelebrationEvent &&
            !authModalOpen && (
              <StudyReminderFloatingPrompt
                showPermissionPrompt={
                  !reminderSettingsOpen &&
                  shouldShowPermissionPrompt({
                    permission: notificationPermission,
                    promptDismissedAt: reminderSettings.lastPromptDismissedAt,
                    nowMs,
                  })
                }
                permission={notificationPermission}
                reminderTime={reminderSettings.reminderTime}
                dueCount={dueCount}
                activeReminderToast={activeReminderToast}
                onRequestPermission={handleRequestNotificationPermission}
                onDismissPrompt={handleDismissPermissionPrompt}
                onOpenSettings={() => setReminderSettingsOpen(true)}
                onDismissToast={() => setActiveReminderToast(null)}
                onNavigateFromToast={navigateFromNotification}
              />
            )}
        </>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
