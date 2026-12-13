import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Gamepad2,
  Grid2x2,
  Keyboard,
  Network,
  PenTool,
  Puzzle,
  Sparkles,
  Swords,
  Zap,
} from 'lucide-react';
import { isPinyinEnabledForLevel } from '../config/hskSettings';
import type { HskLevelConfig, VocabWord } from '../types/hsk';
import {
  GAME_TRIO_BONUS_POINTS,
  GAME_TRIO_TARGET,
  getEloRankLabel,
  type GameHubStats,
  type GameId,
} from '../utils/gamesEngine';
import { MiniGamesArena, type MiniGameFinishPayload } from './MiniGamesArena';
import { QiProgressBar, ScrollCard } from './XianxiaDecor';

export type GameCategoryFilter =
  | 'all'
  | 'reflex'
  | 'vocab'
  | 'writing_map'
  | 'duel';

export interface GameCatalogItem {
  id: GameId;
  category: Exclude<GameCategoryFilter, 'all'>;
  categoryLabel: string;
  title: string;
  description: string;
  tag: string;
  icon: React.ReactNode;
}

export const GAME_CATALOG: GameCatalogItem[] = [
  {
    id: 'pinyin_rain',
    category: 'reflex',
    categoryLabel: 'Phản xạ · Gõ Pinyin',
    title: 'Gõ Pinyin Bắn Chữ',
    description: 'Gõ nhanh Pinyin không dấu của chữ Hán đang rơi theo từng cấp HSK.',
    tag: 'Phản xạ nhanh',
    icon: <Keyboard className="w-5 h-5" />,
  },
  {
    id: 'hanzi_stroke',
    category: 'writing_map',
    categoryLabel: 'Viết tay · Bút thuận',
    title: 'Thần Bút Viết Chữ',
    description: 'Luyện viết tay đúng thứ tự nét bút thuận 3 từ vựng HSK liên tiếp.',
    tag: 'Viết chữ Hán',
    icon: <PenTool className="w-5 h-5" />,
  },
  {
    id: 'sentence_bridge',
    category: 'vocab',
    categoryLabel: 'Ngữ pháp · Ghép câu',
    title: 'Xây Cầu Ghép Câu',
    description: 'Chạm khối từ Hán sắp xếp đúng cấu trúc ngữ pháp để nối nhịp cầu.',
    tag: 'Ghép câu',
    icon: <Puzzle className="w-5 h-5" />,
  },
  {
    id: 'pair_match',
    category: 'reflex',
    categoryLabel: 'Ghi nhớ · Đua 90s',
    title: 'Nối Cặp Siêu Tốc',
    description: 'Lật và ghép đúng cặp chữ Hán – nghĩa tiếng Việt trong 90 giây.',
    tag: '90 giây',
    icon: <Grid2x2 className="w-5 h-5" />,
  },
  {
    id: 'wordle_hanngu',
    category: 'vocab',
    categoryLabel: 'Suy luận · Đoán từ',
    title: 'Đoán Từ Hán 6 Lượt',
    description: 'Đoán Pinyin chuẩn của từ vựng HSK trong 6 lượt theo gợi ý màu.',
    tag: '6 lượt đoán',
    icon: <Sparkles className="w-5 h-5" />,
  },
  {
    id: 'cloze_speed',
    category: 'vocab',
    categoryLabel: 'Ngữ cảnh · Lượng từ',
    title: 'Đục Lỗ Tốc Độ',
    description: 'Chọn nhanh lượng từ và liên từ chuẩn xác cho câu văn tiếng Trung.',
    tag: 'Lượng từ HSK',
    icon: <Zap className="w-5 h-5" />,
  },
  {
    id: 'duel_1v1',
    category: 'duel',
    categoryLabel: 'Đấu trường · 1v1 Elo',
    title: 'Đấu Trường 1v1',
    description: 'So tài trả lời nhanh 15 giây/câu cùng Bot HSK để tích lũy điểm Elo.',
    tag: 'Xếp hạng Elo',
    icon: <Swords className="w-5 h-5" />,
  },
  {
    id: 'compound_mindmap',
    category: 'writing_map',
    categoryLabel: 'Mở rộng · Từ ghép',
    title: 'Sơ Đồ Từ Ghép HSK',
    description: 'Khám phá mạng lưới từ ghép từ một chữ gốc và làm trắc nghiệm nhanh.',
    tag: 'Sơ đồ tư duy',
    icon: <Network className="w-5 h-5" />,
  },
];

interface GamesHubViewProps {
  words: VocabWord[];
  hskConfigs: Record<number, HskLevelConfig>;
  audioEnabled: boolean;
  stats: GameHubStats;
  initialGameId?: GameId | null;
  onFinishGame: (payload: MiniGameFinishPayload) => void;
}

export const GamesHubView: React.FC<GamesHubViewProps> = ({
  words,
  hskConfigs,
  audioEnabled,
  stats,
  initialGameId = null,
  onFinishGame,
}) => {
  const [activeGameId, setActiveGameId] = useState<GameId | null>(initialGameId);
  const [categoryFilter, setCategoryFilter] = useState<GameCategoryFilter>('all');
  const [levelFilter, setLevelFilter] = useState<number | 'all'>('all');

  React.useEffect(() => {
    if (initialGameId) {
      setActiveGameId(initialGameId);
    }
  }, [initialGameId]);

  const filteredGames = useMemo(() => {
    if (categoryFilter === 'all') return GAME_CATALOG;
    return GAME_CATALOG.filter((g) => g.category === categoryFilter);
  }, [categoryFilter]);

  const activeGameMeta = useMemo(
    () => GAME_CATALOG.find((g) => g.id === activeGameId) || null,
    [activeGameId],
  );

  const dailyDone = Math.min(GAME_TRIO_TARGET, stats.dailyRoundsPlayed);
  const effectiveShowPinyin =
    levelFilter === 'all' ? true : isPinyinEnabledForLevel(levelFilter, hskConfigs);

  if (activeGameId && activeGameMeta) {
    return (
      <div className="space-y-4">
        <MiniGamesArena
          gameId={activeGameId}
          title={activeGameMeta.title}
          words={words}
          selectedLevel={levelFilter}
          audioEnabled={audioEnabled}
          showPinyin={effectiveShowPinyin}
          onFinishGame={onFinishGame}
          onExit={() => setActiveGameId(null)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5" data-testid="games-hub-view">
      {/* Banner đầu trang Kho Trò Chơi */}
      <ScrollCard className="p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#1E5B3A]">
              <Gamepad2 className="w-4 h-4 shrink-0" />
              <span>Kho Trò Chơi Tương Tác · HSK 1–9</span>
            </div>
            <h1 className="font-serif-vn text-2xl sm:text-3xl font-bold text-[#2B2118]">
              Vừa Chơi Vừa Nhớ Từ Vựng HSK
            </h1>
            <p className="text-sm text-[#6E5F51] leading-relaxed">
              Luyện phản xạ Pinyin, viết nét chữ Hán, nối cặp, đoán từ và đấu trường 1v1 lấy trực tiếp từ dữ liệu bài học Hán Ngữ HSK 3.0.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                data-testid="games-quick-launch-pinyin"
                onClick={() => setActiveGameId('pinyin_rain')}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1E5B3A] text-white text-sm font-semibold hover:bg-[#17462C] inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Keyboard className="w-4 h-4" />
                <span>Chơi Gõ Pinyin ngay</span>
              </button>
              <button
                type="button"
                data-testid="games-quick-launch-duel"
                onClick={() => setActiveGameId('duel_1v1')}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#C8282E] text-white text-sm font-semibold hover:bg-[#A91E23] inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Swords className="w-4 h-4" />
                <span>Đấu 1v1 tăng Elo</span>
              </button>
            </div>
          </div>

          <div className="flex sm:flex-row lg:flex-col items-start sm:items-center lg:items-end gap-3 shrink-0 border-t lg:border-t-0 lg:border-l border-[#EADFCC] pt-3 lg:pt-0 lg:pl-5">
            <div className="space-y-0.5 lg:text-right">
              <p className="text-xs text-[#6E5F51]">Xếp hạng Đấu trường</p>
              <p className="text-xl font-bold text-[#2B2118] flex items-center gap-1.5 lg:justify-end">
                <Award className="w-5 h-5 text-[#F6C453]" />
                <span className="font-mono-num">{stats.elo}</span> Elo · {getEloRankLabel(stats.elo)}
              </p>
              <p className="text-xs text-[#6E5F51]">
                Tổng số ván đã chơi: <span className="font-mono-num font-semibold text-[#2B2118]">{stats.totalRoundsPlayed}</span>
              </p>
            </div>
          </div>
        </div>
      </ScrollCard>

      {/* Bộ 3 Ván Game Hôm Nay */}
      <ScrollCard className="p-4 sm:p-5 space-y-3" data-testid="games-daily-trio">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="font-serif-vn text-base sm:text-lg font-bold text-[#2B2118]">
              Bộ 3 Game Hôm Nay ·{' '}
              <span className="font-mono-num text-[#1E5B3A]">+{GAME_TRIO_BONUS_POINTS}</span> điểm thưởng
            </h2>
            <p className="text-xs text-[#6E5F51]">
              Chơi hoàn thành 3 ván bất kỳ mỗi ngày để nhận thêm điểm thưởng tích lũy.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {[1, 2, 3].map((step) => {
              const filled = dailyDone >= step;
              return (
                <span
                  key={step}
                  className={`w-7 h-7 rounded-full border text-xs font-mono-num font-bold flex items-center justify-center ${
                    filled
                      ? 'bg-[#1E5B3A] border-[#1E5B3A] text-white'
                      : 'bg-[#FFF9F0] border-[#EADFCC] text-[#6E5F51]'
                  }`}
                >
                  {step}
                </span>
              );
            })}
            <span className="font-mono-num text-sm font-bold text-[#2B2118] ml-1">
              {dailyDone}/{GAME_TRIO_TARGET} ván
            </span>
            {stats.dailyTrioClaimed && (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#1E5B3A]">
                <CheckCircle2 className="w-4 h-4" />
                <span>Đã nhận thưởng</span>
              </span>
            )}
          </div>
        </div>
        <QiProgressBar percent={Math.round((dailyDone / GAME_TRIO_TARGET) * 100)} heightClass="h-2" />
      </ScrollCard>

      {/* Bộ lọc Danh mục & Cấp HSK */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap" role="tablist" aria-label="Lọc thể loại trò chơi">
          {(
            [
              { id: 'all', label: `Tất cả (${GAME_CATALOG.length})` },
              { id: 'reflex', label: 'Phản xạ & Gõ Pinyin' },
              { id: 'vocab', label: 'Ngữ pháp & Đoán từ' },
              { id: 'writing_map', label: 'Viết tay & Sơ đồ' },
              { id: 'duel', label: 'Đấu 1v1' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={categoryFilter === tab.id}
              onClick={() => setCategoryFilter(tab.id)}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                categoryFilter === tab.id
                  ? 'bg-[#C8282E] text-white border-[#C8282E]'
                  : 'bg-white text-[#2B2118] border-[#EADFCC] hover:bg-[#FFF4DF]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setLevelFilter('all')}
            className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold border whitespace-nowrap shrink-0 cursor-pointer ${
              levelFilter === 'all'
                ? 'bg-[#1E5B3A] text-white border-[#1E5B3A]'
                : 'bg-white text-[#2B2118] border-[#EADFCC] hover:bg-[#FFF4DF]'
            }`}
          >
            Tất cả HSK
          </button>
          {[1, 2, 3, 4, 5, 6].map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setLevelFilter(lvl)}
              className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold border whitespace-nowrap shrink-0 cursor-pointer ${
                levelFilter === lvl
                  ? 'bg-[#1E5B3A] text-white border-[#1E5B3A]'
                  : 'bg-white text-[#2B2118] border-[#EADFCC] hover:bg-[#FFF4DF]'
              }`}
            >
              HSK {lvl}
            </button>
          ))}
        </div>
      </div>

      {/* Danh sách thẻ trò chơi */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredGames.map((game) => {
          const bestScore = stats.bestScores[game.id] ?? 0;
          return (
            <div
              key={game.id}
              data-testid={`game-card-${game.id}`}
              className="rounded-3xl bg-white border border-[#EADFCC] p-5 flex flex-col justify-between gap-4 hover:border-[#F6C453] card-lift"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="w-10 h-10 rounded-xl bg-[#FFF4DF] border border-[#EADFCC] text-[#C8282E] flex items-center justify-center shrink-0">
                    {game.icon}
                  </div>
                  <span className="text-xs font-medium text-[#6E5F51]">
                    {game.categoryLabel}
                  </span>
                </div>

                <div className="space-y-1">
                  <h3 className="font-serif-vn text-lg font-bold text-[#2B2118]">
                    {game.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#6E5F51] leading-relaxed">
                    {game.description}
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-[#EADFCC] flex items-center justify-between gap-2">
                <span className="text-xs text-[#6E5F51]">
                  {bestScore > 0 ? (
                    <>
                      Kỷ lục: <span className="font-mono-num font-bold text-[#1E5B3A]">{bestScore}</span>
                    </>
                  ) : (
                    game.tag
                  )}
                </span>
                <button
                  type="button"
                  data-testid={`play-game-${game.id}`}
                  onClick={() => setActiveGameId(game.id)}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1E5B3A] text-white text-xs font-semibold hover:bg-[#17462C] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Chơi ngay</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
