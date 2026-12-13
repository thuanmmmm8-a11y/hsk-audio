import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Compass,
  Flame,
  History,
  Shield,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import {
  LEVEL_EXAM_MIN_CORRECT,
  LEVEL_EXAM_TOTAL_QUESTIONS,
  getBestRealmExamResult,
  getCultivationStatus,
  isLevelExamPassed,
  resolveHighestRealmIndex,
} from '../config/cultivation';
import { getCompletedLessonCountForLevel } from '../config/hskSettings';
import type { Lesson, LessonProgress, SrsProgress, TestResult, UserProfile, VocabWord } from '../types/hsk';
import { getNeutralHskLevelLabel, getNeutralStageLabel } from '../utils/dashboard';
import {
  getLessonCompletionPercent,
  getLevelCompletionPercent,
  getMasteredWordCount,
} from '../utils/srs';
import { DaiNangLeaderboard } from './DaiNangLeaderboard';
import { HonorTitleBadge } from './HonorTitleBadge';
import { QiProgressBar, ScrollCard } from './XianxiaDecor';

type VaultTab = 'overview' | 'leaderboard' | 'treasures' | 'progress' | 'history';
type TreasureFilter = 'all' | 'unlocked' | 'locked';
type HistoryFilter = 'all' | 'level' | 'mini';

interface ProgressViewProps {
  lessons: Lesson[];
  words: VocabWord[];
  lessonProgressMap: Record<string, LessonProgress>;
  srsMap: Record<string, SrsProgress>;
  testResults: TestResult[];
  streakCount: number;
  tuVi: number;
  profile?: UserProfile | null;
  highestRealmIndex?: number;
  isAdminUser?: boolean;
  canSyncCloud?: boolean;
}

export const ProgressView: React.FC<ProgressViewProps> = ({
  lessons,
  words,
  lessonProgressMap,
  srsMap,
  testResults,
  streakCount,
  tuVi,
  profile = null,
  highestRealmIndex,
  isAdminUser = false,
  canSyncCloud = true,
}) => {
  const [activeVaultTab, setActiveVaultTab] = useState<VaultTab>('overview');
  const [treasureFilter, setTreasureFilter] = useState<TreasureFilter>('all');
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>('all');
  const [expandedTestId, setExpandedTestId] = useState<string | null>(null);

  const masteredCount = getMasteredWordCount(srsMap);
  const studiedCount = Object.keys(srsMap).length;
  const publishedLessons = useMemo(() => lessons.filter((l) => l.isPublished), [lessons]);
  const cultivation = useMemo(() => getCultivationStatus(tuVi, testResults), [tuVi, testResults]);
  const [expandedLevel, setExpandedLevel] = useState<number | null>(
    () => cultivation.currentStage.majorIndex,
  );

  const resolvedHighestRealm = useMemo(
    () =>
      resolveHighestRealmIndex(
        highestRealmIndex ?? profile?.highestRealmIndex,
        cultivation.currentStage.majorIndex,
      ),
    [highestRealmIndex, profile?.highestRealmIndex, cultivation.currentStage.majorIndex],
  );
  const currentRealmExamBest = useMemo(
    () => getBestRealmExamResult(cultivation.currentStage.majorIndex, testResults),
    [cultivation.currentStage.majorIndex, testResults],
  );
  const currentRealmPublishedCount = useMemo(
    () => publishedLessons.filter((l) => l.hskLevel === cultivation.currentStage.majorIndex).length,
    [publishedLessons, cultivation.currentStage.majorIndex],
  );
  const currentRealmCompletedCount = useMemo(
    () =>
      getCompletedLessonCountForLevel(
        cultivation.currentStage.majorIndex,
        publishedLessons,
        lessonProgressMap,
      ),
    [cultivation.currentStage.majorIndex, publishedLessons, lessonProgressMap],
  );

  const passedLevelTests = testResults.filter(
    (tr) => tr.testType === 'level' && isLevelExamPassed(tr.correctCount, tr.totalQuestions),
  ).length;
  const passedMiniTests = testResults.filter(
    (tr) => tr.testType === 'mini' && tr.score >= 70,
  ).length;

  const currentStageLabel = getNeutralStageLabel(
    cultivation.currentStage.majorIndex,
    cultivation.currentStage.tierIndex,
    cultivation.isAtRealmPeak,
  );
  const nextStageLabel = cultivation.nextStage
    ? getNeutralStageLabel(
        cultivation.nextStage.majorIndex,
        cultivation.nextStage.tierIndex,
        false,
      )
    : '';

  const treasures = useMemo(
    () => [
      {
        id: 'first_qi',
        name: 'Điểm khởi đầu',
        code: '01',
        condition: 'Tích lũy ít nhất 1 điểm đầu tiên',
        unlocked: tuVi >= 1,
      },
      {
        id: 'truc_co',
        name: 'Chinh phục HSK 2',
        code: 'H2',
        condition: 'Đạt cấp độ HSK 2 trở lên',
        unlocked: cultivation.currentStage.majorIndex >= 2,
      },
      {
        id: 'streak_7',
        name: 'Kiên trì 7 ngày',
        code: '7D',
        condition: 'Đạt chuỗi 7 ngày học liên tục',
        unlocked: streakCount >= 7,
      },
      {
        id: 'master_20',
        name: 'Thuộc 20 từ vựng',
        code: '20W',
        condition: 'Ghi nhớ từ 20 từ vựng trở lên',
        unlocked: masteredCount >= 20,
      },
      {
        id: 'mini_pass',
        name: 'Vượt qua Mini Test',
        code: 'MT',
        condition: 'Hoàn thành ít nhất 1 bài Mini Test (>= 70%)',
        unlocked: passedMiniTests >= 1,
      },
      {
        id: 'heaven_tribulation',
        name: 'Thi tổng hợp cấp HSK',
        code: 'HSK',
        condition: 'Đạt chuẩn 1 bài kiểm tra tổng hợp cấp HSK',
        unlocked: passedLevelTests >= 1,
      },
    ],
    [
      tuVi,
      cultivation.currentStage.majorIndex,
      streakCount,
      masteredCount,
      passedMiniTests,
      passedLevelTests,
    ],
  );

  const unlockedTreasureCount = useMemo(
    () => treasures.filter((t) => t.unlocked).length,
    [treasures],
  );

  const filteredTreasures = useMemo(() => {
    if (treasureFilter === 'unlocked') return treasures.filter((t) => t.unlocked);
    if (treasureFilter === 'locked') return treasures.filter((t) => !t.unlocked);
    return treasures;
  }, [treasures, treasureFilter]);

  const filteredTestResults = useMemo(() => {
    if (historyFilter === 'all') return testResults;
    return testResults.filter((tr) => tr.testType === historyFilter);
  }, [testResults, historyFilter]);

  const vaultTabs: Array<{ id: VaultTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Tổng quan', icon: <Compass className="w-4 h-4" /> },
    { id: 'leaderboard', label: 'Bảng xếp hạng', icon: <Trophy className="w-4 h-4" /> },
    {
      id: 'treasures',
      label: `Huy hiệu (${unlockedTreasureCount}/${treasures.length})`,
      icon: <Award className="w-4 h-4" />,
    },
    { id: 'progress', label: 'Tiến độ HSK 1–9', icon: <BookOpen className="w-4 h-4" /> },
    {
      id: 'history',
      label: `Lịch sử kiểm tra (${testResults.length})`,
      icon: <History className="w-4 h-4" />,
    },
  ];

  return (
    <div className="space-y-4">
      {/* Compact Top Header */}
      <ScrollCard className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#C8282E] text-white flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-serif-vn text-xl font-bold text-[#2B2118]">
              Tiến độ &amp; Thành tích <span className="text-xs font-sans font-normal text-[#6E5F51]">(Tổng hợp quá trình học HSK 1–9)</span>
            </h2>
            {profile && (
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-[#2B2118]">{profile.displayName}</p>
                <HonorTitleBadge
                  highestRealmIndex={resolvedHighestRealm}
                  showRealmLabel
                  dataTestId="progress-honor-title"
                />
              </div>
            )}
            <p className="text-sm text-[#6E5F51] mt-1">
              Mốc hiện tại:{' '}
              <span className="font-semibold text-[#C8282E]">{currentStageLabel}</span> ·{' '}
              <span className="font-mono-num font-semibold text-[#2B2118]">{cultivation.tuVi} điểm</span>
            </p>
          </div>
        </div>

        <div className="relative overflow-hidden w-full sm:w-80 rounded-xl space-y-1.5 p-3 bg-[#FFF9F0] border border-[#EADFCC]">
          <div className="relative z-10 flex items-center justify-between gap-2 text-xs text-[#6E5F51]">
            <span className="truncate">
              {cultivation.isMaxStage
                ? 'Đã hoàn thành mốc cao nhất HSK 9'
                : cultivation.isBreakthroughBlockedByExam
                  ? `Đủ điểm · Cần thi >25/50 để lên HSK ${cultivation.currentStage.majorIndex + 1}`
                  : cultivation.currentStage.tierIndex === 9
                    ? `Tới HSK ${cultivation.currentStage.majorIndex} · Mốc 9/9`
                    : `Tới ${nextStageLabel}`}
            </span>
            <span className="font-mono-num font-bold text-[#1E5B3A] shrink-0">
              {cultivation.progressPercent}%
            </span>
          </div>
          <QiProgressBar
            percent={cultivation.progressPercent}
            heightClass="h-2.5"
            nearBreakthrough={cultivation.isNearBreakthrough}
          />
        </div>
      </ScrollCard>

      {/* Compact Always-Visible KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <ScrollCard className="p-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#FCE8EC] border border-[#E5B8B8] text-[#C8282E] flex items-center justify-center shrink-0">
              <Flame className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-[#6E5F51]">Chuỗi ngày học liên tục</p>
              <p className="font-mono-num text-xl font-bold text-[#2B2118]">
                {streakCount} ngày
              </p>
            </div>
          </div>
        </ScrollCard>

        <ScrollCard className="p-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#E3F2DC] border border-[#C3DFBA] text-[#1E5B3A] flex items-center justify-center shrink-0">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-[#6E5F51]">Số từ đã thuộc</p>
              <p className="font-mono-num text-xl font-bold text-[#2B2118]">
                {masteredCount} / {words.length}
              </p>
            </div>
          </div>
        </ScrollCard>

        <ScrollCard className="p-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#FFF3E0] border border-[#E6C596] text-[#8E5B24] flex items-center justify-center shrink-0">
              <Target className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-[#6E5F51]">Từ đang ôn tập (SRS)</p>
              <p className="font-mono-num text-xl font-bold text-[#2B2118]">
                {studiedCount} từ
              </p>
            </div>
          </div>
        </ScrollCard>
      </div>

      {/* Tabs */}
      <div
        className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1"
        role="tablist"
        aria-label="Các mục tiến độ học tập"
      >
        {vaultTabs.map((tab) => {
          const active = activeVaultTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveVaultTab(tab.id)}
              className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#C8282E] text-white border-[#C8282E]'
                  : 'bg-white text-[#2A241C] border-[#EADFCC] hover:border-[#F6C453] hover:bg-[#FAF5EA]'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab 1: Tổng quan */}
      {activeVaultTab === 'overview' && (
        <div className="space-y-4">
          {!cultivation.isMaxStage ? (
            <ScrollCard className="p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-serif-vn text-base font-bold text-[#2B2118]">
                  Điều kiện lên cấp{' '}
                  {cultivation.currentStage.majorIndex < 9
                    ? getNeutralHskLevelLabel(cultivation.currentStage.majorIndex + 1)
                    : 'cao nhất'}
                </h3>
                <span className="font-mono-num text-xs font-semibold text-[#6E5F51]">
                  Mốc {cultivation.currentStage.tierIndex}/9 · HSK {cultivation.currentStage.majorIndex}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div
                  className={`p-3 rounded-xl border ${
                    cultivation.isAtRealmPeak
                      ? 'bg-[#E3F2DC] border-[#C3DFBA] text-[#144730]'
                      : 'bg-[#FFF9F0] border-[#EADFCC] text-[#3d3024]'
                  }`}
                >
                  <p className="font-semibold">
                    1. Đạt đủ điểm mốc 9/9 (HSK {cultivation.currentStage.majorIndex})
                  </p>
                  <p className="font-mono-num mt-1">
                    {Math.min(cultivation.tuVi, cultivation.realmPeakTuVi)} / {cultivation.realmPeakTuVi} điểm{' '}
                    {cultivation.isAtRealmPeak ? '· Đã đạt ✓' : '· Đang tích lũy'}
                  </p>
                </div>
                <div
                  className={`p-3 rounded-xl border ${
                    cultivation.hasPassedCurrentRealmExam
                      ? 'bg-[#E3F2DC] border-[#C3DFBA] text-[#144730]'
                      : 'bg-[#FFF9F0] border-[#EADFCC] text-[#3d3024]'
                  }`}
                >
                  <p className="font-semibold">
                    2. Hoàn thành {currentRealmPublishedCount > 0 ? `${currentRealmPublishedCount} bài` : 'các bài học'} &amp; Kiểm tra tổng hợp ({LEVEL_EXAM_TOTAL_QUESTIONS} câu Nghe · Đọc · Viết)
                  </p>
                  <p className="font-mono-num mt-1">
                    Yêu cầu &ge; {LEVEL_EXAM_MIN_CORRECT}/{LEVEL_EXAM_TOTAL_QUESTIONS} câu đúng (trên 25 câu) ·{' '}
                    {cultivation.hasPassedCurrentRealmExam
                      ? `Đã đạt (${currentRealmExamBest?.correctCount ?? 26}/50) ✓`
                      : currentRealmPublishedCount === 0
                        ? `Đang cập nhật bài học HSK ${cultivation.currentStage.majorIndex}`
                        : currentRealmExamBest
                          ? `Đã qua ${currentRealmCompletedCount}/${currentRealmPublishedCount} bài · Cao nhất: ${currentRealmExamBest.correctCount}/50`
                          : `Đã qua ${currentRealmCompletedCount}/${currentRealmPublishedCount} bài HSK ${cultivation.currentStage.majorIndex}`}
                  </p>
                </div>
              </div>
            </ScrollCard>
          ) : (
            <ScrollCard className="p-5 text-center space-y-1.5">
              <p className="font-serif-vn text-base font-bold text-[#2B2118]">
                Hoàn thành cấp độ cao nhất HSK 9 · 9/9
              </p>
              <p className="text-xs text-[#6E5F51]">
                Bạn đã hoàn thành lộ trình HSK 1–9. Hãy tiếp tục ôn tập SRS hằng ngày để giữ vững vốn từ.
              </p>
            </ScrollCard>
          )}

          {/* Quick Links */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => setActiveVaultTab('treasures')}
              className="text-left p-4 rounded-2xl bg-[#FFF9F0] border border-[#EADFCC] hover:bg-[#FFF3E0] transition-colors space-y-1 cursor-pointer"
            >
              <p className="text-xs font-semibold text-[#6E5F51]">Huy hiệu học tập</p>
              <p className="font-serif-vn text-base font-bold text-[#2B2118]">
                {unlockedTreasureCount}/{treasures.length} đã mở →
              </p>
            </button>
            <button
              type="button"
              onClick={() => setActiveVaultTab('progress')}
              className="text-left p-4 rounded-2xl bg-[#FFF9F0] border border-[#EADFCC] hover:bg-[#FFF3E0] transition-colors space-y-1 cursor-pointer"
            >
              <p className="text-xs font-semibold text-[#6E5F51]">Cấp HSK hiện tại</p>
              <p className="font-serif-vn text-base font-bold text-[#2B2118]">
                HSK {cultivation.currentStage.majorIndex} ·{' '}
                {getLevelCompletionPercent(
                  cultivation.currentStage.majorIndex,
                  publishedLessons,
                  lessonProgressMap,
                )}
                % →
              </p>
            </button>
            <button
              type="button"
              onClick={() => setActiveVaultTab('history')}
              className="text-left p-4 rounded-2xl bg-[#FFF9F0] border border-[#EADFCC] hover:bg-[#FFF3E0] transition-colors space-y-1 cursor-pointer"
            >
              <p className="text-xs font-semibold text-[#6E5F51]">Lịch sử kiểm tra</p>
              <p className="font-serif-vn text-base font-bold text-[#2B2118]">
                {testResults.length} lần thi đã lưu →
              </p>
            </button>
          </div>
        </div>
      )}

      {/* Tab 2: Bảng xếp hạng */}
      {activeVaultTab === 'leaderboard' && (
        <DaiNangLeaderboard
          currentUserProfile={profile}
          currentUserHighestRealm={resolvedHighestRealm}
          currentUserTuVi={tuVi}
          currentUserStreak={streakCount}
          isAdminUser={isAdminUser}
          canSyncCloud={canSyncCloud}
        />
      )}

      {/* Tab 3: Huy hiệu học tập */}
      {activeVaultTab === 'treasures' && (
        <ScrollCard className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#FFF3E0] border border-[#E6C596] text-[#8E5B24] flex items-center justify-center shrink-0">
                <Award className="w-4 h-4" />
              </div>
              <h3 className="font-serif-vn text-base font-bold text-[#2B2118]">
                Huy hiệu học tập ({unlockedTreasureCount}/{treasures.length})
              </h3>
            </div>

            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `Tất cả (${treasures.length})` },
                  { id: 'unlocked', label: `Đã đạt (${unlockedTreasureCount})` },
                  { id: 'locked', label: `Chưa mở (${treasures.length - unlockedTreasureCount})` },
                ] as const
              ).map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setTreasureFilter(chip.id)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    treasureFilter === chip.id
                      ? 'bg-[#C8282E] text-white border-[#C8282E]'
                      : 'bg-[#FFF9F0] text-[#6E5F51] border-[#EADFCC] hover:bg-[#F2E9D6]'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          {filteredTreasures.length === 0 ? (
            <p className="text-sm text-[#6E5F51] py-4 text-center">
              Không có huy hiệu nào trong mục lọc này.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredTreasures.map((item) => (
                <div
                  key={item.id}
                  className={`p-3.5 rounded-xl border flex items-start gap-3 transition-colors ${
                    item.unlocked
                      ? 'bg-[#FFF9F0] border-[#E6C596] text-[#2B2118]'
                      : 'bg-[#FFF9F0]/50 border-[#EADFCC] text-[#6b5640] opacity-80'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-lg flex items-center justify-center font-mono-num text-xs font-bold shrink-0 border ${
                      item.unlocked
                        ? 'bg-[#C8282E] text-white border-[#C8282E]'
                        : 'bg-[#EADFCC] text-[#6E5F51] border-[#DED5C2]'
                    }`}
                  >
                    {item.code}
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <p className="font-serif-vn text-sm font-bold truncate">{item.name}</p>
                      {item.unlocked ? (
                        <Sparkles className="w-3.5 h-3.5 text-[#1E5B3A] shrink-0" />
                      ) : (
                        <Shield className="w-3.5 h-3.5 text-[#8a7558] shrink-0" />
                      )}
                    </div>
                    <p className="text-xs text-[#6E5F51]">{item.condition}</p>
                    <p className="text-[11px] font-semibold">
                      {item.unlocked ? (
                        <span className="text-[#1E5B3A]">Đã đạt</span>
                      ) : (
                        <span className="text-[#786246]">Chưa đạt</span>
                      )}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </ScrollCard>
      )}

      {/* Tab 4: Tiến độ HSK 1–9 */}
      {activeVaultTab === 'progress' && (
        <ScrollCard className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#E3F2DC] text-[#1E5B3A] flex items-center justify-center shrink-0">
                <BookOpen className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-serif-vn text-base font-bold text-[#2B2118]">
                  Tiến độ HSK 1–9
                </h3>
                <p className="text-xs text-[#6E5F51]">
                  Bấm vào từng cấp độ HSK để xem chi tiết từng bài học.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((level) => {
              const levelLessons = publishedLessons
                .filter((l) => l.hskLevel === level)
                .sort((a, b) => a.order - b.order);
              const pct = getLevelCompletionPercent(level, publishedLessons, lessonProgressMap);
              const isOpen = expandedLevel === level;

              return (
                <div
                  key={level}
                  className="rounded-xl border border-[#EADFCC] bg-[#FFF9F0]/70 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedLevel((cur) => (cur === level ? null : level))}
                    aria-expanded={isOpen}
                    className="w-full p-3.5 text-left hover:bg-[#FFF3E0] transition-colors space-y-2 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#2B2118]">
                        {getNeutralHskLevelLabel(level)}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono-num text-[#6E5F51]">
                          {levelLessons.length === 0
                            ? 'Đang cập nhật'
                            : `${pct}% (${levelLessons.length} bài)`}
                        </span>
                        {isOpen ? (
                          <ChevronUp className="w-4 h-4 text-[#6E5F51]" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-[#6E5F51]" />
                        )}
                      </div>
                    </div>
                    <QiProgressBar percent={pct} heightClass="h-2" variant="crimson" />
                  </button>

                  {isOpen && (
                    <div className="px-3.5 pb-3.5 pt-2 border-t border-[#EADFCC] bg-white">
                      {levelLessons.length === 0 ? (
                        <p className="text-xs text-[#6E5F51] py-2">
                          Chưa có bài học nào được xuất bản trong cấp HSK {level}.
                        </p>
                      ) : (
                        <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                          {levelLessons.map((lesson) => {
                            const lessonPct = getLessonCompletionPercent(
                              lessonProgressMap[lesson.id],
                            );
                            const lp = lessonProgressMap[lesson.id];
                            return (
                              <div key={lesson.id} className="space-y-1">
                                <div className="flex items-center justify-between text-xs gap-2">
                                  <span className="font-medium text-[#2B2118] truncate">
                                    Bài {lesson.order} · {lesson.title}
                                  </span>
                                  <span className="font-mono-num font-semibold text-[#1E5B3A] shrink-0">
                                    {lessonPct}% {lp?.bestScore ? `· Cao nhất ${lp.bestScore}%` : ''}
                                  </span>
                                </div>
                                <QiProgressBar percent={lessonPct} heightClass="h-1.5" />
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </ScrollCard>
      )}

      {/* Tab 5: Lịch sử kiểm tra */}
      {activeVaultTab === 'history' && (
        <ScrollCard className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-[#FCE8EC] text-[#C8282E] flex items-center justify-center shrink-0">
                <History className="w-4 h-4" />
              </div>
              <h3 className="font-serif-vn text-base font-bold text-[#2B2118]">
                Lịch sử kiểm tra ({filteredTestResults.length})
              </h3>
            </div>

            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'Tất cả' },
                  { id: 'level', label: 'Thi tổng hợp HSK' },
                  { id: 'mini', label: 'Mini Test' },
                ] as const
              ).map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setHistoryFilter(chip.id)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    historyFilter === chip.id
                      ? 'bg-[#C8282E] text-white border-[#C8282E]'
                      : 'bg-[#FFF9F0] text-[#6E5F51] border-[#EADFCC] hover:bg-[#F2E9D6]'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          {filteredTestResults.length === 0 ? (
            <p className="text-sm text-[#6E5F51] py-4">
              {testResults.length === 0
                ? 'Bạn chưa hoàn thành bài Mini Test hoặc kiểm tra tổng hợp HSK nào.'
                : 'Không có bản ghi nào trong mục lọc này.'}
            </p>
          ) : (
            <div className="divide-y divide-[#EADFCC] max-h-[420px] overflow-y-auto pr-1">
              {filteredTestResults.map((tr) => {
                const isOpen = expandedTestId === tr.id;
                return (
                  <div key={tr.id} className="py-3 first:pt-0 last:pb-0 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-[#2B2118]">
                          {tr.testType === 'level'
                            ? `Kiểm tra tổng hợp · ${getNeutralHskLevelLabel(tr.hskLevel)}`
                            : `Mini Test · HSK ${tr.hskLevel}`}
                        </p>
                        <p className="text-xs text-[#6E5F51] font-mono-num">
                          Điểm: {tr.score}% ({tr.correctCount}/{tr.totalQuestions}) · {tr.durationSeconds}s
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => setExpandedTestId(isOpen ? null : tr.id)}
                        className="min-h-[40px] px-3 rounded-xl border border-[#EADFCC] bg-[#FFF9F0] text-xs font-semibold text-[#2B2118] flex items-center gap-1 hover:bg-[#F2E9D6] cursor-pointer"
                      >
                        <span>{tr.wrongItems.length} lỗi</span>
                        {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                    </div>

                    {isOpen && (
                      <div className="p-3 rounded-xl bg-[#FFF9F0] border border-[#EADFCC] space-y-2 text-xs">
                        {tr.wrongItems.length === 0 ? (
                          <p className="text-[#1E5B3A] font-medium">Không có câu sai.</p>
                        ) : (
                          tr.wrongItems.map((wi, idx) => (
                            <div
                              key={idx}
                              className="pb-2 border-b border-[#EADFCC] last:border-b-0 last:pb-0"
                            >
                              <p className="font-semibold text-[#2B2118]">{wi.prompt}</p>
                              <p className="text-[#C8282E]">Đã chọn: {wi.userAnswer}</p>
                              <p className="text-[#1E5B3A]">Đáp án đúng: {wi.correctAnswer}</p>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </ScrollCard>
      )}
    </div>
  );
};
