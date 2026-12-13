import React, { useMemo, useState } from 'react';
import {
  Award,
  Bell,
  BookOpen,
  CheckCircle2,
  Crown,
  Globe,
  Languages,
  ShieldCheck,
  Sparkles,
  Store,
  Volume2,
  X,
} from 'lucide-react';
import { HSK_STUDY_GUIDES } from '../data/practiceContent';
import type { Lesson, VocabWord } from '../types/hsk';
import { searchCurriculum } from '../utils/searchCurriculum';
import { speakChinese } from '../utils/speech';

export type HeaderModalKind = 'translate' | 'utilities' | 'shop' | 'vip' | 'locale' | null;

interface BadgeRewardItem {
  id: string;
  name: string;
  cost: number;
  description: string;
}

const BADGE_REWARDS: BadgeRewardItem[] = [
  {
    id: 'badge_diligent',
    name: 'Học viên Chuyên cần',
    cost: 10,
    description: 'Mở khóa danh hiệu khởi đầu trên bảng thành tích học tập.',
  },
  {
    id: 'badge_pinyin_pro',
    name: 'Phản xạ Pinyin',
    cost: 40,
    description: 'Dành cho học viên tích cực luyện nghe chép và bắn chữ Pinyin.',
  },
  {
    id: 'badge_calligrapher',
    name: 'Bút thần Hán tự',
    cost: 80,
    description: 'Chứng nhận kiên trì tập viết đúng bút thuận mỗi ngày.',
  },
  {
    id: 'badge_hsk_master',
    name: 'Chinh phục HSK 3.0',
    cost: 150,
    description: 'Huy hiệu danh dự cho hành trình đọc truyện & thi thử HSK.',
  },
];

interface HeaderUtilityModalsProps {
  openModal: HeaderModalKind;
  onClose: () => void;
  lessons: Lesson[];
  words: VocabWord[];
  tuVi: number;
  streakCount: number;
  masteredCount: number;
  selectedLevel: number;
  stageLabel: string;
  audioEnabled: boolean;
  isAdminUser: boolean;
  isVip?: boolean;
  onSelectLevel: (level: number) => void;
  onToggleAudio: () => void;
  onOpenWord: (word: VocabWord) => void;
  onOpenPractice: (sub?: 'overview' | 'stories' | 'dictation' | 'speaking' | 'writing') => void;
  onOpenReminders: () => void;
  onOpenAdmin: () => void;
}

export const HeaderUtilityModals: React.FC<HeaderUtilityModalsProps> = ({
  openModal,
  onClose,
  lessons,
  words,
  tuVi,
  streakCount,
  masteredCount,
  selectedLevel,
  stageLabel,
  audioEnabled,
  isAdminUser,
  isVip = false,
  onSelectLevel,
  onToggleAudio,
  onOpenWord,
  onOpenPractice,
  onOpenReminders,
  onOpenAdmin,
}) => {
  const [query, setQuery] = useState('');
  const [unlockedBadges, setUnlockedBadges] = useState<string[]>(() => {
    if (typeof localStorage === 'undefined') return ['badge_diligent'];
    try {
      const raw = localStorage.getItem('hanngu_unlocked_badges_v1');
      return raw ? (JSON.parse(raw) as string[]) : ['badge_diligent'];
    } catch {
      return ['badge_diligent'];
    }
  });

  const searchResults = useMemo(() => {
    if (!query.trim()) {
      return {
        words: words.filter((w) => w.isPublished).slice(0, 8),
        lessons: [],
        grammars: [],
      };
    }
    return searchCurriculum(query, lessons, words);
  }, [lessons, query, words]);

  if (!openModal) return null;

  const handleUnlockBadge = (badge: BadgeRewardItem) => {
    if (unlockedBadges.includes(badge.id) || tuVi < badge.cost) return;
    const next = [...unlockedBadges, badge.id];
    setUnlockedBadges(next);
    try {
      localStorage.setItem('hanngu_unlocked_badges_v1', JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#2B2118]/45 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      data-testid={`header-modal-${openModal}`}
    >
      <div className="bg-[#FFFDF9] rounded-3xl border border-[#EADFCC] max-w-2xl w-full max-h-[85dvh] overflow-y-auto p-6 space-y-5 shadow-2xl">
        {/* 1. DỊCH & TỪ ĐIỂN NHANH */}
        {openModal === 'translate' && (
          <>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-[#E3F2DC] text-[#1E5B3A] flex items-center justify-center shrink-0">
                  <Languages className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-serif-vn text-xl font-bold text-[#2B2118]">
                    Từ điển &amp; Tra cứu Hán – Việt
                  </h2>
                  <p className="text-xs text-[#6E5F51]">
                    Tra chữ Hán, Pinyin hoặc nghĩa tiếng Việt trực tiếp từ dữ liệu giáo trình
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Đóng hộp thoại"
                onClick={onClose}
                className="w-9 h-9 rounded-full border border-[#EADFCC] bg-white hover:bg-[#FFF9F0] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4 text-[#2B2118]" />
              </button>
            </div>

            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Nhập chữ Hán, Pinyin hoặc nghĩa tiếng Việt (vd: 你好, nihao, xin chào)..."
              className="w-full min-h-[44px] px-4 py-2.5 rounded-2xl bg-white border border-[#EADFCC] text-sm text-[#2B2118] focus:outline-none focus:border-[#1E5B3A]"
            />

            <div className="space-y-2.5">
              {searchResults.words.length === 0 ? (
                <p className="text-sm text-[#6E5F51] text-center py-6">
                  Không tìm thấy từ phù hợp trong giáo trình đã xuất bản.
                </p>
              ) : (
                searchResults.words.slice(0, 8).map((word) => (
                  <div
                    key={word.id}
                    className="p-3.5 rounded-2xl bg-white border border-[#EADFCC] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-hanzi text-xl font-bold text-[#2B2118]">
                          {word.hanzi}
                        </span>
                        <span className="text-xs font-semibold text-[#C8282E]">
                          {word.pinyin}
                        </span>
                        <span className="text-[11px] font-semibold text-[#1E5B3A] bg-[#E3F2DC] px-2 py-0.5 rounded-full">
                          HSK {word.hskLevel}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-[#2B2118]">{word.meaning}</p>
                      {word.exampleHanzi && (
                        <p className="text-xs text-[#6E5F51] truncate">
                          VD: {word.exampleHanzi} — {word.exampleMeaning}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => speakChinese(word.hanzi)}
                        aria-label={`Nghe từ ${word.hanzi}`}
                        className="w-9 h-9 rounded-full border border-[#EADFCC] bg-[#FFF9F0] hover:bg-[#E3F2DC] text-[#1E5B3A] flex items-center justify-center cursor-pointer"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenWord(word);
                        }}
                        className="min-h-[36px] px-3 rounded-full bg-[#1E5B3A] text-white text-xs font-semibold hover:bg-[#17462C] cursor-pointer"
                      >
                        Mở bài
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </>
        )}

        {/* 2. HỮU ÍCH & TIỆN ÍCH */}
        {openModal === 'utilities' && (
          <>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-[#FFF4D6] text-[#8E5B24] flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-serif-vn text-xl font-bold text-[#2B2118]">
                    Công cụ &amp; Cẩm nang Hữu ích
                  </h2>
                  <p className="text-xs text-[#6E5F51]">
                    Lối tắt luyện nhanh 4 kỹ năng và mẹo làm bài thi HSK
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Đóng hộp thoại"
                onClick={onClose}
                className="w-9 h-9 rounded-full border border-[#EADFCC] bg-white hover:bg-[#FFF9F0] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4 text-[#2B2118]" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {HSK_STUDY_GUIDES.map((g) => (
                <div
                  key={g.id}
                  className="p-4 rounded-2xl bg-white border border-[#EADFCC] space-y-2"
                >
                  <p className="text-xs font-bold text-[#1E5B3A]">Kỹ năng {g.category}</p>
                  <h3 className="font-serif-vn text-base font-bold text-[#2B2118]">{g.title}</h3>
                  <p className="text-xs text-[#6E5F51]">{g.summary}</p>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      if (g.category === 'Nghe') onOpenPractice('dictation');
                      else if (g.category === 'Nói') onOpenPractice('speaking');
                      else if (g.category === 'Đọc') onOpenPractice('stories');
                      else onOpenPractice('writing');
                    }}
                    className="min-h-[36px] px-3.5 rounded-full bg-[#E3F2DC] text-[#1E5B3A] text-xs font-bold hover:bg-[#D3EACA] cursor-pointer"
                  >
                    Mở bài luyện {g.category}
                  </button>
                </div>
              ))}
            </div>
          </>
        )}

        {/* 3. SHOP HUY HIỆU ĐIỂM THƯỞNG */}
        {openModal === 'shop' && (
          <>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-[#FFF4D6] text-[#C8282E] flex items-center justify-center shrink-0">
                  <Store className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-serif-vn text-xl font-bold text-[#2B2118]">
                    Kho Huy hiệu Thành tích
                  </h2>
                  <p className="text-xs text-[#6E5F51]">
                    Điểm tích lũy hiện có:{' '}
                    <strong className="font-mono-num text-[#1E5B3A]">{tuVi} điểm</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Đóng hộp thoại"
                onClick={onClose}
                className="w-9 h-9 rounded-full border border-[#EADFCC] bg-white hover:bg-[#FFF9F0] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4 text-[#2B2118]" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {BADGE_REWARDS.map((badge) => {
                const owned = unlockedBadges.includes(badge.id);
                const canAfford = tuVi >= badge.cost;
                return (
                  <div
                    key={badge.id}
                    className={`p-4 rounded-2xl border space-y-2.5 ${
                      owned
                        ? 'bg-[#E3F2DC]/55 border-[#1E5B3A]/40'
                        : 'bg-white border-[#EADFCC]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-serif-vn text-base font-bold text-[#2B2118]">
                        {badge.name}
                      </span>
                      <span className="font-mono-num text-xs font-bold text-[#C8282E]">
                        {badge.cost} điểm
                      </span>
                    </div>
                    <p className="text-xs text-[#6E5F51]">{badge.description}</p>
                    <button
                      type="button"
                      disabled={owned || !canAfford}
                      onClick={() => handleUnlockBadge(badge)}
                      className={`min-h-[38px] w-full rounded-full text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                        owned
                          ? 'bg-[#1E5B3A] text-white cursor-default'
                          : canAfford
                            ? 'bg-[#F6C453] text-[#2B2118] hover:bg-[#EBB63E]'
                            : 'bg-[#FFF9F0] border border-[#EADFCC] text-[#6E5F51] cursor-not-allowed'
                      }`}
                    >
                      {owned && <CheckCircle2 className="w-3.5 h-3.5" />}
                      <span>
                        {owned
                          ? 'Đã sở hữu huy hiệu'
                          : canAfford
                            ? 'Nhận huy hiệu'
                            : `Cần ${badge.cost - tuVi} điểm nữa`}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* 4. HẠNG HỌC VIÊN VIP & QUẢN TRỊ */}
        {openModal === 'vip' && (
          <>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-[#F6C453] text-[#2B2118] flex items-center justify-center shrink-0">
                  <Crown className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="font-serif-vn text-xl font-bold text-[#2B2118]">
                      Hạng Học viên &amp; Quyền lợi VIP
                    </h2>
                    {isVip && (
                      <span className="px-2.5 py-0.5 rounded-full bg-[#F6C453] text-[#2B2118] text-[11px] font-extrabold">
                        Đang là VIP
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#6E5F51]">
                    Toàn bộ kho bài học, 4 kỹ năng và 8 trò chơi đều mở miễn phí
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Đóng hộp thoại"
                onClick={onClose}
                className="w-9 h-9 rounded-full border border-[#EADFCC] bg-white hover:bg-[#FFF9F0] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4 text-[#2B2118]" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3.5 rounded-2xl bg-white border border-[#EADFCC]">
                <p className="text-xs text-[#6E5F51]">Điểm tích lũy</p>
                <p className="font-mono-num text-xl font-bold text-[#1E5B3A] mt-0.5">{tuVi}</p>
              </div>
              <div className="p-3.5 rounded-2xl bg-white border border-[#EADFCC]">
                <p className="text-xs text-[#6E5F51]">Chuỗi ngày học</p>
                <p className="font-mono-num text-xl font-bold text-[#C8282E] mt-0.5">
                  {streakCount}
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-white border border-[#EADFCC]">
                <p className="text-xs text-[#6E5F51]">Từ đã thuộc</p>
                <p className="font-mono-num text-xl font-bold text-[#2B2118] mt-0.5">
                  {masteredCount}
                </p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#FFF9F0] border border-[#F6C453]/60 space-y-2">
              <p className="text-xs font-extrabold text-[#8E5B24] inline-flex items-center gap-1.5">
                <Crown className="w-4 h-4 text-[#C8282E]" />
                <span>Đặc quyền Hạng VIP</span>
              </p>
              <ul className="text-xs text-[#2B2118] space-y-1.5 pl-4 list-disc">
                <li>
                  <strong>50 câu hỏi/ngày</strong> cùng gia sư AI Dê An An (so với 3 câu khách, 10 câu học viên thường).
                </li>
                <li>
                  Nhận <strong>thông báo ưu tiên</strong> và tài liệu ôn thi mới nhất trong Hộp Thư An An.
                </li>
                <li>
                  Hiển thị huy hiệu <strong>Hội viên VIP</strong> khi học tập và tra cứu cùng Dê An An.
                </li>
              </ul>
            </div>

            <div className="p-4 rounded-2xl bg-[#E3F2DC]/60 border border-[#C7E3BC] flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-[#1E5B3A]">Danh hiệu hiện tại</p>
                <p className="font-serif-vn text-base font-bold text-[#2B2118]">{stageLabel}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {isAdminUser && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAdmin();
                    }}
                    className="min-h-[38px] px-4 rounded-full bg-[#2B2118] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>Vào Quản trị</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenPractice('overview');
                  }}
                  className="min-h-[38px] px-4 rounded-full bg-[#1E5B3A] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Award className="w-4 h-4" />
                  <span>Luyện 4 kỹ năng ngay</span>
                </button>
              </div>
            </div>
          </>
        )}

        {/* 5. CÀI ĐẶT NHANH CẤP ĐỘ & ÂM THANH (GLOBE) */}
        {openModal === 'locale' && (
          <>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-[#E3F2DC] text-[#1E5B3A] flex items-center justify-center shrink-0">
                  <Globe className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-serif-vn text-xl font-bold text-[#2B2118]">
                    Cấp độ HSK &amp; Tùy chọn học tập
                  </h2>
                  <p className="text-xs text-[#6E5F51]">
                    Chọn cấp HSK mặc định và âm báo nhắc học
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Đóng hộp thoại"
                onClick={onClose}
                className="w-9 h-9 rounded-full border border-[#EADFCC] bg-white hover:bg-[#FFF9F0] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4 text-[#2B2118]" />
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-[#2B2118]">Cấp HSK đang chọn</p>
              <div className="grid grid-cols-3 sm:grid-cols-9 gap-2">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => onSelectLevel(lvl)}
                    className={`min-h-[38px] rounded-xl text-xs font-bold border cursor-pointer ${
                      selectedLevel === lvl
                        ? 'bg-[#1E5B3A] border-[#1E5B3A] text-white'
                        : 'bg-white border-[#EADFCC] text-[#2B2118] hover:bg-[#FFF9F0]'
                    }`}
                  >
                    HSK {lvl}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={onToggleAudio}
                className="min-h-[44px] px-4 rounded-2xl border border-[#EADFCC] bg-white hover:bg-[#FFF9F0] text-xs font-bold text-[#2B2118] flex items-center justify-between cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Volume2 className="w-4 h-4 text-[#1E5B3A]" />
                  <span>Âm thanh hiệu ứng</span>
                </span>
                <span className="text-[#1E5B3A]">{audioEnabled ? 'Đang bật' : 'Đang tắt'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenReminders();
                }}
                className="min-h-[44px] px-4 rounded-2xl border border-[#EADFCC] bg-white hover:bg-[#FFF9F0] text-xs font-bold text-[#2B2118] flex items-center justify-between cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Bell className="w-4 h-4 text-[#C8282E]" />
                  <span>Lịch nhắc học &amp; SRS</span>
                </span>
                <span className="text-[#C8282E]">Mở cài đặt</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
