import React, { useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Crown,
  Download,
  Flame,
  Languages,
  Play,
  Search,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import {
  COMMON_RADICALS,
  PINYIN_FINALS,
  PINYIN_INITIALS,
  PLACEMENT_QUESTIONS,
  type HomeBlogPost,
  type HotExamCardData,
  type LeaderboardSortMode,
} from '../data/homeContent';
import type {
  DisplayLeaderboardRow,
  LeaderboardEntry as RealLeaderboardEntry,
} from '../types/hsk';
import {
  buildRealLeaderboardRows,
  convertVietnameseNameToChinese,
  filterRadicals,
  gradePlacementQuiz,
} from '../utils/homeLogic';
import { speakChinese } from '../utils/speech';

export type ChineseToolTab = 'pinyin' | 'radicals' | 'name';

/* ────────────────────────────────────────────────────────────────────────── *
 * 1. Modal Kiểm tra trình độ nhanh (5 câu HSK 1–5)
 * ────────────────────────────────────────────────────────────────────────── */
export const PlacementTestModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onSelectRecommendedLevel: (level: number) => void;
}> = ({ open, onClose, onSelectRecommendedLevel }) => {
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);

  const result = useMemo(
    () => gradePlacementQuiz(answers, PLACEMENT_QUESTIONS),
    [answers],
  );

  if (!open) return null;

  const answeredCount = Object.keys(answers).length;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#2B2118]/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Kiểm tra trình độ HSK"
      data-testid="placement-test-modal"
    >
      <div className="bg-[#FFFDF9] rounded-3xl border border-[#EADFCC] max-w-2xl w-full max-h-[88dvh] overflow-y-auto shadow-2xl overflow-hidden">
        <div aria-hidden="true" className="h-2.5 w-full candy-cane-strip" />
        <div className="p-5 sm:p-6 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#E3F2DC] text-[#1E5B3A] text-xs font-extrabold">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Test nhanh 2 phút</span>
              </span>
              <h2 className="font-serif-vn text-xl sm:text-2xl font-extrabold text-[#2B2118] mt-1.5">
                Kiểm tra trình độ HSK của bạn
              </h2>
            </div>
            <button
              type="button"
              aria-label="Đóng kiểm tra trình độ"
              onClick={onClose}
              className="w-9 h-9 rounded-full border border-[#EADFCC] bg-white hover:bg-[#FFF9F0] flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4 text-[#2B2118]" />
            </button>
          </div>

          {!submitted ? (
            <div className="space-y-4">
              {PLACEMENT_QUESTIONS.map((q, idx) => (
                <div
                  key={q.id}
                  className="p-4 rounded-2xl bg-white border border-[#EADFCC] space-y-2.5"
                >
                  <p className="text-sm font-bold text-[#2B2118]">
                    Câu {idx + 1} (HSK {q.level}): {q.prompt}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {q.options.map((opt, optIdx) => {
                      const picked = answers[q.id] === optIdx;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() =>
                            setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                          }
                          className={`min-h-[40px] px-3 py-2 rounded-xl border text-left text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                            picked
                              ? 'bg-[#1E5B3A] border-[#1E5B3A] text-white'
                              : 'bg-[#FFF9F0] border-[#EADFCC] text-[#2B2118] hover:bg-[#FFF3E0]'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="text-xs font-semibold text-[#6E5F51]">
                  Đã trả lời {answeredCount}/{PLACEMENT_QUESTIONS.length} câu
                </span>
                <button
                  type="button"
                  disabled={answeredCount < PLACEMENT_QUESTIONS.length}
                  onClick={() => setSubmitted(true)}
                  className="min-h-[44px] px-6 rounded-full bg-[#C8282E] hover:bg-[#A91E23] disabled:bg-[#EADFCC] disabled:text-[#6E5F51] text-white text-sm font-bold cursor-pointer disabled:cursor-not-allowed"
                >
                  Xem kết quả &amp; lộ trình
                </button>
              </div>
            </div>
          ) : (
            <div className="p-5 rounded-3xl bg-[#FFF9F0] border border-[#EADFCC] text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-[#E3F2DC] text-[#1E5B3A] flex items-center justify-center mx-auto">
                <Award className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-bold uppercase tracking-wider text-[#1E5B3A]">
                  Đúng {result.correctCount}/{result.totalQuestions} câu
                </p>
                <h3 className="font-serif-vn text-2xl font-extrabold text-[#2B2118]">
                  Gợi ý bắt đầu từ HSK {result.recommendedLevel}
                </h3>
                <p className="text-sm text-[#6E5F51] max-w-md mx-auto">
                  {result.summary}
                </p>
              </div>

              <div className="flex flex-wrap justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    onSelectRecommendedLevel(result.recommendedLevel);
                    onClose();
                  }}
                  className="min-h-[44px] px-5 rounded-full bg-[#1E5B3A] hover:bg-[#17462C] text-white text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Mở lộ trình HSK {result.recommendedLevel}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAnswers({});
                    setSubmitted(false);
                  }}
                  className="min-h-[44px] px-5 rounded-full border border-[#EADFCC] bg-white hover:bg-[#FFF3E0] text-sm font-bold text-[#2B2118] cursor-pointer"
                >
                  Làm lại bài test
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* ────────────────────────────────────────────────────────────────────────── *
 * 2. Modal Công cụ học tiếng Trung (Bảng Pinyin / 214 Bộ thủ / Đổi tên)
 * ────────────────────────────────────────────────────────────────────────── */
export const ChineseToolsModal: React.FC<{
  activeTab: ChineseToolTab | null;
  onChangeTab: (tab: ChineseToolTab) => void;
  onClose: () => void;
}> = ({ activeTab, onChangeTab, onClose }) => {
  const [radicalQuery, setRadicalQuery] = useState('');
  const [vietName, setVietName] = useState('Nguyễn An');

  const filteredRadicals = useMemo(
    () => filterRadicals(COMMON_RADICALS, radicalQuery),
    [radicalQuery],
  );
  const convertedName = useMemo(
    () => convertVietnameseNameToChinese(vietName),
    [vietName],
  );

  if (!activeTab) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#2B2118]/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Công cụ học tiếng Trung"
      data-testid="chinese-tools-modal"
    >
      <div className="bg-[#FFFDF9] rounded-3xl border border-[#EADFCC] max-w-3xl w-full max-h-[88dvh] overflow-y-auto shadow-2xl overflow-hidden">
        <div aria-hidden="true" className="h-2.5 w-full candy-cane-strip" />
        <div className="p-5 sm:p-6 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-[#E3F2DC] text-[#1E5B3A] flex items-center justify-center shrink-0">
                <Languages className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-serif-vn text-xl font-extrabold text-[#2B2118]">
                  Bộ Công cụ Học Tiếng Trung
                </h2>
                <p className="text-xs text-[#6E5F51]">
                  Bảng Pinyin chuẩn Bắc Kinh · Tra bộ thủ · Đổi tên Việt–Trung
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Đóng công cụ"
              onClick={onClose}
              className="w-9 h-9 rounded-full border border-[#EADFCC] bg-white hover:bg-[#FFF9F0] flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4 text-[#2B2118]" />
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'pinyin', label: 'Bảng Pinyin' },
                { id: 'radicals', label: '214 Bộ thủ tiêu biểu' },
                { id: 'name', label: 'Đổi tên Việt–Trung' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onChangeTab(t.id)}
                className={`min-h-[38px] px-4 rounded-full text-xs sm:text-sm font-bold border transition-colors cursor-pointer ${
                  activeTab === t.id
                    ? 'bg-[#1E5B3A] border-[#1E5B3A] text-white'
                    : 'bg-white border-[#EADFCC] text-[#2B2118] hover:bg-[#FFF9F0]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {activeTab === 'pinyin' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <h3 className="text-sm font-extrabold text-[#2B2118]">
                  23 Thanh mẫu (Bấm vào ô để nghe âm mẫu)
                </h3>
                <div className="space-y-2">
                  {PINYIN_INITIALS.map((group, gi) => (
                    <div key={gi} className="flex flex-wrap gap-2">
                      {group.map((syllable) => (
                        <button
                          key={syllable}
                          type="button"
                          onClick={() => speakChinese(`${syllable}a`)}
                          className="min-w-[54px] min-h-[40px] px-3 rounded-xl bg-white border border-[#EADFCC] hover:border-[#1E5B3A] hover:bg-[#E3F2DC]/50 text-sm font-bold text-[#2B2118] inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <span>{syllable}</span>
                          <Volume2 className="w-3 h-3 text-[#1E5B3A]" />
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-sm font-extrabold text-[#2B2118]">
                  24 Vận mẫu cơ bản
                </h3>
                <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                  {PINYIN_FINALS.map((fin) => (
                    <button
                      key={fin}
                      type="button"
                      onClick={() => speakChinese(fin.replace('ü', 'yu'))}
                      className="min-h-[38px] px-2.5 rounded-xl bg-[#FFF9F0] border border-[#EADFCC] hover:border-[#C8282E] text-sm font-bold text-[#C8282E] cursor-pointer"
                    >
                      {fin}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'radicals' && (
            <div className="space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-[#C8282E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={radicalQuery}
                  onChange={(e) => setRadicalQuery(e.target.value)}
                  placeholder="Tìm bộ thủ theo chữ Hán, Hán Việt (vd: Nhân, Thủy) hoặc nghĩa..."
                  className="w-full min-h-[42px] pl-10 pr-4 rounded-full bg-white border border-[#EADFCC] text-xs sm:text-sm text-[#2B2118] focus:outline-none focus:border-[#1E5B3A]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {filteredRadicals.map((item) => (
                  <div
                    key={item.radical}
                    className="p-3.5 rounded-2xl bg-white border border-[#EADFCC] flex items-center gap-3"
                  >
                    <div className="w-12 h-12 rounded-2xl bg-[#FFF3E0] border border-[#EADFCC] font-hanzi text-2xl font-bold text-[#C8282E] flex items-center justify-center shrink-0">
                      {item.radical}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-extrabold text-[#2B2118]">
                          {item.sinoViet}
                        </span>
                        <span className="text-xs font-bold text-[#1E5B3A]">
                          {item.pinyin} · {item.strokes} nét
                        </span>
                      </div>
                      <p className="text-xs text-[#6E5F51]">{item.meaning}</p>
                      <p className="text-xs font-hanzi text-[#2B2118] mt-0.5">
                        VD: {item.examples}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'name' && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="viet-name-input" className="text-xs font-bold text-[#2B2118]">
                  Nhập họ tên tiếng Việt của bạn
                </label>
                <input
                  id="viet-name-input"
                  type="text"
                  value={vietName}
                  onChange={(e) => setVietName(e.target.value)}
                  placeholder="Ví dụ: Nguyễn An"
                  className="w-full min-h-[44px] px-4 rounded-2xl bg-white border border-[#EADFCC] text-sm font-semibold text-[#2B2118] focus:outline-none focus:border-[#1E5B3A]"
                />
              </div>

              <div className="p-5 rounded-3xl bg-[#FFF9F0] border border-[#EADFCC] text-center space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-[#1E5B3A]">
                  Tên tiếng Trung gợi ý
                </p>
                <p className="font-hanzi text-4xl font-bold text-[#C8282E]">
                  {convertedName.hanzi}
                </p>
                <p className="text-base font-bold text-[#2B2118]">
                  {convertedName.pinyin}
                </p>
                <button
                  type="button"
                  onClick={() => speakChinese(convertedName.hanzi)}
                  className="min-h-[38px] px-4 rounded-full bg-[#1E5B3A] hover:bg-[#17462C] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>Nghe cách đọc tên</span>
                </button>
              </div>

              <ul className="space-y-1.5 text-xs text-[#6E5F51] bg-white p-4 rounded-2xl border border-[#EADFCC]">
                {convertedName.notes.map((n) => (
                  <li key={n}>• {n}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* ────────────────────────────────────────────────────────────────────────── *
 * 3. Modal Top 50 Bảng Vinh Danh
 * ────────────────────────────────────────────────────────────────────────── */
export const Top50LeaderboardModal: React.FC<{
  open: boolean;
  sortMode: LeaderboardSortMode;
  leaderboardEntries: RealLeaderboardEntry[];
  currentUser?: { uid?: string; name: string; points: number; streakDays: number };
  onChangeSortMode: (mode: LeaderboardSortMode) => void;
  onClose: () => void;
}> = ({ open, sortMode, leaderboardEntries, currentUser, onChangeSortMode, onClose }) => {
  const rows: DisplayLeaderboardRow[] = useMemo(
    () => buildRealLeaderboardRows(leaderboardEntries, currentUser, sortMode),
    [leaderboardEntries, currentUser, sortMode],
  );

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#2B2118]/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Bảng Vinh danh Top 50"
      data-testid="top50-leaderboard-modal"
    >
      <div className="bg-[#FFFDF9] rounded-3xl border border-[#EADFCC] max-w-xl w-full max-h-[88dvh] overflow-hidden flex flex-col shadow-2xl">
        <div aria-hidden="true" className="h-2.5 w-full candy-cane-strip shrink-0" />
        <div className="p-5 border-b border-[#EADFCC] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <Crown className="w-5 h-5 text-[#F6C453]" />
            <h2 className="font-serif-vn text-xl font-extrabold text-[#2B2118]">
              Bảng Xếp Hạng Top 50
            </h2>
          </div>
          <button
            type="button"
            aria-label="Đóng bảng xếp hạng"
            onClick={onClose}
            className="w-9 h-9 rounded-full border border-[#EADFCC] bg-white hover:bg-[#FFF9F0] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4 text-[#2B2118]" />
          </button>
        </div>

        <div className="px-5 py-3 bg-[#FFF9F0] border-b border-[#EADFCC] flex gap-2 shrink-0">
          {(
            [
              { id: 'points', label: 'Điểm cao' },
              { id: 'streak', label: 'Chuỗi ngày' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onChangeSortMode(t.id)}
              className={`min-h-[34px] px-4 rounded-full text-xs font-bold cursor-pointer ${
                sortMode === t.id
                  ? 'bg-[#C8282E] text-white'
                  : 'bg-white border border-[#EADFCC] text-[#2B2118]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="p-4 overflow-y-auto divide-y divide-[#EADFCC]/70 space-y-1">
          {rows.length === 0 ? (
            <div className="py-10 px-4 text-center space-y-2" data-testid="top50-empty-state">
              <p className="text-sm font-bold text-[#2B2118]">
                Chưa có học viên nào trên bảng xếp hạng.
              </p>
              <p className="text-xs text-[#6E5F51]">
                Hãy học bài đầu tiên hoặc đăng nhập để ghi danh vị trí của bạn!
              </p>
            </div>
          ) : (
            rows.map((row) => (
              <div
                key={row.uid}
                className={`py-2.5 px-2 flex items-center justify-between gap-3 rounded-xl ${
                  row.isCurrentUser ? 'bg-[#FFF3E0]/80' : 'hover:bg-[#FFF9F0]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-full font-mono-num text-xs font-extrabold flex items-center justify-center shrink-0 ${
                      row.rank === 1
                        ? 'bg-[#F6C453] text-[#2B2118]'
                        : row.rank === 2
                          ? 'bg-[#DBEAFE] text-[#1E3A8A]'
                          : row.rank === 3
                            ? 'bg-[#E3F2DC] text-[#1E5B3A]'
                            : 'bg-[#FFF3E0] text-[#6E5F51]'
                    }`}
                  >
                    {row.rank}
                  </span>
                  <div
                    className="w-8 h-8 rounded-full text-xs font-extrabold text-[#2B2118] flex items-center justify-center shrink-0 border border-[#EADFCC]"
                    style={{ backgroundColor: row.avatarBg }}
                  >
                    {row.initials}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-bold text-[#2B2118] truncate">
                        {row.name}
                      </span>
                      {row.isCurrentUser && (
                        <span className="px-1.5 py-0.5 rounded-full bg-[#E3F2DC] text-[#1E5B3A] text-[10px] font-extrabold">
                          Bạn
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-[#6E5F51] inline-flex items-center gap-1">
                      <Flame className="w-3 h-3 text-[#C8282E]" />
                      <span>{row.streakDays} ngày</span>
                    </span>
                  </div>
                </div>
                <span className="font-mono-num text-xs font-extrabold text-[#C8282E] bg-[#FCE8EC] px-2.5 py-1 rounded-full shrink-0">
                  {row.points} điểm
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

/* ────────────────────────────────────────────────────────────────────────── *
 * 4. Modal Đọc Bài Blog & Chi tiết Đề PDF
 * ────────────────────────────────────────────────────────────────────────── */
export const BlogArticleModal: React.FC<{
  post: HomeBlogPost | null;
  onClose: () => void;
  onPracticeNow: () => void;
}> = ({ post, onClose, onPracticeNow }) => {
  if (!post) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#2B2118]/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={post.title}
    >
      <div className="bg-[#FFFDF9] rounded-3xl border border-[#EADFCC] max-w-xl w-full max-h-[85dvh] overflow-y-auto shadow-2xl overflow-hidden">
        <div aria-hidden="true" className="h-2.5 w-full candy-cane-strip" />
        <div className="p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <span className="text-xs font-bold text-[#1E5B3A]">
                {post.category} · {post.readTime}
              </span>
              <h2 className="font-serif-vn text-xl font-extrabold text-[#2B2118]">
                {post.title}
              </h2>
            </div>
            <button
              type="button"
              aria-label="Đóng bài viết"
              onClick={onClose}
              className="w-9 h-9 rounded-full border border-[#EADFCC] bg-white hover:bg-[#FFF9F0] flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4 text-[#2B2118]" />
            </button>
          </div>

          <p className="p-3.5 rounded-2xl bg-[#FFF3E0] border border-[#EADFCC] text-xs sm:text-sm font-semibold text-[#2B2118]">
            {post.excerpt}
          </p>

          <div className="space-y-3">
            {post.sections.map((sec) => (
              <div key={sec.heading} className="space-y-1">
                <h3 className="text-sm font-extrabold text-[#C8282E]">{sec.heading}</h3>
                <p className="text-xs sm:text-sm text-[#6E5F51] leading-relaxed">{sec.content}</p>
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-[#EADFCC] flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onPracticeNow();
              }}
              className="min-h-[42px] px-5 rounded-full bg-[#1E5B3A] hover:bg-[#17462C] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Thực hành ngay</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const ExamPdfPreviewModal: React.FC<{
  exam: HotExamCardData | null;
  onClose: () => void;
  onStartComputerExam: (exam: HotExamCardData) => void;
}> = ({ exam, onClose, onStartComputerExam }) => {
  if (!exam) return null;

  const handleDownloadOutline = () => {
    const content = [
      `ĐỀ THI THỬ ${exam.code} - HSK ${exam.hskLevel} (Phiên bản ${exam.versionTag})`,
      `Phát hành: ${exam.publisher}`,
      `Thời gian làm bài: ${exam.durationMinutes} phút | Tổng số câu: ${exam.questionCount} câu`,
      '',
      'CẤU TRÚC ĐỀ THI:',
      ...exam.skills.map((s) => `- ${s.label}`),
      '',
      'Vào chế độ Thi máy trực tiếp trên Hán Ngữ HSK 3.0 để làm bài có chấm điểm tự động.',
    ].join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `De-thi-${exam.code}-HSK${exam.hskLevel}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#2B2118]/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Đề thi ${exam.code}`}
    >
      <div className="bg-[#FFFDF9] rounded-3xl border border-[#EADFCC] max-w-md w-full shadow-2xl overflow-hidden">
        <div aria-hidden="true" className="h-2.5 w-full candy-cane-red-white" />
        <div className="p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs font-extrabold text-[#C8282E]">
                HSK {exam.hskLevel} · {exam.publisher}
              </span>
              <h2 className="font-serif-vn text-xl font-extrabold text-[#2B2118]">
                {exam.title ? exam.title : `Bộ đề ${exam.code}`}
              </h2>
              {exam.title && (
                <p className="text-xs font-bold text-[#6E5F51] mt-0.5">
                  Mã đề: <span className="font-mono-num text-[#2B2118]">{exam.code}</span>
                </p>
              )}
            </div>
            <button
              type="button"
              aria-label="Đóng thông tin đề thi"
              onClick={onClose}
              className="w-9 h-9 rounded-full border border-[#EADFCC] bg-white hover:bg-[#FFF9F0] flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4 text-[#2B2118]" />
            </button>
          </div>

          <div className="p-4 rounded-2xl bg-[#FFF9F0] border border-[#EADFCC] space-y-2 text-xs text-[#2B2118]">
            <p className="font-bold">
              Tổng thời lượng: {exam.durationMinutes} phút · {exam.questionCount} câu hỏi
            </p>
            <ul className="space-y-1 text-[#6E5F51]">
              {exam.skills.map((s) => (
                <li key={s.label}>• {s.label}</li>
              ))}
            </ul>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleDownloadOutline}
              className="flex-1 min-h-[42px] px-4 rounded-full bg-[#FFF3E0] hover:bg-[#FFE8C2] border border-[#EADFCC] text-xs font-extrabold text-[#2B2118] inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Tải đề &amp; cấu trúc</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onStartComputerExam(exam);
              }}
              className="flex-1 min-h-[42px] px-4 rounded-full bg-[#C8282E] hover:bg-[#A91E23] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Vào thi máy</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
