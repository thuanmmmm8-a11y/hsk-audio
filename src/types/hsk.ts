export type UserRole = 'admin' | 'hocvien';

export type HskLevelNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export interface UserProfile {
  uid: string;
  displayName: string;
  email?: string;
  role: UserRole;
  isVip?: boolean;
  streakCount: number;
  lastStudyDate: string;
  tuVi: number;
  highestRealmIndex?: number;
}

export interface LeaderboardEntry {
  uid: string;
  displayName: string;
  tuVi: number;
  highestRealmIndex: number;
  streakCount: number;
}

export interface GrammarPoint {
  id: string;
  title: string;
  structure: string;
  explanation: string;
  exampleHanzi: string;
  examplePinyin: string;
  exampleMeaning: string;
}

export interface Lesson {
  id: string;
  hskLevel: number;
  order: number;
  title: string;
  description: string;
  readingTitle: string;
  readingHanzi: string;
  readingPinyin: string;
  readingMeaning: string;
  grammars: GrammarPoint[];
  isPublished: boolean;
  createdBy: string;
}

export interface VocabWord {
  id: string;
  lessonId: string;
  hskLevel: number;
  order: number;
  hanzi: string;
  pinyin: string;
  meaning: string;
  exampleHanzi: string;
  examplePinyin: string;
  exampleMeaning: string;
  sentenceTokens: string[];
  isPublished: boolean;
}

export type SrsRating = 'again' | 'hard' | 'good' | 'easy';

export interface SrsProgress {
  userId: string;
  wordId: string;
  lessonId: string;
  hskLevel: number;
  interval: number; // days
  repetition: number;
  easeFactor: number;
  nextReviewAt: number; // epoch ms
  lastReviewedAt: number; // epoch ms
  correctCount: number;
  wrongCount: number;
  mastered: boolean;
}

export interface LessonProgress {
  userId: string;
  lessonId: string;
  hskLevel: number;
  vocabDone: boolean;
  translateDone: boolean;
  sentenceDone: boolean;
  writingDone: boolean;
  miniTestPassed: boolean;
  bestScore: number;
}

export interface WrongTestItem {
  prompt: string;
  userAnswer: string;
  correctAnswer: string;
  pinyin: string;
  wordId?: string;
}

export interface TestResult {
  id: string;
  userId: string;
  testType: 'mini' | 'level';
  hskLevel: number;
  lessonId: string;
  score: number;
  correctCount: number;
  totalQuestions: number;
  durationSeconds: number;
  wrongItems: WrongTestItem[];
  createdAtMs: number;
}

export interface HskLevelConfig {
  id: string; // e.g. 'hsk_1' .. 'hsk_9'
  hskLevel: number; // 1..9
  showPinyin: boolean;
  requiredStageIndex: number; // 0..80 in CULTIVATION_STAGES
  minCompletedLessons: number; // 0..100
  updatedBy: string;
}

export interface HotExamSkillChip {
  label: string;
}

export type HotExamSkill = 'listening' | 'reading';
export type HotExamOptionKey = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';

export interface HotExamOption {
  key: HotExamOptionKey;
  text: string;
  imageUrl: string;
}

export interface HotExamQuestion {
  id: string;
  examId: string;
  examKey: string;
  skill: HotExamSkill;
  part: number;
  questionNo: number;
  audioUrl: string;
  imageUrl: string;
  stem: string;
  stemPinyin: string;
  question: string;
  options: HotExamOption[];
  correct: HotExamOptionKey;
  explanation: string;
}

export interface ManagedHotExam {
  id: string;
  code: string;
  title?: string;
  hskLevel: number;
  versionTag: string;
  publisher: string;
  durationMinutes: number;
  questionCount: number;
  views: number;
  skills: HotExamSkillChip[];
  isPublished: boolean;
  hasQuestions?: boolean;
}

export interface HomeBlogSection {
  heading: string;
  content: string;
}

export interface ManagedBlogPost {
  id: string;
  rank: number;
  title: string;
  category: string;
  readTime: string;
  excerpt: string;
  sections: HomeBlogSection[];
  isPublished: boolean;
}

export type SpotlightVisualKind = 'heart' | 'book' | 'tea' | 'sun';

export interface ManagedSpotlightVocab {
  id: string;
  hanzi: string;
  pinyin: string;
  sinoViet: string;
  meaning: string;
  hskLevel: number;
  exampleHanzi: string;
  examplePinyin: string;
  exampleMeaning: string;
  visualKind: SpotlightVisualKind;
  isPublished: boolean;
}

export interface RubyToken {
  char: string;
  pinyin: string;
}

export interface LetterSaveWord {
  hanzi: string;
  pinyin: string;
  meaning: string;
  hskLevel: number;
}

export interface ManagedLetterEntry {
  id: string;
  kind: 'letters' | 'slang';
  tag: string;
  tokens: RubyToken[];
  translation: string;
  saveWord: LetterSaveWord;
  isPublished: boolean;
}

export interface ManagedStorySentence {
  hanzi: string;
  pinyin: string;
  meaning: string;
}

export interface ManagedStoryChapter {
  id: string;
  title: string;
  sentences: ManagedStorySentence[];
}

export interface ManagedStoryVocabNote {
  hanzi: string;
  pinyin: string;
  meaning: string;
}

export interface ManagedStory {
  id: string;
  hskLevel: number;
  topic: string;
  hanziTitle: string;
  pinyinTitle: string;
  viTitle: string;
  summary: string;
  readMinutes: number;
  chapters: ManagedStoryChapter[];
  vocabNotes: ManagedStoryVocabNote[];
  isPublished: boolean;
}

export interface SiteBannerSlide {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  action: 'exam' | 'practice' | 'games' | 'stories';
  theme: 'green' | 'red' | 'emerald';
}

export interface SiteHomeConfig {
  id: 'home';
  tickerBadge: string;
  tickerText: string;
  heroSlides: SiteBannerSlide[];
  gameSlides: SiteBannerSlide[];
  brandName: string;
  brandSubtitle: string;
  brandDescription: string;
  address: string;
  phone: string;
  companyLine: string;
  email: string;
  disclaimer: string;
  updatedBy: string;
}

export interface SiteCmsContent {
  hotExams: ManagedHotExam[];
  blogPosts: ManagedBlogPost[];
  spotlightVocab: ManagedSpotlightVocab[];
  letterEntries: ManagedLetterEntry[];
  stories: ManagedStory[];
  siteHomeConfig: SiteHomeConfig;
}

export interface DisplayLeaderboardRow {
  uid: string;
  rank: number;
  name: string;
  points: number;
  streakDays: number;
  initials: string;
  avatarBg: string;
  isCurrentUser?: boolean;
}


