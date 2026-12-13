import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { OperationType, auth, db, handleFirestoreError } from '../lib/firebase';
import { SEED_LESSON_HSK1_1, SEED_WORDS_HSK1_1 } from '../data/seedHsk1';
import {
  createDefaultHskConfigsMap,
  getHskConfigDocId,
} from '../config/hskSettings';
import { isAdminAccountEmail, resolveAccountRole } from '../config/auth';
import {
  getCultivationStatus,
  getRealmPeakStageIndex,
  normalizeRealmIndex,
} from '../config/cultivation';
import {
  DEFAULT_SITE_HOME_CONFIG,
  GEN_Z_SLANG,
  HOME_BLOG_POSTS,
  HSK_HOT_EXAMS,
  LETTERS_1001,
  SPOTLIGHT_VOCAB_ITEMS,
} from '../data/homeContent';
import { GRADED_STORIES } from '../data/gradedStories';
import type {
  AppNotification,
  NotificationAudience,
  NotificationIconKind,
} from '../utils/notifications';
import type { AssistantUsageRecord } from '../utils/assistantChat';
import type {
  HotExamOption,
  HotExamOptionKey,
  HotExamQuestion,
  HskLevelConfig,
  LeaderboardEntry,
  Lesson,
  LessonProgress,
  ManagedBlogPost,
  ManagedHotExam,
  ManagedLetterEntry,
  ManagedSpotlightVocab,
  ManagedStory,
  SiteBannerSlide,
  SiteCmsContent,
  SiteHomeConfig,
  SrsProgress,
  TestResult,
  UserProfile,
  UserRole,
  VocabWord,
} from '../types/hsk';

const HSK_CONFIGS_CACHE_KEY = 'hanngu_hsk_configs_v1';

export function getCachedHskLevelConfigs(): Record<number, HskLevelConfig> {
  return readCachedHskConfigs();
}

function readCachedHskConfigs(): Record<number, HskLevelConfig> {
  const defaults = createDefaultHskConfigsMap();
  if (typeof localStorage === 'undefined') return defaults;
  try {
    const raw = localStorage.getItem(HSK_CONFIGS_CACHE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Record<string, Partial<HskLevelConfig>>;
    for (let lvl = 1; lvl <= 9; lvl += 1) {
      const item = parsed?.[String(lvl)];
      if (item && typeof item === 'object') {
        defaults[lvl] = {
          id: getHskConfigDocId(lvl),
          hskLevel: lvl,
          showPinyin: item.showPinyin !== false,
          requiredStageIndex: Math.max(
            getRealmPeakStageIndex(lvl),
            Math.min(80, Math.round(Number(item.requiredStageIndex || 0))),
          ),
          minCompletedLessons: Math.min(100, Math.max(0, Math.round(Number(item.minCompletedLessons || 0)))),
          updatedBy: String(item.updatedBy || ''),
        };
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return defaults;
}

function writeCachedHskConfigs(map: Record<number, HskLevelConfig>): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(HSK_CONFIGS_CACHE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export async function ensureUserProfile(
  user: User,
): Promise<{ profile: UserProfile; needsEmailVerification: boolean }> {
  const isBootstrappedAdmin =
    Boolean(user.emailVerified) && isAdminAccountEmail(user.email);

  if (!user.emailVerified) {
      return {
        profile: {
          uid: user.uid,
          displayName: user.displayName || user.email?.split('@')[0] || 'Học viên',
          email: user.email || undefined,
          role: 'hocvien',
          streakCount: 0,
          lastStudyDate: '',
          tuVi: 0,
          highestRealmIndex: 1,
        },
        needsEmailVerification: true,
      };
    }

    const userRef = doc(db, 'users', user.uid);
    const privateRef = doc(db, 'users', user.uid, 'private', 'info');
    const leaderboardRef = doc(db, 'leaderboard', user.uid);

    try {
      const snap = await getDoc(userRef);
      const role: UserRole = resolveAccountRole(user.email, Boolean(user.emailVerified));

      if (!snap.exists()) {
        const displayName = (user.displayName || user.email?.split('@')[0] || 'Học viên').slice(0, 80);
        await setDoc(userRef, {
          uid: user.uid,
          displayName,
          role,
          streakCount: 0,
          lastStudyDate: '',
          tuVi: 0,
          highestRealmIndex: 1,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await setDoc(privateRef, {
          uid: user.uid,
          email: (user.email || '').slice(0, 160),
          updatedAt: serverTimestamp(),
        });
        await setDoc(leaderboardRef, {
          uid: user.uid,
          displayName,
          tuVi: 0,
          highestRealmIndex: 1,
          streakCount: 0,
          updatedAt: serverTimestamp(),
        });
        return {
          profile: {
            uid: user.uid,
            displayName,
            email: user.email || undefined,
            role,
            streakCount: 0,
            lastStudyDate: '',
            tuVi: 0,
            highestRealmIndex: 1,
          },
          needsEmailVerification: false,
        };
      }

      const data = snap.data();
      const resolvedRole: UserRole = isBootstrappedAdmin ? 'admin' : 'hocvien';
      const tuVi = Math.max(0, Math.floor(Number(data.tuVi || 0)));
      const highestRealmIndex = normalizeRealmIndex(data.highestRealmIndex ?? 1);

      return {
        profile: {
          uid: user.uid,
          displayName: String(data.displayName || user.displayName || 'Học viên'),
          email: user.email || undefined,
          role: resolvedRole,
          isVip: Boolean(data.isVip),
          streakCount: Number(data.streakCount || 0),
          lastStudyDate: String(data.lastStudyDate || ''),
          tuVi,
          highestRealmIndex,
        },
        needsEmailVerification: false,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
    }
}

export async function fetchPublishedCurriculum(): Promise<{
  lessons: Lesson[];
  words: VocabWord[];
  fromFirestore: boolean;
}> {
  try {
    const lessonsQ = query(
      collection(db, 'lessons'),
      where('isPublished', '==', true),
      limit(150),
    );
    const wordsQ = query(
      collection(db, 'words'),
      where('isPublished', '==', true),
      limit(500),
    );

    const [lessonSnap, wordSnap] = await Promise.all([
      getDocs(lessonsQ),
      getDocs(wordsQ),
    ]);

    if (lessonSnap.empty) {
      return {
        lessons: [],
        words: [],
        fromFirestore: true,
      };
    }

    const lessons: Lesson[] = lessonSnap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          hskLevel: Number(data.hskLevel || 1),
          order: Number(data.order || 1),
          title: String(data.title || ''),
          description: String(data.description || ''),
          readingTitle: String(data.readingTitle || ''),
          readingHanzi: String(data.readingHanzi || ''),
          readingPinyin: String(data.readingPinyin || ''),
          readingMeaning: String(data.readingMeaning || ''),
          grammars: Array.isArray(data.grammars) ? data.grammars : [],
          isPublished: Boolean(data.isPublished),
          createdBy: String(data.createdBy || ''),
        };
      })
      .sort((a, b) => a.hskLevel - b.hskLevel || a.order - b.order);

    const words: VocabWord[] = wordSnap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          lessonId: String(data.lessonId || ''),
          hskLevel: Number(data.hskLevel || 1),
          order: Number(data.order || 0),
          hanzi: String(data.hanzi || ''),
          pinyin: String(data.pinyin || ''),
          meaning: String(data.meaning || ''),
          exampleHanzi: String(data.exampleHanzi || ''),
          examplePinyin: String(data.examplePinyin || ''),
          exampleMeaning: String(data.exampleMeaning || ''),
          sentenceTokens: Array.isArray(data.sentenceTokens) ? data.sentenceTokens : [],
          isPublished: Boolean(data.isPublished),
        };
      })
      .sort((a, b) => a.hskLevel - b.hskLevel || a.order - b.order);

    return { lessons, words, fromFirestore: true };
  } catch (error) {
    console.warn('Không thể tải chương trình học từ Firestore, sử dụng dữ liệu mẫu HSK 1:', error);
    return {
      lessons: [SEED_LESSON_HSK1_1],
      words: SEED_WORDS_HSK1_1,
      fromFirestore: false,
    };
  }
}

export async function fetchAdminCurriculum(): Promise<{
  lessons: Lesson[];
  words: VocabWord[];
}> {
  try {
    const [lessonSnap, wordSnap] = await Promise.all([
      getDocs(query(collection(db, 'lessons'), limit(200))),
      getDocs(query(collection(db, 'words'), limit(500))),
    ]);

    const lessons: Lesson[] = lessonSnap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          hskLevel: Number(data.hskLevel || 1),
          order: Number(data.order || 1),
          title: String(data.title || ''),
          description: String(data.description || ''),
          readingTitle: String(data.readingTitle || ''),
          readingHanzi: String(data.readingHanzi || ''),
          readingPinyin: String(data.readingPinyin || ''),
          readingMeaning: String(data.readingMeaning || ''),
          grammars: Array.isArray(data.grammars) ? data.grammars : [],
          isPublished: Boolean(data.isPublished),
          createdBy: String(data.createdBy || ''),
        };
      })
      .sort((a, b) => a.hskLevel - b.hskLevel || a.order - b.order);

    const words: VocabWord[] = wordSnap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          lessonId: String(data.lessonId || ''),
          hskLevel: Number(data.hskLevel || 1),
          order: Number(data.order || 0),
          hanzi: String(data.hanzi || ''),
          pinyin: String(data.pinyin || ''),
          meaning: String(data.meaning || ''),
          exampleHanzi: String(data.exampleHanzi || ''),
          examplePinyin: String(data.examplePinyin || ''),
          exampleMeaning: String(data.exampleMeaning || ''),
          sentenceTokens: Array.isArray(data.sentenceTokens) ? data.sentenceTokens : [],
          isPublished: Boolean(data.isPublished),
        };
      })
      .sort((a, b) => a.hskLevel - b.hskLevel || a.order - b.order);

    return { lessons, words };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'lessons');
  }
}

export async function fetchUserStudyState(uid: string): Promise<{
  srsMap: Record<string, SrsProgress>;
  lessonProgressMap: Record<string, LessonProgress>;
  testResults: TestResult[];
}> {
  try {
    const srsQ = query(
      collection(db, 'users', uid, 'srs'),
      where('userId', '==', uid),
      limit(500),
    );
    const lpQ = query(
      collection(db, 'users', uid, 'lessonProgress'),
      where('userId', '==', uid),
      limit(200),
    );
    const trQ = query(
      collection(db, 'users', uid, 'testResults'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(50),
    );

    const [srsSnap, lpSnap, trSnap] = await Promise.all([
      getDocs(srsQ),
      getDocs(lpQ),
      getDocs(trQ),
    ]);

    const srsMap: Record<string, SrsProgress> = {};
    for (const d of srsSnap.docs) {
      const data = d.data();
      srsMap[d.id] = {
        userId: String(data.userId),
        wordId: String(data.wordId),
        lessonId: String(data.lessonId),
        hskLevel: Number(data.hskLevel),
        interval: Number(data.interval),
        repetition: Number(data.repetition),
        easeFactor: Number(data.easeFactor),
        nextReviewAt: Number(data.nextReviewAt),
        lastReviewedAt: Number(data.lastReviewedAt),
        correctCount: Number(data.correctCount),
        wrongCount: Number(data.wrongCount),
        mastered: Boolean(data.mastered),
      };
    }

    const lessonProgressMap: Record<string, LessonProgress> = {};
    for (const d of lpSnap.docs) {
      const data = d.data();
      lessonProgressMap[d.id] = {
        userId: String(data.userId),
        lessonId: String(data.lessonId),
        hskLevel: Number(data.hskLevel),
        vocabDone: Boolean(data.vocabDone),
        translateDone: Boolean(data.translateDone),
        sentenceDone: Boolean(data.sentenceDone),
        writingDone: Boolean(data.writingDone),
        miniTestPassed: Boolean(data.miniTestPassed),
        bestScore: Number(data.bestScore || 0),
      };
    }

    const testResults: TestResult[] = trSnap.docs.map((d) => {
      const data = d.data();
      const ts = data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now();
      return {
        id: d.id,
        userId: String(data.userId),
        testType: data.testType === 'level' ? 'level' : 'mini',
        hskLevel: Number(data.hskLevel),
        lessonId: String(data.lessonId || ''),
        score: Number(data.score || 0),
        correctCount: Number(data.correctCount || 0),
        totalQuestions: Number(data.totalQuestions || 1),
        durationSeconds: Number(data.durationSeconds || 0),
        wrongItems: Array.isArray(data.wrongItems) ? data.wrongItems : [],
        createdAtMs: ts,
      };
    });

    return { srsMap, lessonProgressMap, testResults };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/srs`);
  }
}

export async function saveUserSrs(uid: string, srs: SrsProgress): Promise<void> {
  const path = `users/${uid}/srs/${srs.wordId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'srs', srs.wordId), {
      userId: uid,
      wordId: srs.wordId,
      lessonId: srs.lessonId,
      hskLevel: srs.hskLevel,
      interval: Math.max(1, Math.round(srs.interval)),
      repetition: Math.max(0, Math.round(srs.repetition)),
      easeFactor: Math.min(4.0, Math.max(1.3, srs.easeFactor)),
      nextReviewAt: Math.round(srs.nextReviewAt),
      lastReviewedAt: Math.round(srs.lastReviewedAt),
      correctCount: Math.max(0, Math.round(srs.correctCount)),
      wrongCount: Math.max(0, Math.round(srs.wrongCount)),
      mastered: Boolean(srs.mastered),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveUserLessonProgress(
  uid: string,
  progress: LessonProgress,
): Promise<void> {
  const path = `users/${uid}/lessonProgress/${progress.lessonId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'lessonProgress', progress.lessonId), {
      userId: uid,
      lessonId: progress.lessonId,
      hskLevel: progress.hskLevel,
      vocabDone: Boolean(progress.vocabDone),
      translateDone: Boolean(progress.translateDone),
      sentenceDone: Boolean(progress.sentenceDone),
      writingDone: Boolean(progress.writingDone),
      miniTestPassed: Boolean(progress.miniTestPassed),
      bestScore: Math.min(100, Math.max(0, Math.round(progress.bestScore))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveUserTestResult(uid: string, result: TestResult): Promise<void> {
  const path = `users/${uid}/testResults/${result.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'testResults', result.id), {
      id: result.id,
      userId: uid,
      testType: result.testType,
      hskLevel: result.hskLevel,
      lessonId: result.lessonId.slice(0, 128),
      score: Math.min(100, Math.max(0, Math.round(result.score))),
      correctCount: Math.max(0, Math.round(result.correctCount)),
      totalQuestions: Math.max(1, Math.round(result.totalQuestions)),
      durationSeconds: Math.max(0, Math.round(result.durationSeconds)),
      wrongItems: result.wrongItems.slice(0, 50).map((w) => ({
        prompt: String(w.prompt).slice(0, 300),
        userAnswer: String(w.userAnswer).slice(0, 200),
        correctAnswer: String(w.correctAnswer).slice(0, 200),
        pinyin: String(w.pinyin).slice(0, 200),
        wordId: w.wordId ? String(w.wordId).slice(0, 128) : '',
      })),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function syncLeaderboardEntry(entry: LeaderboardEntry): Promise<void> {
  const path = `leaderboard/${entry.uid}`;
  try {
    await setDoc(doc(db, 'leaderboard', entry.uid), {
      uid: entry.uid,
      displayName: (entry.displayName.trim() || 'Học viên').slice(0, 80),
      tuVi: Math.max(0, Math.min(100000000, Math.round(entry.tuVi))),
      highestRealmIndex: normalizeRealmIndex(entry.highestRealmIndex),
      streakCount: Math.max(0, Math.min(100000, Math.round(entry.streakCount))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchTopLeaderboardUsers(
  maxCount: number = 50,
  options?: { canBackfillFromUsers?: boolean },
): Promise<LeaderboardEntry[]> {
  const boundedLimit = Math.max(1, Math.min(50, Math.round(maxCount)));
  const path = 'leaderboard';

  try {
    let snap = await getDocs(
      query(
        collection(db, path),
        where('tuVi', '>=', 0),
        orderBy('tuVi', 'desc'),
        limit(boundedLimit),
      ),
    );

    if (options?.canBackfillFromUsers) {
      try {
        const usersSnap = await getDocs(
          query(collection(db, 'users'), orderBy('tuVi', 'desc'), limit(50)),
        );
        const existingByUid = new Map<string, number>();
        for (const d of snap.docs) {
          existingByUid.set(d.id, normalizeRealmIndex(d.data().highestRealmIndex ?? 1));
        }

        const missingWrites: Promise<void>[] = [];
        for (const userDoc of usersSnap.docs) {
          if (!existingByUid.has(userDoc.id)) {
            const uData = userDoc.data();
            const uTuVi = Math.max(0, Math.min(100000000, Math.round(Number(uData.tuVi || 0))));
            const derivedRealm = getCultivationStatus(uTuVi).currentStage.majorIndex;
            const highestRealmIndex = Math.max(
              normalizeRealmIndex(uData.highestRealmIndex ?? 1),
              derivedRealm,
            );
            missingWrites.push(
              setDoc(doc(db, 'leaderboard', userDoc.id), {
                uid: userDoc.id,
                displayName: (String(uData.displayName || 'Học viên').trim() || 'Học viên').slice(0, 80),
                tuVi: uTuVi,
                highestRealmIndex,
                streakCount: Math.max(0, Math.min(100000, Math.round(Number(uData.streakCount || 0)))),
                updatedAt: serverTimestamp(),
              }),
            );
          }
        }
        if (missingWrites.length > 0) {
          await Promise.all(missingWrites);
          snap = await getDocs(
            query(
              collection(db, path),
              where('tuVi', '>=', 0),
              orderBy('tuVi', 'desc'),
              limit(boundedLimit),
            ),
          );
        }
      } catch (backfillErr) {
        console.warn('Bỏ qua đồng bộ phụ bảng xếp hạng từ users:', backfillErr);
      }
    }

    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          uid: String(data.uid || d.id),
          displayName: String(data.displayName || 'Học viên'),
          tuVi: Math.max(0, Math.floor(Number(data.tuVi || 0))),
          highestRealmIndex: normalizeRealmIndex(data.highestRealmIndex ?? 1),
          streakCount: Math.max(0, Math.floor(Number(data.streakCount || 0))),
        };
      })
      .sort(
        (a, b) =>
          b.tuVi - a.tuVi ||
          b.highestRealmIndex - a.highestRealmIndex ||
          b.streakCount - a.streakCount,
      )
      .slice(0, boundedLimit);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function syncUserCultivation(
  uid: string,
  streakCount: number,
  lastStudyDate: string,
  tuVi: number,
  displayName?: string,
  highestRealmIndex?: number,
): Promise<void> {
  const path = `users/${uid}`;
  const cleanStreak = Math.max(0, Math.min(100000, Math.round(streakCount)));
  const cleanTuVi = Math.max(0, Math.min(100000000, Math.round(tuVi)));
  const cleanHighest = highestRealmIndex !== undefined ? normalizeRealmIndex(highestRealmIndex) : undefined;

  try {
    const patch: Record<string, unknown> = {
      streakCount: cleanStreak,
      lastStudyDate: lastStudyDate.slice(0, 20),
      tuVi: cleanTuVi,
      updatedAt: serverTimestamp(),
    };
    if (cleanHighest !== undefined) {
      patch.highestRealmIndex = cleanHighest;
    }

    await updateDoc(doc(db, 'users', uid), patch);

    if (displayName && cleanHighest !== undefined) {
      await setDoc(doc(db, 'leaderboard', uid), {
        uid,
        displayName: (displayName.trim() || 'Học viên').slice(0, 80),
        tuVi: cleanTuVi,
        highestRealmIndex: cleanHighest,
        streakCount: cleanStreak,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncUserStreak(
  uid: string,
  streakCount: number,
  lastStudyDate: string,
  tuVi: number = 0,
): Promise<void> {
  return syncUserCultivation(uid, streakCount, lastStudyDate, tuVi);
}

// --- Admin CRUD ---

export async function adminSaveLesson(
  lesson: Lesson,
  adminUid: string,
  isNew: boolean,
): Promise<void> {
  const path = `lessons/${lesson.id}`;
  const cleanGrammars = lesson.grammars.slice(0, 20).map((g) => ({
    id: String(g.id).slice(0, 64),
    title: String(g.title).slice(0, 160),
    structure: String(g.structure).slice(0, 200),
    explanation: String(g.explanation).slice(0, 1000),
    exampleHanzi: String(g.exampleHanzi).slice(0, 300),
    examplePinyin: String(g.examplePinyin).slice(0, 400),
    exampleMeaning: String(g.exampleMeaning).slice(0, 400),
  }));

  try {
    if (isNew) {
      await setDoc(doc(db, 'lessons', lesson.id), {
        id: lesson.id,
        hskLevel: lesson.hskLevel,
        order: lesson.order,
        title: lesson.title.slice(0, 160),
        description: lesson.description.slice(0, 400),
        readingTitle: lesson.readingTitle.slice(0, 160),
        readingHanzi: lesson.readingHanzi.slice(0, 3000),
        readingPinyin: lesson.readingPinyin.slice(0, 3000),
        readingMeaning: lesson.readingMeaning.slice(0, 3000),
        grammars: cleanGrammars,
        isPublished: lesson.isPublished,
        createdBy: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'lessons', lesson.id), {
        hskLevel: lesson.hskLevel,
        order: lesson.order,
        title: lesson.title.slice(0, 160),
        description: lesson.description.slice(0, 400),
        readingTitle: lesson.readingTitle.slice(0, 160),
        readingHanzi: lesson.readingHanzi.slice(0, 3000),
        readingPinyin: lesson.readingPinyin.slice(0, 3000),
        readingMeaning: lesson.readingMeaning.slice(0, 3000),
        grammars: cleanGrammars,
        isPublished: lesson.isPublished,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function adminSwapLessonOrder(lessonA: Lesson, lessonB: Lesson): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'lessons', lessonA.id), {
      order: lessonB.order,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'lessons', lessonB.id), {
      order: lessonA.order,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `lessons/${lessonA.id}`);
  }
}

export async function adminDeleteLesson(lessonId: string, knownWordIds: string[] = []): Promise<void> {
  try {
    const childSnap = await getDocs(
      query(collection(db, 'words'), where('lessonId', '==', lessonId), limit(500)),
    );
    const allWordIds = Array.from(
      new Set([...knownWordIds, ...childSnap.docs.map((d) => d.id)]),
    );

    const chunkSize = 350;
    for (let i = 0; i < allWordIds.length; i += chunkSize) {
      const batch = writeBatch(db);
      for (const wid of allWordIds.slice(i, i + chunkSize)) {
        batch.delete(doc(db, 'words', wid));
      }
      await batch.commit();
    }

    await deleteDoc(doc(db, 'lessons', lessonId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `lessons/${lessonId}`);
  }
}

export async function adminSaveWord(word: VocabWord, isNew: boolean): Promise<void> {
  const path = `words/${word.id}`;
  const cleanTokens = word.sentenceTokens.slice(0, 25).map((t) => String(t).slice(0, 40));

  try {
    if (isNew) {
      await setDoc(doc(db, 'words', word.id), {
        id: word.id,
        lessonId: word.lessonId,
        hskLevel: word.hskLevel,
        order: word.order,
        hanzi: word.hanzi.slice(0, 40),
        pinyin: word.pinyin.slice(0, 120),
        meaning: word.meaning.slice(0, 240),
        exampleHanzi: word.exampleHanzi.slice(0, 300),
        examplePinyin: word.examplePinyin.slice(0, 400),
        exampleMeaning: word.exampleMeaning.slice(0, 400),
        sentenceTokens: cleanTokens,
        isPublished: word.isPublished,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'words', word.id), {
        lessonId: word.lessonId,
        hskLevel: word.hskLevel,
        order: word.order,
        hanzi: word.hanzi.slice(0, 40),
        pinyin: word.pinyin.slice(0, 120),
        meaning: word.meaning.slice(0, 240),
        exampleHanzi: word.exampleHanzi.slice(0, 300),
        examplePinyin: word.examplePinyin.slice(0, 400),
        exampleMeaning: word.exampleMeaning.slice(0, 400),
        sentenceTokens: cleanTokens,
        isPublished: word.isPublished,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function adminDeleteWord(wordId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'words', wordId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `words/${wordId}`);
  }
}

export async function adminBulkImportWords(words: VocabWord[]): Promise<void> {
  try {
    const chunkSize = 300;
    for (let i = 0; i < words.length; i += chunkSize) {
      const batch = writeBatch(db);
      const chunk = words.slice(i, i + chunkSize);
      for (const word of chunk) {
        batch.set(doc(db, 'words', word.id), {
          id: word.id,
          lessonId: word.lessonId,
          hskLevel: word.hskLevel,
          order: word.order,
          hanzi: word.hanzi.slice(0, 40),
          pinyin: word.pinyin.slice(0, 120),
          meaning: word.meaning.slice(0, 240),
          exampleHanzi: word.exampleHanzi.slice(0, 300),
          examplePinyin: word.examplePinyin.slice(0, 400),
          exampleMeaning: word.exampleMeaning.slice(0, 400),
          sentenceTokens: word.sentenceTokens.slice(0, 25).map((t) => String(t).slice(0, 40)),
          isPublished: word.isPublished,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'words/bulk');
  }
}

export async function adminBulkImportLessons(
  items: Array<{ lesson: Lesson; isNew: boolean }>,
  adminUid: string,
): Promise<void> {
  try {
    const chunkSize = 200;
    for (let i = 0; i < items.length; i += chunkSize) {
      const batch = writeBatch(db);
      const chunk = items.slice(i, i + chunkSize);

      for (const { lesson, isNew } of chunk) {
        const cleanGrammars = lesson.grammars.slice(0, 20).map((g) => ({
          id: String(g.id).slice(0, 64),
          title: String(g.title).slice(0, 160),
          structure: String(g.structure).slice(0, 200),
          explanation: String(g.explanation).slice(0, 1000),
          exampleHanzi: String(g.exampleHanzi).slice(0, 300),
          examplePinyin: String(g.examplePinyin).slice(0, 400),
          exampleMeaning: String(g.exampleMeaning).slice(0, 400),
        }));

        const lessonRef = doc(db, 'lessons', lesson.id);
        if (isNew) {
          batch.set(lessonRef, {
            id: lesson.id,
            hskLevel: lesson.hskLevel,
            order: lesson.order,
            title: lesson.title.slice(0, 160),
            description: lesson.description.slice(0, 400),
            readingTitle: lesson.readingTitle.slice(0, 160),
            readingHanzi: lesson.readingHanzi.slice(0, 3000),
            readingPinyin: lesson.readingPinyin.slice(0, 3000),
            readingMeaning: lesson.readingMeaning.slice(0, 3000),
            grammars: cleanGrammars,
            isPublished: Boolean(lesson.isPublished),
            createdBy: adminUid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.update(lessonRef, {
            hskLevel: lesson.hskLevel,
            order: lesson.order,
            title: lesson.title.slice(0, 160),
            description: lesson.description.slice(0, 400),
            readingTitle: lesson.readingTitle.slice(0, 160),
            readingHanzi: lesson.readingHanzi.slice(0, 3000),
            readingPinyin: lesson.readingPinyin.slice(0, 3000),
            readingMeaning: lesson.readingMeaning.slice(0, 3000),
            grammars: cleanGrammars,
            isPublished: Boolean(lesson.isPublished),
            updatedAt: serverTimestamp(),
          });
        }
      }

      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'lessons/bulk');
  }
}

export async function fetchHskLevelConfigs(): Promise<Record<number, HskLevelConfig>> {
  const map = readCachedHskConfigs();
  try {
    const snap = await getDocs(
      query(
        collection(db, 'hskConfigs'),
        where('hskLevel', 'in', [1, 2, 3, 4, 5, 6, 7, 8, 9]),
        limit(20),
      ),
    );
    if (!snap.empty) {
      for (const d of snap.docs) {
        const data = d.data();
        const lvl = Math.round(Number(data.hskLevel || 0));
        if (lvl >= 1 && lvl <= 9) {
          map[lvl] = {
            id: d.id,
            hskLevel: lvl,
            showPinyin: data.showPinyin !== false,
            requiredStageIndex: Math.max(
              getRealmPeakStageIndex(lvl),
              Math.min(80, Math.round(Number(data.requiredStageIndex || 0))),
            ),
            minCompletedLessons: Math.min(
              100,
              Math.max(0, Math.round(Number(data.minCompletedLessons || 0))),
            ),
            updatedBy: String(data.updatedBy || ''),
          };
        }
      }
      writeCachedHskConfigs(map);
    }
    return map;
  } catch (error) {
    console.warn('Không thể tải cài đặt cấp HSK từ Firestore, dùng cấu hình mặc định:', error);
    return map;
  }
}

export async function adminSaveHskLevelConfig(
  config: HskLevelConfig,
  adminUid: string,
): Promise<HskLevelConfig> {
  const hskLevel = Math.min(9, Math.max(1, Math.round(config.hskLevel)));
  const docId = getHskConfigDocId(hskLevel);
  const normalized: HskLevelConfig = {
    id: docId,
    hskLevel,
    showPinyin: Boolean(config.showPinyin),
    requiredStageIndex: Math.max(
      getRealmPeakStageIndex(hskLevel),
      Math.min(80, Math.round(config.requiredStageIndex || 0)),
    ),
    minCompletedLessons: Math.min(100, Math.max(0, Math.round(config.minCompletedLessons || 0))),
    updatedBy: adminUid,
  };

  try {
    await setDoc(doc(db, 'hskConfigs', docId), {
      id: normalized.id,
      hskLevel: normalized.hskLevel,
      showPinyin: normalized.showPinyin,
      requiredStageIndex: normalized.requiredStageIndex,
      minCompletedLessons: normalized.minCompletedLessons,
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    });
    const cached = readCachedHskConfigs();
    cached[hskLevel] = normalized;
    writeCachedHskConfigs(cached);
    return normalized;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `hskConfigs/${docId}`);
  }
}

// --- Website CMS (Hot Exams, Blog Posts, Spotlight Vocab, Letters/Slang, Stories, Home Config) ---

export function getDefaultStoriesList(): ManagedStory[] {
  return GRADED_STORIES.map((s) => ({
    ...s,
    isPublished: true,
  }));
}

export function getEmptySiteCmsContent(): SiteCmsContent {
  return {
    hotExams: [],
    blogPosts: [],
    spotlightVocab: [],
    letterEntries: [],
    stories: [],
    siteHomeConfig: { ...DEFAULT_SITE_HOME_CONFIG },
  };
}

export function getDefaultSiteCmsContent(): SiteCmsContent {
  return {
    hotExams: HSK_HOT_EXAMS.map((e) => ({ ...e, isPublished: true })),
    blogPosts: HOME_BLOG_POSTS.map((p) => ({ ...p, isPublished: true })),
    spotlightVocab: SPOTLIGHT_VOCAB_ITEMS.map((v) => ({ ...v, isPublished: true })),
    letterEntries: [...LETTERS_1001, ...GEN_Z_SLANG].map((entry) => ({
      ...entry,
      isPublished: true,
    })),
    stories: getDefaultStoriesList(),
    siteHomeConfig: { ...DEFAULT_SITE_HOME_CONFIG },
  };
}

function sanitizeSafeDocId(rawId: string, fallbackPrefix: string): string {
  const cleaned = rawId.trim().replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 120);
  return cleaned || `${fallbackPrefix}_${Date.now()}`;
}

function mapHotExamDoc(id: string, data: Record<string, unknown>): ManagedHotExam {
  const skillsRaw = Array.isArray(data.skills) ? data.skills : [];
  const rawTitle = typeof data.title === 'string' ? data.title.trim().slice(0, 200) : '';
  return {
    id,
    code: String(data.code || 'H10000').slice(0, 32),
    ...(rawTitle ? { title: rawTitle } : {}),
    hskLevel: Math.min(9, Math.max(1, Math.round(Number(data.hskLevel || 1)))),
    versionTag: String(data.versionTag || '2.0').slice(0, 32),
    publisher: String(data.publisher || 'Hanban').slice(0, 80),
    durationMinutes: Math.min(600, Math.max(1, Math.round(Number(data.durationMinutes || 40)))),
    questionCount: Math.min(300, Math.max(1, Math.round(Number(data.questionCount || 40)))),
    views: Math.min(100000000, Math.max(0, Math.round(Number(data.views || 0)))),
    skills: skillsRaw.slice(0, 8).map((s) => ({
      label: String((s as { label?: string })?.label || '').slice(0, 120),
    })),
    isPublished: data.isPublished !== false,
    ...(typeof data.hasQuestions === 'boolean' ? { hasQuestions: data.hasQuestions } : {}),
  };
}

function mapBlogPostDoc(id: string, data: Record<string, unknown>): ManagedBlogPost {
  const sectionsRaw = Array.isArray(data.sections) ? data.sections : [];
  return {
    id,
    rank: Math.min(1000, Math.max(1, Math.round(Number(data.rank || 1)))),
    title: String(data.title || '').slice(0, 240),
    category: String(data.category || 'Học tập').slice(0, 80),
    readTime: String(data.readTime || '5 phút đọc').slice(0, 40),
    excerpt: String(data.excerpt || '').slice(0, 600),
    sections: sectionsRaw.slice(0, 20).map((s) => ({
      heading: String((s as { heading?: string })?.heading || '').slice(0, 200),
      content: String((s as { content?: string })?.content || '').slice(0, 2000),
    })),
    isPublished: data.isPublished !== false,
  };
}

function mapSpotlightVocabDoc(id: string, data: Record<string, unknown>): ManagedSpotlightVocab {
  const kind = data.visualKind;
  const visualKind: ManagedSpotlightVocab['visualKind'] =
    kind === 'heart' || kind === 'book' || kind === 'tea' || kind === 'sun' ? kind : 'book';
  return {
    id,
    hanzi: String(data.hanzi || '').slice(0, 40),
    pinyin: String(data.pinyin || '').slice(0, 120),
    sinoViet: String(data.sinoViet || '').slice(0, 80),
    meaning: String(data.meaning || '').slice(0, 240),
    hskLevel: Math.min(9, Math.max(1, Math.round(Number(data.hskLevel || 1)))),
    exampleHanzi: String(data.exampleHanzi || '').slice(0, 300),
    examplePinyin: String(data.examplePinyin || '').slice(0, 400),
    exampleMeaning: String(data.exampleMeaning || '').slice(0, 400),
    visualKind,
    isPublished: data.isPublished !== false,
  };
}

function mapLetterEntryDoc(id: string, data: Record<string, unknown>): ManagedLetterEntry {
  const tokensRaw = Array.isArray(data.tokens) ? data.tokens : [];
  const saveWordRaw = (data.saveWord && typeof data.saveWord === 'object'
    ? data.saveWord
    : {}) as Record<string, unknown>;
  return {
    id,
    kind: data.kind === 'slang' ? 'slang' : 'letters',
    tag: String(data.tag || '').slice(0, 120),
    tokens: tokensRaw.slice(0, 120).map((t) => ({
      char: String((t as { char?: string })?.char || '').slice(0, 20),
      pinyin: String((t as { pinyin?: string })?.pinyin || '').slice(0, 40),
    })),
    translation: String(data.translation || '').slice(0, 600),
    saveWord: {
      hanzi: String(saveWordRaw.hanzi || '学习').slice(0, 40),
      pinyin: String(saveWordRaw.pinyin || '').slice(0, 120),
      meaning: String(saveWordRaw.meaning || 'học tập').slice(0, 240),
      hskLevel: Math.min(9, Math.max(1, Math.round(Number(saveWordRaw.hskLevel || 1)))),
    },
    isPublished: data.isPublished !== false,
  };
}

function mapStoryDoc(id: string, data: Record<string, unknown>): ManagedStory {
  const chaptersRaw = Array.isArray(data.chapters) ? data.chapters : [];
  const notesRaw = Array.isArray(data.vocabNotes) ? data.vocabNotes : [];
  return {
    id,
    hskLevel: Math.min(9, Math.max(1, Math.round(Number(data.hskLevel || 1)))),
    topic: String(data.topic || 'Đời sống').slice(0, 80),
    hanziTitle: String(data.hanziTitle || '').slice(0, 160),
    pinyinTitle: String(data.pinyinTitle || '').slice(0, 240),
    viTitle: String(data.viTitle || '').slice(0, 200),
    summary: String(data.summary || '').slice(0, 600),
    readMinutes: Math.min(180, Math.max(1, Math.round(Number(data.readMinutes || 5)))),
    chapters: chaptersRaw.slice(0, 20).map((ch, idx) => {
      const chObj = (ch && typeof ch === 'object' ? ch : {}) as Record<string, unknown>;
      const sents = Array.isArray(chObj.sentences) ? chObj.sentences : [];
      return {
        id: String(chObj.id || `ch_${idx + 1}`).slice(0, 64),
        title: String(chObj.title || `Chương ${idx + 1}`).slice(0, 160),
        sentences: sents.slice(0, 60).map((s) => ({
          hanzi: String((s as { hanzi?: string })?.hanzi || '').slice(0, 500),
          pinyin: String((s as { pinyin?: string })?.pinyin || '').slice(0, 700),
          meaning: String((s as { meaning?: string })?.meaning || '').slice(0, 700),
        })),
      };
    }),
    vocabNotes: notesRaw.slice(0, 40).map((n) => ({
      hanzi: String((n as { hanzi?: string })?.hanzi || '').slice(0, 40),
      pinyin: String((n as { pinyin?: string })?.pinyin || '').slice(0, 120),
      meaning: String((n as { meaning?: string })?.meaning || '').slice(0, 240),
    })),
    isPublished: data.isPublished !== false,
  };
}

function mapSlides(raw: unknown, fallback: SiteBannerSlide[]): SiteBannerSlide[] {
  if (!Array.isArray(raw) || raw.length === 0) return fallback;
  return raw.slice(0, 6).map((item, idx) => {
    const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const action =
      obj.action === 'practice' || obj.action === 'games' || obj.action === 'stories'
        ? obj.action
        : 'exam';
    const theme = obj.theme === 'red' || obj.theme === 'emerald' ? obj.theme : 'green';
    return {
      id: String(obj.id || `slide_${idx + 1}`).slice(0, 64),
      badge: String(obj.badge || '').slice(0, 80),
      title: String(obj.title || '').slice(0, 160),
      subtitle: String(obj.subtitle || '').slice(0, 300),
      ctaLabel: String(obj.ctaLabel || 'Xem ngay →').slice(0, 60),
      action,
      theme,
    };
  });
}

function mapSiteHomeConfigDoc(data?: Record<string, unknown>): SiteHomeConfig {
  if (!data) return { ...DEFAULT_SITE_HOME_CONFIG };
  return {
    id: 'home',
    tickerBadge: String(data.tickerBadge ?? DEFAULT_SITE_HOME_CONFIG.tickerBadge).slice(0, 80),
    tickerText: String(data.tickerText ?? DEFAULT_SITE_HOME_CONFIG.tickerText).slice(0, 800),
    heroSlides: mapSlides(data.heroSlides, DEFAULT_SITE_HOME_CONFIG.heroSlides),
    gameSlides: mapSlides(data.gameSlides, DEFAULT_SITE_HOME_CONFIG.gameSlides),
    brandName: String(data.brandName ?? DEFAULT_SITE_HOME_CONFIG.brandName).slice(0, 80),
    brandSubtitle: String(data.brandSubtitle ?? DEFAULT_SITE_HOME_CONFIG.brandSubtitle).slice(0, 160),
    brandDescription: String(
      data.brandDescription ?? DEFAULT_SITE_HOME_CONFIG.brandDescription,
    ).slice(0, 800),
    address: String(data.address ?? DEFAULT_SITE_HOME_CONFIG.address).slice(0, 240),
    phone: String(data.phone ?? DEFAULT_SITE_HOME_CONFIG.phone).slice(0, 80),
    companyLine: String(data.companyLine ?? DEFAULT_SITE_HOME_CONFIG.companyLine).slice(0, 240),
    email: String(data.email ?? DEFAULT_SITE_HOME_CONFIG.email).slice(0, 160),
    disclaimer: String(data.disclaimer ?? DEFAULT_SITE_HOME_CONFIG.disclaimer).slice(0, 800),
    updatedBy: String(data.updatedBy || ''),
  };
}

export async function fetchSiteCmsContent(): Promise<SiteCmsContent> {
  try {
    const [examSnap, blogSnap, spotSnap, letterSnap, storySnap, siteSnap] = await Promise.all([
      getDocs(query(collection(db, 'hotExams'), where('isPublished', '==', true), limit(40))),
      getDocs(query(collection(db, 'blogPosts'), where('isPublished', '==', true), limit(40))),
      getDocs(query(collection(db, 'spotlightVocab'), where('isPublished', '==', true), limit(60))),
      getDocs(query(collection(db, 'letterEntries'), where('isPublished', '==', true), limit(60))),
      getDocs(query(collection(db, 'stories'), where('isPublished', '==', true), limit(60))),
      getDoc(doc(db, 'siteConfigs', 'home')),
    ]);

    return {
      hotExams: examSnap.docs
        .map((d) => mapHotExamDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => a.hskLevel - b.hskLevel || a.code.localeCompare(b.code)),
      blogPosts: blogSnap.docs
        .map((d) => mapBlogPostDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => a.rank - b.rank),
      spotlightVocab: spotSnap.docs.map((d) =>
        mapSpotlightVocabDoc(d.id, d.data() as Record<string, unknown>),
      ),
      letterEntries: letterSnap.docs.map((d) =>
        mapLetterEntryDoc(d.id, d.data() as Record<string, unknown>),
      ),
      stories: storySnap.docs
        .map((d) => mapStoryDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => a.hskLevel - b.hskLevel),
      siteHomeConfig: siteSnap.exists()
        ? mapSiteHomeConfigDoc(siteSnap.data() as Record<string, unknown>)
        : { ...DEFAULT_SITE_HOME_CONFIG },
    };
  } catch (error) {
    console.warn('Không thể tải nội dung trang web từ Firestore:', error);
    return getEmptySiteCmsContent();
  }
}

export async function fetchAdminCmsContent(): Promise<SiteCmsContent> {
  try {
    const [examSnap, blogSnap, spotSnap, letterSnap, storySnap, siteSnap] = await Promise.all([
      getDocs(query(collection(db, 'hotExams'), limit(100))),
      getDocs(query(collection(db, 'blogPosts'), limit(100))),
      getDocs(query(collection(db, 'spotlightVocab'), limit(150))),
      getDocs(query(collection(db, 'letterEntries'), limit(150))),
      getDocs(query(collection(db, 'stories'), limit(100))),
      getDoc(doc(db, 'siteConfigs', 'home')),
    ]);

    return {
      hotExams: examSnap.docs
        .map((d) => mapHotExamDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => a.hskLevel - b.hskLevel || a.code.localeCompare(b.code)),
      blogPosts: blogSnap.docs
        .map((d) => mapBlogPostDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => a.rank - b.rank),
      spotlightVocab: spotSnap.docs.map((d) =>
        mapSpotlightVocabDoc(d.id, d.data() as Record<string, unknown>),
      ),
      letterEntries: letterSnap.docs.map((d) =>
        mapLetterEntryDoc(d.id, d.data() as Record<string, unknown>),
      ),
      stories: storySnap.docs
        .map((d) => mapStoryDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => a.hskLevel - b.hskLevel),
      siteHomeConfig: siteSnap.exists()
        ? mapSiteHomeConfigDoc(siteSnap.data() as Record<string, unknown>)
        : { ...DEFAULT_SITE_HOME_CONFIG },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'hotExams');
  }
}

function buildHotExamPayload(exam: ManagedHotExam): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    code: exam.code.trim().slice(0, 32) || sanitizeSafeDocId(exam.id, 'exam').slice(0, 32),
    hskLevel: Math.min(9, Math.max(1, Math.round(exam.hskLevel))),
    versionTag: exam.versionTag.trim().slice(0, 32) || '3.0',
    publisher: exam.publisher.trim().slice(0, 80) || 'Hán Ngữ HSK',
    durationMinutes: Math.min(600, Math.max(1, Math.round(exam.durationMinutes))),
    questionCount: Math.min(300, Math.max(1, Math.round(exam.questionCount))),
    views: Math.min(100000000, Math.max(0, Math.round(exam.views))),
    skills: exam.skills.slice(0, 8).map((s) => ({ label: s.label.trim().slice(0, 120) })),
    isPublished: Boolean(exam.isPublished),
    updatedAt: serverTimestamp(),
  };
  if (typeof exam.title === 'string') {
    payload.title = exam.title.trim().slice(0, 200);
  }
  if (typeof exam.hasQuestions === 'boolean') {
    payload.hasQuestions = exam.hasQuestions;
  }
  return payload;
}

export async function adminSaveHotExam(exam: ManagedHotExam, isNew: boolean): Promise<void> {
  const id = sanitizeSafeDocId(exam.id, 'exam');
  const path = `hotExams/${id}`;
  const payload = buildHotExamPayload(exam);
  try {
    if (isNew) {
      await setDoc(doc(db, 'hotExams', id), {
        id,
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'hotExams', id), payload);
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

function normalizeHotExamQuestionPayload(
  q: HotExamQuestion,
  examId: string,
  examKey: string,
): Record<string, unknown> {
  const qId = sanitizeSafeDocId(q.id, 'q');
  const validKeys: readonly HotExamOptionKey[] = ['A', 'B', 'C', 'D', 'E', 'F'];
  const options: HotExamOption[] = q.options
    .filter((o) => validKeys.includes(o.key))
    .slice(0, 6)
    .map((o) => ({
      key: o.key,
      text: String(o.text ?? '').slice(0, 1000),
      imageUrl: String(o.imageUrl ?? '').slice(0, 1000),
    }));
  const fallbackKey = options[0]?.key || 'A';
  const correct: HotExamOptionKey = options.some((o) => o.key === q.correct)
    ? q.correct
    : fallbackKey;

  return {
    id: qId,
    examId,
    examKey: examKey.trim().slice(0, 32),
    skill: q.skill === 'listening' ? 'listening' : 'reading',
    part: Math.min(4, Math.max(1, Math.round(q.part))),
    questionNo: Math.min(500, Math.max(1, Math.round(q.questionNo))),
    audioUrl: String(q.audioUrl ?? '').slice(0, 1000),
    imageUrl: String(q.imageUrl ?? '').slice(0, 1000),
    stem: String(q.stem ?? '').slice(0, 4000),
    stemPinyin: String(q.stemPinyin ?? '').slice(0, 4000),
    question: String(q.question ?? '').slice(0, 2000),
    options,
    correct,
    explanation: String(q.explanation ?? '').slice(0, 3000),
  };
}

export async function fetchHotExamQuestions(examId: string): Promise<HotExamQuestion[]> {
  const safeExamId = sanitizeSafeDocId(examId, 'exam');
  const path = `hotExams/${safeExamId}/questions`;
  try {
    const snap = await getDocs(
      query(
        collection(db, 'hotExams', safeExamId, 'questions'),
        where('examId', '==', safeExamId),
        limit(300),
      ),
    );
    const validKeys = new Set<HotExamOptionKey>(['A', 'B', 'C', 'D', 'E', 'F']);
    return snap.docs
      .map((d) => {
        const data = d.data() as Record<string, unknown>;
        const rawOpts = Array.isArray(data.options) ? data.options : [];
        const options: HotExamOption[] = rawOpts
          .slice(0, 6)
          .map((item) => {
            const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
            const rawKey = String(obj.key || 'A').toUpperCase() as HotExamOptionKey;
            return {
              key: validKeys.has(rawKey) ? rawKey : 'A',
              text: String(obj.text ?? ''),
              imageUrl: String(obj.imageUrl ?? ''),
            };
          });
        const rawCorrect = String(data.correct || 'A').toUpperCase() as HotExamOptionKey;
        return {
          id: d.id,
          examId: String(data.examId || safeExamId),
          examKey: String(data.examKey || ''),
          skill: data.skill === 'listening' ? 'listening' : 'reading',
          part: Math.min(4, Math.max(1, Math.round(Number(data.part || 1)))),
          questionNo: Math.min(500, Math.max(1, Math.round(Number(data.questionNo || 1)))),
          audioUrl: String(data.audioUrl ?? ''),
          imageUrl: String(data.imageUrl ?? ''),
          stem: String(data.stem ?? ''),
          stemPinyin: String(data.stemPinyin ?? ''),
          question: String(data.question ?? ''),
          options,
          correct: validKeys.has(rawCorrect) ? rawCorrect : options[0]?.key || 'A',
          explanation: String(data.explanation ?? ''),
        } satisfies HotExamQuestion;
      })
      .sort((a, b) => a.questionNo - b.questionNo || a.id.localeCompare(b.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminBulkImportHotExams(
  items: Array<{ exam: ManagedHotExam; questions: HotExamQuestion[]; isNew: boolean }>,
): Promise<void> {
  try {
    for (const { exam, questions, isNew } of items) {
      const safeExamId = sanitizeSafeDocId(exam.id, 'exam');
      const examRef = doc(db, 'hotExams', safeExamId);

      if (!isNew) {
        const existingQSnap = await getDocs(
          query(collection(db, 'hotExams', safeExamId, 'questions'), limit(350)),
        );
        const oldIds = existingQSnap.docs.map((d) => d.id);
        for (let i = 0; i < oldIds.length; i += 250) {
          const delBatch = writeBatch(db);
          for (const qid of oldIds.slice(i, i + 250)) {
            delBatch.delete(doc(db, 'hotExams', safeExamId, 'questions', qid));
          }
          await delBatch.commit();
        }
      }

      const firstChunkSize = 200;
      const firstQuestions = questions.slice(0, firstChunkSize);
      const firstBatch = writeBatch(db);
      const examPayload = buildHotExamPayload({ ...exam, id: safeExamId, hasQuestions: true });

      if (isNew) {
        firstBatch.set(examRef, {
          id: safeExamId,
          ...examPayload,
          createdAt: serverTimestamp(),
        });
      } else {
        firstBatch.update(examRef, examPayload);
      }

      for (const q of firstQuestions) {
        const qPayload = normalizeHotExamQuestionPayload(q, safeExamId, exam.code);
        firstBatch.set(doc(db, 'hotExams', safeExamId, 'questions', String(qPayload.id)), {
          ...qPayload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await firstBatch.commit();

      for (let i = firstChunkSize; i < questions.length; i += 250) {
        const batch = writeBatch(db);
        for (const q of questions.slice(i, i + 250)) {
          const qPayload = normalizeHotExamQuestionPayload(q, safeExamId, exam.code);
          batch.set(doc(db, 'hotExams', safeExamId, 'questions', String(qPayload.id)), {
            ...qPayload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'hotExams/bulk');
  }
}

export async function adminUpdateHotExamQuestionAudio(
  examId: string,
  questionId: string,
  audioUrl: string,
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || !isAdminAccountEmail(user.email)) {
    throw new Error('Chỉ tài khoản quản trị đã xác thực mới được cập nhật audio câu hỏi.');
  }

  const safeExamId = sanitizeSafeDocId(examId, 'exam');
  const safeQuestionId = sanitizeSafeDocId(questionId, 'q');
  const path = `hotExams/${safeExamId}/questions/${safeQuestionId}`;
  try {
    await updateDoc(doc(db, 'hotExams', safeExamId, 'questions', safeQuestionId), {
      audioUrl: audioUrl.trim().slice(0, 1000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminDeleteHotExam(examId: string): Promise<void> {
  try {
    const qSnap = await getDocs(
      query(collection(db, 'hotExams', examId, 'questions'), limit(350)),
    );
    const qIds = qSnap.docs.map((d) => d.id);
    for (let i = 0; i < qIds.length; i += 250) {
      const batch = writeBatch(db);
      for (const qid of qIds.slice(i, i + 250)) {
        batch.delete(doc(db, 'hotExams', examId, 'questions', qid));
      }
      await batch.commit();
    }
    await deleteDoc(doc(db, 'hotExams', examId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `hotExams/${examId}`);
  }
}

export async function adminSaveBlogPost(post: ManagedBlogPost, isNew: boolean): Promise<void> {
  const id = sanitizeSafeDocId(post.id, 'blog');
  const path = `blogPosts/${id}`;
  const payload = {
    rank: Math.min(1000, Math.max(1, Math.round(post.rank))),
    title: post.title.trim().slice(0, 240) || 'Bài viết mới',
    category: post.category.trim().slice(0, 80) || 'Học tập',
    readTime: post.readTime.trim().slice(0, 40) || '5 phút đọc',
    excerpt: post.excerpt.trim().slice(0, 600),
    sections: post.sections.slice(0, 20).map((s) => ({
      heading: s.heading.trim().slice(0, 200) || 'Nội dung',
      content: s.content.trim().slice(0, 2000),
    })),
    isPublished: Boolean(post.isPublished),
    updatedAt: serverTimestamp(),
  };
  try {
    if (isNew) {
      await setDoc(doc(db, 'blogPosts', id), {
        id,
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'blogPosts', id), payload);
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function adminDeleteBlogPost(postId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'blogPosts', postId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `blogPosts/${postId}`);
  }
}

export async function adminSaveSpotlightVocab(
  item: ManagedSpotlightVocab,
  isNew: boolean,
): Promise<void> {
  const id = sanitizeSafeDocId(item.id, 'spot');
  const path = `spotlightVocab/${id}`;
  const payload = {
    hanzi: item.hanzi.trim().slice(0, 40) || '学',
    pinyin: item.pinyin.trim().slice(0, 120) || 'xué',
    sinoViet: item.sinoViet.trim().slice(0, 80),
    meaning: item.meaning.trim().slice(0, 240) || 'học',
    hskLevel: Math.min(9, Math.max(1, Math.round(item.hskLevel))),
    exampleHanzi: item.exampleHanzi.trim().slice(0, 300),
    examplePinyin: item.examplePinyin.trim().slice(0, 400),
    exampleMeaning: item.exampleMeaning.trim().slice(0, 400),
    visualKind: item.visualKind,
    isPublished: Boolean(item.isPublished),
    updatedAt: serverTimestamp(),
  };
  try {
    if (isNew) {
      await setDoc(doc(db, 'spotlightVocab', id), {
        id,
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'spotlightVocab', id), payload);
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function adminDeleteSpotlightVocab(itemId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'spotlightVocab', itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `spotlightVocab/${itemId}`);
  }
}

export async function adminSaveLetterEntry(
  entry: ManagedLetterEntry,
  isNew: boolean,
): Promise<void> {
  const id = sanitizeSafeDocId(entry.id, 'letter');
  const path = `letterEntries/${id}`;
  const payload = {
    kind: entry.kind,
    tag: entry.tag.trim().slice(0, 120) || 'Thư song ngữ',
    tokens: entry.tokens.slice(0, 120).map((t) => ({
      char: t.char.slice(0, 20),
      pinyin: t.pinyin.slice(0, 40),
    })),
    translation: entry.translation.trim().slice(0, 600),
    saveWord: {
      hanzi: entry.saveWord.hanzi.trim().slice(0, 40) || '学习',
      pinyin: entry.saveWord.pinyin.trim().slice(0, 120),
      meaning: entry.saveWord.meaning.trim().slice(0, 240) || 'học tập',
      hskLevel: Math.min(9, Math.max(1, Math.round(entry.saveWord.hskLevel))),
    },
    isPublished: Boolean(entry.isPublished),
    updatedAt: serverTimestamp(),
  };
  try {
    if (isNew) {
      await setDoc(doc(db, 'letterEntries', id), {
        id,
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'letterEntries', id), payload);
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function adminDeleteLetterEntry(entryId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'letterEntries', entryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `letterEntries/${entryId}`);
  }
}

export async function adminSaveStory(story: ManagedStory, isNew: boolean): Promise<void> {
  const id = sanitizeSafeDocId(story.id, 'story');
  const path = `stories/${id}`;
  const payload = {
    hskLevel: Math.min(9, Math.max(1, Math.round(story.hskLevel))),
    topic: story.topic.trim().slice(0, 80) || 'Đời sống',
    hanziTitle: story.hanziTitle.trim().slice(0, 160) || '故事',
    pinyinTitle: story.pinyinTitle.trim().slice(0, 240),
    viTitle: story.viTitle.trim().slice(0, 200) || 'Truyện mới',
    summary: story.summary.trim().slice(0, 600),
    readMinutes: Math.min(180, Math.max(1, Math.round(story.readMinutes))),
    chapters: story.chapters.slice(0, 20).map((c, idx) => ({
      id: sanitizeSafeDocId(c.id || `ch_${idx + 1}`, 'ch'),
      title: c.title.trim().slice(0, 160) || `Chương ${idx + 1}`,
      sentences: c.sentences.slice(0, 60).map((s) => ({
        hanzi: s.hanzi.trim().slice(0, 500),
        pinyin: s.pinyin.trim().slice(0, 700),
        meaning: s.meaning.trim().slice(0, 700),
      })),
    })),
    vocabNotes: story.vocabNotes.slice(0, 40).map((n) => ({
      hanzi: n.hanzi.trim().slice(0, 40) || '词',
      pinyin: n.pinyin.trim().slice(0, 120),
      meaning: n.meaning.trim().slice(0, 240),
    })),
    isPublished: Boolean(story.isPublished),
    updatedAt: serverTimestamp(),
  };
  try {
    if (isNew) {
      await setDoc(doc(db, 'stories', id), {
        id,
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'stories', id), payload);
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function adminDeleteStory(storyId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'stories', storyId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `stories/${storyId}`);
  }
}

export async function adminSaveSiteHomeConfig(
  config: SiteHomeConfig,
  adminUid: string,
): Promise<SiteHomeConfig> {
  const normalized: SiteHomeConfig = {
    id: 'home',
    tickerBadge: config.tickerBadge.trim().slice(0, 80),
    tickerText: config.tickerText.trim().slice(0, 800),
    heroSlides: config.heroSlides.slice(0, 6).map((s, idx) => ({
      id: sanitizeSafeDocId(s.id || `hero_${idx + 1}`, 'hero'),
      badge: s.badge.trim().slice(0, 80),
      title: s.title.trim().slice(0, 160) || 'HSK 3.0',
      subtitle: s.subtitle.trim().slice(0, 300),
      ctaLabel: s.ctaLabel.trim().slice(0, 60) || 'Xem ngay →',
      action: s.action,
      theme: s.theme,
    })),
    gameSlides: config.gameSlides.slice(0, 6).map((s, idx) => ({
      id: sanitizeSafeDocId(s.id || `game_${idx + 1}`, 'game'),
      badge: s.badge.trim().slice(0, 80),
      title: s.title.trim().slice(0, 160) || 'Kho Game HSK',
      subtitle: s.subtitle.trim().slice(0, 300),
      ctaLabel: s.ctaLabel.trim().slice(0, 60) || 'Chơi ngay →',
      action: s.action,
      theme: s.theme,
    })),
    brandName: config.brandName.trim().slice(0, 80) || 'Hán Ngữ HSK',
    brandSubtitle: config.brandSubtitle.trim().slice(0, 160),
    brandDescription: config.brandDescription.trim().slice(0, 800),
    address: config.address.trim().slice(0, 240),
    phone: config.phone.trim().slice(0, 80),
    companyLine: config.companyLine.trim().slice(0, 240),
    email: config.email.trim().slice(0, 160),
    disclaimer: config.disclaimer.trim().slice(0, 800),
    updatedBy: adminUid,
  };
  try {
    await setDoc(doc(db, 'siteConfigs', 'home'), {
      ...normalized,
      updatedAt: serverTimestamp(),
    });
    return normalized;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'siteConfigs/home');
  }
}

// --- Notifications Inbox & Admin Notifications ---

const VALID_NOTIFICATION_ICONS: ReadonlySet<NotificationIconKind> = new Set([
  'bell',
  'sparkles',
  'book',
  'flame',
  'crown',
  'gift',
  'megaphone',
]);

function mapNotificationDoc(id: string, data: Record<string, unknown>): AppNotification {
  const rawIcon = String(data.icon || 'bell') as NotificationIconKind;
  const icon: NotificationIconKind = VALID_NOTIFICATION_ICONS.has(rawIcon) ? rawIcon : 'bell';
  const targetAudience: NotificationAudience = data.targetAudience === 'vip' ? 'vip' : 'all';
  const createdAtMs =
    typeof (data.createdAt as { toMillis?: () => number } | undefined)?.toMillis === 'function'
      ? (data.createdAt as { toMillis: () => number }).toMillis()
      : Date.now();
  const expiresAtMs =
    typeof data.expiresAtMs === 'number' && Number.isFinite(data.expiresAtMs) && data.expiresAtMs >= 0
      ? Math.round(data.expiresAtMs)
      : null;

  return {
    id,
    title: String(data.title || '').slice(0, 160),
    content: String(data.content || '').slice(0, 2000),
    icon,
    link: String(data.link || '').slice(0, 200),
    targetAudience,
    expiresAtMs,
    createdAtMs,
    createdBy: String(data.createdBy || ''),
    source: 'admin',
  };
}

export async function fetchAdminNotifications(): Promise<AppNotification[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'notifications'), orderBy('createdAt', 'desc'), limit(100)),
    );
    return snap.docs.map((d) => mapNotificationDoc(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'notifications');
  }
}

export async function fetchActiveNotifications(options: {
  isVip: boolean;
  isAdmin?: boolean;
}): Promise<AppNotification[]> {
  try {
    const q = options.isAdmin
      ? query(collection(db, 'notifications'), orderBy('createdAt', 'desc'), limit(50))
      : options.isVip
        ? query(
            collection(db, 'notifications'),
            where('targetAudience', 'in', ['all', 'vip']),
            orderBy('createdAt', 'desc'),
            limit(50),
          )
        : query(
            collection(db, 'notifications'),
            where('targetAudience', '==', 'all'),
            orderBy('createdAt', 'desc'),
            limit(50),
          );

    const snap = await getDocs(q);
    return snap.docs.map((d) => mapNotificationDoc(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    console.warn('Không thể tải thông báo từ Firestore:', error);
    return [];
  }
}

export async function adminSaveNotification(
  input: {
    id: string;
    title: string;
    content: string;
    icon: NotificationIconKind;
    link: string;
    targetAudience: NotificationAudience;
    expiresAtMs: number | null;
  },
  adminUid: string,
  isNew: boolean,
): Promise<void> {
  const id = sanitizeSafeDocId(input.id, 'notif');
  const path = `notifications/${id}`;
  const icon: NotificationIconKind = VALID_NOTIFICATION_ICONS.has(input.icon) ? input.icon : 'bell';
  const targetAudience: NotificationAudience = input.targetAudience === 'vip' ? 'vip' : 'all';
  const expiresAtMs =
    typeof input.expiresAtMs === 'number' && Number.isFinite(input.expiresAtMs) && input.expiresAtMs >= 0
      ? Math.round(input.expiresAtMs)
      : null;

  const payload = {
    title: input.title.trim().slice(0, 160) || 'Thông báo mới',
    content: input.content.trim().slice(0, 2000) || 'Nội dung thông báo.',
    icon,
    link: input.link.trim().slice(0, 200),
    targetAudience,
    expiresAtMs,
    updatedAt: serverTimestamp(),
  };

  try {
    if (isNew) {
      await setDoc(doc(db, 'notifications', id), {
        id,
        ...payload,
        createdBy: adminUid,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'notifications', id), payload);
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function adminDeleteNotification(notificationId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'notifications', notificationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `notifications/${notificationId}`);
  }
}

export async function fetchUserNotificationReads(uid: string): Promise<Record<string, boolean>> {
  try {
    const snap = await getDocs(
      query(
        collection(db, 'users', uid, 'notificationReads'),
        where('userId', '==', uid),
        limit(200),
      ),
    );
    const out: Record<string, boolean> = {};
    for (const d of snap.docs) {
      out[d.id] = true;
    }
    return out;
  } catch (error) {
    console.warn('Không thể tải trạng thái đã đọc thông báo:', error);
    return {};
  }
}

export async function markNotificationReadFirestore(
  uid: string,
  notificationId: string,
): Promise<void> {
  const safeId = sanitizeSafeDocId(notificationId, 'notif');
  const path = `users/${uid}/notificationReads/${safeId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'notificationReads', safeId), {
      userId: uid,
      notificationId: safeId,
      readAtMs: Date.now(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function markAllNotificationsReadFirestore(
  uid: string,
  notificationIds: string[],
): Promise<void> {
  const uniqueIds = Array.from(
    new Set(notificationIds.map((id) => sanitizeSafeDocId(id, 'notif'))),
  ).slice(0, 200);
  if (uniqueIds.length === 0) return;

  try {
    const batch = writeBatch(db);
    const nowMs = Date.now();
    for (const id of uniqueIds) {
      batch.set(doc(db, 'users', uid, 'notificationReads', id), {
        userId: uid,
        notificationId: id,
        readAtMs: nowMs,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/notificationReads`);
  }
}

// --- Dê An An Daily Assistant Usage ---

export async function fetchUserAssistantUsage(
  uid: string,
  dateKey: string,
): Promise<AssistantUsageRecord> {
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'assistantUsage', dateKey));
    if (!snap.exists()) {
      return { dateKey, count: 0 };
    }
    const data = snap.data();
    return {
      dateKey,
      count: Math.max(0, Math.floor(Number(data.count || 0))),
    };
  } catch (error) {
    console.warn('Không thể tải lượt hỏi Dê An An hôm nay:', error);
    return { dateKey, count: 0 };
  }
}

export async function incrementUserAssistantUsage(
  uid: string,
  dateKey: string,
  currentCount: number,
  maxQuota: number,
): Promise<AssistantUsageRecord> {
  const nextCount = Math.min(maxQuota, Math.max(1, Math.floor(currentCount) + 1));
  const path = `users/${uid}/assistantUsage/${dateKey}`;
  try {
    await setDoc(doc(db, 'users', uid, 'assistantUsage', dateKey), {
      userId: uid,
      dateKey,
      count: nextCount,
      updatedAt: serverTimestamp(),
    });
    return { dateKey, count: nextCount };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}



