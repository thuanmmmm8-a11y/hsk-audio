import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  Check,
  Copy,
  Crown,
  Ear,
  Gamepad2,
  Lock,
  MessageCircle,
  Mic,
  Phone,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import {
  ASSISTANT_GREETING_MESSAGE,
  ASSISTANT_QUICK_SUGGESTIONS,
} from '../config/assistantConfig';
import { CONTACT_CONFIG } from '../config/contactConfig';
import {
  fetchUserAssistantUsage,
  incrementUserAssistantUsage,
} from '../services/firestoreService';
import type { Lesson, VocabWord } from '../types/hsk';
import {
  getAssistantDailyLimit,
  getAssistantTier,
  getRemainingAssistantQuota,
  incrementGuestAssistantUsage,
  loadGuestAssistantUsage,
  normalizeAssistantUsage,
  parseAssistantMessageBlocks,
  type AssistantChatMessage,
  type AssistantUsageRecord,
  type InlineSegment,
} from '../utils/assistantChat';
import { copyContactPhoneText, isMobileContactDevice } from '../utils/contactMenu';
import { searchCurriculum } from '../utils/searchCurriculum';
import { speakChinese } from '../utils/speech';
import { getTodayISODate } from '../utils/srs';
import type { PracticeSubView } from './PracticeHubView';

const GOAT_LOGO_SRC = '/src/assets/images/goat_santa_logo_1796979828006.jpg';
const GOAT_HERO_SRC = '/src/assets/images/goat_mascot_hero_1796979829704.jpg';

type AssistantDrawerTab = 'quick' | 'chat';

interface FloatingGoatHelperProps {
  lessons: Lesson[];
  words: VocabWord[];
  dueCount: number;
  selectedLevel: number;
  isAuthenticated: boolean;
  isVip: boolean;
  userId: string;
  audioEnabled?: boolean;
  inboxOpen?: boolean;
  onBeforeOpen?: () => void;
  onOpenPractice: (sub?: PracticeSubView) => void;
  onOpenReview: () => void;
  onOpenGames: () => void;
  onOpenWord: (word: VocabWord) => void;
  onOpenAuth: () => void;
  onOpenVip: () => void;
}

function createWelcomeMessage(): AssistantChatMessage {
  return {
    id: `anan_welcome_${Date.now()}`,
    role: 'assistant',
    text: ASSISTANT_GREETING_MESSAGE,
    createdAtMs: Date.now(),
  };
}

export const FloatingGoatHelper: React.FC<FloatingGoatHelperProps> = ({
  lessons,
  words,
  dueCount,
  selectedLevel,
  isAuthenticated,
  isVip,
  userId,
  inboxOpen = false,
  onBeforeOpen,
  onOpenPractice,
  onOpenReview,
  onOpenGames,
  onOpenWord,
  onOpenAuth,
  onOpenVip,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [contactMenuOpen, setContactMenuOpen] = useState(false);
  const [phonePopupOpen, setPhonePopupOpen] = useState(false);
  const [phoneCopied, setPhoneCopied] = useState(false);

  const clusterRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (inboxOpen) {
      setOpen(false);
      setContactMenuOpen(false);
      setPhonePopupOpen(false);
    }
  }, [inboxOpen]);

  useEffect(() => {
    if (!contactMenuOpen && !phonePopupOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (clusterRef.current && target && !clusterRef.current.contains(target)) {
        setContactMenuOpen(false);
        setPhonePopupOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setContactMenuOpen(false);
        setPhonePopupOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [contactMenuOpen, phonePopupOpen]);

  const [activeTab, setActiveTab] = useState<AssistantDrawerTab>('quick');
  const [quickQuery, setQuickQuery] = useState('');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [miniImgFailed, setMiniImgFailed] = useState(false);

  const [messages, setMessages] = useState<AssistantChatMessage[]>(() => [
    createWelcomeMessage(),
  ]);
  const [chatInput, setChatInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [todayDateKey, setTodayDateKey] = useState<string>(() => getTodayISODate());
  const [usage, setUsage] = useState<AssistantUsageRecord>(() =>
    loadGuestAssistantUsage(getTodayISODate()),
  );

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const tier = getAssistantTier({ isAuthenticated, isVip });
  const dailyLimit = getAssistantDailyLimit(tier);
  const remainingQuota = getRemainingAssistantQuota(dailyLimit, usage.count);
  const isQuotaExhausted = remainingQuota <= 0;
  const hasUserMessages = messages.some((m) => m.role === 'user');

  // Sync today's date key & usage from Firestore (authenticated) or localStorage (guest/demo)
  useEffect(() => {
    let active = true;
    const currentKey = getTodayISODate();
    setTodayDateKey(currentKey);

    if (isAuthenticated && userId) {
      void fetchUserAssistantUsage(userId, currentKey).then((loaded) => {
        if (!active) return;
        setUsage(normalizeAssistantUsage(loaded, currentKey));
      });
    } else {
      setUsage(loadGuestAssistantUsage(currentKey));
    }

    return () => {
      active = false;
    };
  }, [isAuthenticated, userId, open]);

  // Roll over daily quota cleanly if midnight passes while tab stays open
  useEffect(() => {
    const timer = window.setInterval(() => {
      const latestKey = getTodayISODate();
      if (latestKey !== todayDateKey) {
        setTodayDateKey(latestKey);
        if (isAuthenticated && userId) {
          void fetchUserAssistantUsage(userId, latestKey).then((loaded) => {
            setUsage(normalizeAssistantUsage(loaded, latestKey));
          });
        } else {
          setUsage(loadGuestAssistantUsage(latestKey));
        }
      }
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [isAuthenticated, todayDateKey, userId]);

  useEffect(() => {
    if (open && activeTab === 'chat') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [open, activeTab, messages, isTyping]);

  const hits = useMemo(() => {
    if (!quickQuery.trim()) return [];
    return searchCurriculum(quickQuery, lessons, words, 4).words;
  }, [lessons, quickQuery, words]);

  const badgeText = dueCount > 0 ? Math.min(99, dueCount) : 1;

  const handleResetChat = () => {
    setMessages([createWelcomeMessage()]);
    setChatError(null);
    setChatInput('');
  };

  const sendQuestion = async (rawPrompt: string) => {
    const trimmed = rawPrompt.trim();
    if (!trimmed || isTyping) return;

    const latestKey = getTodayISODate();
    if (latestKey !== todayDateKey) {
      setTodayDateKey(latestKey);
    }

    const currentRemaining = getRemainingAssistantQuota(
      dailyLimit,
      usage.dateKey === latestKey ? usage.count : 0,
    );
    if (currentRemaining <= 0) {
      setChatError('Bạn đã dùng hết lượt hỏi hôm nay. Vui lòng quay lại vào ngày mai.');
      return;
    }

    const userMsg: AssistantChatMessage = {
      id: `user_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      role: 'user',
      text: trimmed,
      createdAtMs: Date.now(),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setChatInput('');
    setChatError(null);
    setIsTyping(true);

    try {
      const apiMessages = nextHistory
        .filter((m, idx) => !(idx === 0 && m.role === 'assistant'))
        .slice(-10)
        .map((m) => ({ role: m.role, text: m.text }));

      const res = await fetch('/api/gemini/assistant-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: apiMessages,
          hskLevel: selectedLevel,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        reply?: string;
        error?: string;
      };

      if (!res.ok || !data.reply) {
        setChatError(
          data.error ||
            'Dê An An AI chưa thể trả lời lúc này. Lượt hỏi của bạn chưa bị trừ.',
        );
        return;
      }

      const replyMsg: AssistantChatMessage = {
        id: `anan_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        role: 'assistant',
        text: data.reply,
        createdAtMs: Date.now(),
      };
      setMessages((prev) => [...prev, replyMsg]);

      const activeUsageCount = usage.dateKey === latestKey ? usage.count : 0;
      if (isAuthenticated && userId) {
        const updated = await incrementUserAssistantUsage(
          userId,
          latestKey,
          activeUsageCount,
          dailyLimit,
        );
        setUsage(updated);
      } else {
        const updated = incrementGuestAssistantUsage(latestKey);
        setUsage(updated);
      }
    } catch {
      setChatError(
        'Không thể kết nối máy chủ Dê An An AI. Lượt hỏi của bạn chưa bị trừ.',
      );
    } finally {
      setIsTyping(false);
    }
  };

  const renderInlineSegments = (segments: InlineSegment[], keyPrefix: string) =>
    segments.map((seg, idx) => {
      const key = `${keyPrefix}_${idx}`;
      if (seg.type === 'bold') {
        return (
          <strong key={key} className="font-extrabold text-[#2B2118]">
            {seg.value}
          </strong>
        );
      }
      if (seg.type === 'hanzi') {
        return (
          <span key={key} className="inline-flex items-center gap-0.5 align-baseline">
            <span
              className={`font-hanzi text-[#1E5B3A] ${
                seg.bold ? 'font-extrabold' : 'font-semibold'
              }`}
            >
              {seg.value}
            </span>
            <button
              type="button"
              onClick={() => speakChinese(seg.speakText)}
              aria-label={`Nghe phát âm ${seg.speakText}`}
              title={`Nghe ${seg.speakText}`}
              className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#E3F2DC] hover:bg-[#D3EACA] text-[#1E5B3A] align-middle shrink-0 cursor-pointer transition-colors"
            >
              <Volume2 className="w-3 h-3" />
            </button>
          </span>
        );
      }
      return <React.Fragment key={key}>{seg.value}</React.Fragment>;
    });

  const renderAssistantText = (text: string, msgId: string) => {
    const blocks = parseAssistantMessageBlocks(text);
    return (
      <div className="space-y-1.5 text-xs leading-relaxed text-[#2B2118]">
        {blocks.map((block, bIdx) => {
          if (block.type === 'list') {
            const ListTag = block.ordered ? 'ol' : 'ul';
            return (
              <ListTag
                key={`${msgId}_b_${bIdx}`}
                className={`pl-4 space-y-1 ${
                  block.ordered ? 'list-decimal' : 'list-disc'
                }`}
              >
                {block.items.map((itemSegs, iIdx) => (
                  <li key={`${msgId}_b_${bIdx}_i_${iIdx}`}>
                    {renderInlineSegments(itemSegs, `${msgId}_${bIdx}_${iIdx}`)}
                  </li>
                ))}
              </ListTag>
            );
          }
          return (
            <p key={`${msgId}_b_${bIdx}`}>
              {renderInlineSegments(block.segments, `${msgId}_${bIdx}`)}
            </p>
          );
        })}
      </div>
    );
  };

  const handleToggleDrawer = () => {
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        setContactMenuOpen(false);
        setPhonePopupOpen(false);
        onBeforeOpen?.();
      }
      return next;
    });
  };

  const handleToggleContactMenu = () => {
    setContactMenuOpen((prev) => {
      const next = !prev;
      if (next) {
        setOpen(false);
        onBeforeOpen?.();
      } else {
        setPhonePopupOpen(false);
      }
      return next;
    });
  };

  const handleCopyPhone = async () => {
    const ok = await copyContactPhoneText(CONTACT_CONFIG.phoneNumber);
    if (ok) {
      setPhoneCopied(true);
      window.setTimeout(() => {
        setPhoneCopied(false);
      }, 1800);
    }
  };

  const isMobileDevice = isMobileContactDevice();

  return (
    <div
      ref={clusterRef}
      className={`fixed bottom-3 right-3 sm:bottom-5 sm:right-5 z-40 flex flex-col items-end gap-2 transition-opacity ${
        inboxOpen ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      data-testid="floating-goat-helper"
    >
      {open && (
        <div
          role="dialog"
          aria-label="Trợ lý học tập Dê An An"
          data-testid="floating-goat-drawer"
          className="w-[min(365px,calc(100vw-1.5rem))] rounded-3xl bg-[#FFFDF9] border border-[#EADFCC] shadow-[0_24px_60px_-15px_rgba(43,33,24,0.24)] overflow-hidden flex flex-col"
        >
          <div aria-hidden="true" className="h-2 w-full candy-cane-strip shrink-0" />

          {/* Header */}
          <div className="px-4 py-3 border-b border-[#EADFCC] bg-[#FFF9F0] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full border border-[#EADFCC] bg-white overflow-hidden flex items-center justify-center shrink-0">
                {!miniImgFailed ? (
                  <img
                    src={GOAT_LOGO_SRC}
                    alt="Dê An An"
                    referrerPolicy="no-referrer"
                    onError={() => setMiniImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Sparkles className="w-4 h-4 text-[#C8282E]" />
                )}
              </div>
              <div className="min-w-0">
                <p className="font-serif-vn text-sm font-extrabold text-[#2B2118] truncate">
                  Trợ lý Dê An An
                </p>
                <p className="text-[11px] text-[#6E5F51] truncate">
                  {activeTab === 'quick'
                    ? `Tra nhanh từ & lối tắt HSK ${selectedLevel}`
                    : `Gia sư AI chuẩn HSK 3.0 · HSK ${selectedLevel}`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {activeTab === 'chat' && (
                <button
                  type="button"
                  data-testid="assistant-refresh-chat-btn"
                  aria-label="Làm mới cuộc trò chuyện"
                  title="Làm mới cuộc trò chuyện"
                  onClick={handleResetChat}
                  className="w-8 h-8 rounded-full border border-[#EADFCC] bg-white hover:bg-[#FFF4DF] flex items-center justify-center cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-[#1E5B3A]" />
                </button>
              )}
              <button
                type="button"
                aria-label="Đóng trợ lý Dê An An"
                onClick={() => setOpen(false)}
                className="w-8 h-8 rounded-full border border-[#EADFCC] bg-white hover:bg-[#FFF4DF] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-[#2B2118]" />
              </button>
            </div>
          </div>

          {/* Two-tab Switcher */}
          <div
            role="tablist"
            aria-label="Chế độ trợ lý Dê An An"
            className="px-4 pt-2.5 pb-2 bg-[#FFFDF9] border-b border-[#EADFCC] grid grid-cols-2 gap-1.5 shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'quick'}
              data-testid="assistant-tab-quick"
              onClick={() => setActiveTab('quick')}
              className={`min-h-[34px] px-3 rounded-full text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                activeTab === 'quick'
                  ? 'bg-[#E3F2DC] text-[#1E5B3A] border border-[#C3DFBA]'
                  : 'bg-white text-[#6E5F51] border border-[#EADFCC] hover:bg-[#FFF9F0]'
              }`}
            >
              <Search className="w-3.5 h-3.5" />
              <span>Tra nhanh</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'chat'}
              data-testid="assistant-tab-chat"
              onClick={() => setActiveTab('chat')}
              className={`min-h-[34px] px-3 rounded-full text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                activeTab === 'chat'
                  ? 'bg-[#C8282E] text-white border border-[#C8282E]'
                  : 'bg-white text-[#6E5F51] border border-[#EADFCC] hover:bg-[#FFF9F0]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Hỏi An An</span>
            </button>
          </div>

          {/* TAB 1: TRA NHANH (preserved) */}
          {activeTab === 'quick' ? (
            <div className="p-4 space-y-3.5 max-h-[60dvh] overflow-y-auto">
              {/* Quick Dictionary Input */}
              <div className="relative">
                <Search className="w-4 h-4 text-[#1E5B3A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={quickQuery}
                  onChange={(e) => setQuickQuery(e.target.value)}
                  placeholder="Tra nhanh chữ Hán, Pinyin, nghĩa..."
                  aria-label="Tra nhanh từ vựng cùng Dê An An"
                  className="w-full min-h-[40px] pl-9 pr-3 py-1.5 rounded-full bg-white border border-[#EADFCC] text-xs text-[#2B2118] placeholder:text-[#6E5F51]/75 focus:outline-none focus:border-[#1E5B3A]"
                />
              </div>

              {quickQuery.trim() && (
                <div className="space-y-1.5">
                  {hits.length === 0 ? (
                    <p className="text-xs text-[#6E5F51] text-center py-2">
                      Không có từ phù hợp trong giáo trình.
                    </p>
                  ) : (
                    hits.map((w) => (
                      <div
                        key={w.id}
                        className="p-2.5 rounded-2xl bg-white border border-[#EADFCC] flex items-center justify-between gap-2"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setOpen(false);
                            onOpenWord(w);
                          }}
                          className="text-left min-w-0 flex-1 cursor-pointer"
                        >
                          <div className="flex items-center gap-1.5">
                            <span className="font-hanzi text-base font-bold text-[#2B2118]">
                              {w.hanzi}
                            </span>
                            <span className="text-[11px] font-bold text-[#C8282E]">
                              {w.pinyin}
                            </span>
                          </div>
                          <p className="text-xs text-[#6E5F51] truncate">{w.meaning}</p>
                        </button>
                        <button
                          type="button"
                          aria-label={`Nghe ${w.hanzi}`}
                          onClick={() => speakChinese(w.hanzi)}
                          className="w-8 h-8 rounded-full bg-[#E3F2DC] text-[#1E5B3A] hover:bg-[#D3EACA] flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* Quick Shortcuts */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onOpenPractice('dictation');
                  }}
                  className="p-2.5 rounded-2xl border border-[#EADFCC] bg-white hover:bg-[#FFF4DF] text-left space-y-1 cursor-pointer"
                >
                  <Ear className="w-4 h-4 text-[#1E5B3A]" />
                  <p className="text-xs font-extrabold text-[#2B2118]">Nghe chép</p>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onOpenPractice('speaking');
                  }}
                  className="p-2.5 rounded-2xl border border-[#EADFCC] bg-white hover:bg-[#FFF4DF] text-left space-y-1 cursor-pointer"
                >
                  <Mic className="w-4 h-4 text-[#C8282E]" />
                  <p className="text-xs font-extrabold text-[#2B2118]">Luyện nói</p>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onOpenPractice('stories');
                  }}
                  className="p-2.5 rounded-2xl border border-[#EADFCC] bg-white hover:bg-[#FFF4DF] text-left space-y-1 cursor-pointer"
                >
                  <BookOpen className="w-4 h-4 text-[#1E5B3A]" />
                  <p className="text-xs font-extrabold text-[#2B2118]">Truyện HSK</p>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onOpenGames();
                  }}
                  className="p-2.5 rounded-2xl border border-[#EADFCC] bg-white hover:bg-[#FFF4DF] text-left space-y-1 cursor-pointer"
                >
                  <Gamepad2 className="w-4 h-4 text-[#C8282E]" />
                  <p className="text-xs font-extrabold text-[#2B2118]">Kho Game</p>
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenReview();
                }}
                className="w-full min-h-[40px] px-4 rounded-full bg-[#1E5B3A] hover:bg-[#17462C] text-white text-xs font-bold flex items-center justify-between cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5">
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>
                    {dueCount > 0 ? `Ôn ngay ${dueCount} từ đến hạn` : 'Ôn tập từ vựng SRS'}
                  </span>
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            /* TAB 2: HỎI AN AN (AI CHAT) */
            <div className="flex flex-col max-h-[64dvh]">
              {/* Quota Banner */}
              <div className="px-4 py-2 bg-[#FFF9F0] border-b border-[#EADFCC] flex flex-wrap items-center justify-between gap-2 shrink-0">
                <span
                  data-testid="assistant-quota-badge"
                  className={`px-2.5 py-0.5 rounded-full font-mono-num text-[11px] font-bold ${
                    isQuotaExhausted
                      ? 'bg-[#C8282E]/12 text-[#C8282E]'
                      : 'bg-[#E3F2DC] text-[#1E5B3A]'
                  }`}
                >
                  Còn {remainingQuota}/{dailyLimit} câu hôm nay
                </span>

                {!isAuthenticated ? (
                  <button
                    type="button"
                    data-testid="assistant-guest-login-cta"
                    onClick={() => {
                      setOpen(false);
                      onOpenAuth();
                    }}
                    className="text-[11px] font-extrabold text-[#C8282E] hover:underline cursor-pointer"
                  >
                    Đăng nhập miễn phí nhận 10 câu/ngày →
                  </button>
                ) : !isVip ? (
                  <button
                    type="button"
                    data-testid="assistant-upgrade-vip-cta"
                    onClick={() => {
                      setOpen(false);
                      onOpenVip();
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F6C453] hover:bg-[#EBB63E] text-[11px] font-extrabold text-[#2B2118] cursor-pointer"
                  >
                    <Crown className="w-3 h-3" />
                    <span>Nâng VIP (50 câu/ngày)</span>
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F6C453]/35 text-[11px] font-extrabold text-[#8E5B24]">
                    <Crown className="w-3 h-3" />
                    <span>Hội viên VIP</span>
                  </span>
                )}
              </div>

              {/* Chat Thread */}
              <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-[#FFFDF9]">
                {messages.map((msg) => {
                  const isUser = msg.role === 'user';
                  return (
                    <div
                      key={msg.id}
                      className={`flex items-end gap-2 ${
                        isUser ? 'justify-end' : 'justify-start'
                      }`}
                    >
                      {!isUser && (
                        <div className="w-7 h-7 rounded-full border border-[#EADFCC] bg-[#FFF9F0] overflow-hidden shrink-0 flex items-center justify-center">
                          {!miniImgFailed ? (
                            <img
                              src={GOAT_LOGO_SRC}
                              alt="Dê An An"
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Sparkles className="w-3.5 h-3.5 text-[#C8282E]" />
                          )}
                        </div>
                      )}
                      <div
                        className={`max-w-[84%] rounded-2xl px-3.5 py-2.5 ${
                          isUser
                            ? 'bg-[#1E5B3A] text-white rounded-br-sm text-xs leading-relaxed'
                            : 'bg-white border border-[#EADFCC] text-[#2B2118] rounded-bl-sm shadow-2xs'
                        }`}
                      >
                        {isUser ? (
                          <p className="whitespace-pre-wrap">{msg.text}</p>
                        ) : (
                          renderAssistantText(msg.text, msg.id)
                        )}
                      </div>
                    </div>
                  );
                })}

                {/* Quick Prompt Chips (before first user question or when refreshed) */}
                {!hasUserMessages && !isTyping && (
                  <div className="pt-1 space-y-1.5" data-testid="assistant-quick-chips">
                    <p className="text-[11px] font-bold text-[#6E5F51]">
                      Gợi ý hỏi nhanh:
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {ASSISTANT_QUICK_SUGGESTIONS.map((chip) => (
                        <button
                          key={chip.id}
                          type="button"
                          disabled={isQuotaExhausted}
                          onClick={() => void sendQuestion(chip.prompt)}
                          className={`px-2.5 py-1.5 rounded-full text-[11px] font-bold border transition-colors ${
                            isQuotaExhausted
                              ? 'bg-[#FFF9F0] border-[#EADFCC] text-[#6E5F51]/60 cursor-not-allowed'
                              : 'bg-[#FFF9F0] border-[#EADFCC] hover:bg-[#E3F2DC] hover:border-[#1E5B3A]/40 text-[#2B2118] cursor-pointer'
                          }`}
                        >
                          {chip.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Typing indicator */}
                {isTyping && (
                  <div
                    className="flex items-end gap-2 justify-start"
                    data-testid="assistant-typing-indicator"
                  >
                    <div className="w-7 h-7 rounded-full border border-[#EADFCC] bg-[#FFF9F0] overflow-hidden shrink-0 flex items-center justify-center">
                      {!miniImgFailed ? (
                        <img
                          src={GOAT_LOGO_SRC}
                          alt="Dê An An"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5 text-[#C8282E]" />
                      )}
                    </div>
                    <div className="px-3.5 py-2.5 rounded-2xl rounded-bl-sm bg-white border border-[#EADFCC] text-xs text-[#6E5F51] inline-flex items-center gap-1.5">
                      <span>Dê An An đang gõ</span>
                      <span className="inline-flex gap-0.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#1E5B3A] animate-bounce" />
                        <span className="w-1.5 h-1.5 rounded-full bg-[#C8282E] animate-bounce [animation-delay:120ms]" />
                        <span className="w-1.5 h-1.5 rounded-full bg-[#F6C453] animate-bounce [animation-delay:240ms]" />
                      </span>
                    </div>
                  </div>
                )}

                {chatError && (
                  <div
                    role="alert"
                    data-testid="assistant-error-banner"
                    className="p-2.5 rounded-2xl bg-[#C8282E]/8 border border-[#C8282E]/25 text-[11px] font-medium text-[#C8282E]"
                  >
                    {chatError}
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* Chat Input Bar */}
              <div className="p-3 border-t border-[#EADFCC] bg-[#FFF9F0] shrink-0 space-y-2">
                {isQuotaExhausted ? (
                  <div
                    data-testid="assistant-quota-locked"
                    className="p-2.5 rounded-2xl bg-white border border-[#EADFCC] flex items-center justify-between gap-2 text-[11px] text-[#6E5F51]"
                  >
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#C8282E]">
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                      <span>Bạn đã hết lượt hỏi hôm nay ({dailyLimit}/{dailyLimit}).</span>
                    </span>
                    {!isAuthenticated ? (
                      <button
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          onOpenAuth();
                        }}
                        className="px-2.5 py-1 rounded-full bg-[#C8282E] text-white font-bold shrink-0 cursor-pointer"
                      >
                        Đăng nhập
                      </button>
                    ) : !isVip ? (
                      <button
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          onOpenVip();
                        }}
                        className="px-2.5 py-1 rounded-full bg-[#F6C453] text-[#2B2118] font-bold shrink-0 cursor-pointer"
                      >
                        Nâng VIP
                      </button>
                    ) : null}
                  </div>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void sendQuestion(chatInput);
                    }}
                    className="flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      disabled={isTyping || isQuotaExhausted}
                      placeholder="Hỏi ngữ pháp, từ vựng, sửa câu..."
                      aria-label="Nhập câu hỏi cho Dê An An"
                      data-testid="assistant-chat-input"
                      className="flex-1 min-w-0 min-h-[38px] px-3.5 py-1.5 rounded-full bg-white border border-[#EADFCC] text-xs text-[#2B2118] placeholder:text-[#6E5F51]/75 focus:outline-none focus:border-[#1E5B3A] disabled:opacity-60"
                    />
                    <button
                      type="submit"
                      disabled={!chatInput.trim() || isTyping || isQuotaExhausted}
                      aria-label="Gửi câu hỏi"
                      data-testid="assistant-chat-send"
                      className="w-9 h-9 rounded-full bg-[#1E5B3A] hover:bg-[#17462C] disabled:opacity-50 text-white flex items-center justify-center shrink-0 cursor-pointer disabled:cursor-not-allowed transition-colors"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Peeking Mascot Nameplate + Vertical Contact Menu + Bottom Goat Circle Button */}
      <div className="flex flex-col items-end gap-1.5 sm:gap-2">
        <button
          type="button"
          data-testid="floating-goat-launcher"
          aria-expanded={open}
          aria-label="Mở trợ lý Dê An An"
          onClick={handleToggleDrawer}
          className="group relative flex flex-col items-center cursor-pointer focus:outline-none"
        >
          {/* Peeking Goat Head above Red Nameplate */}
          <div className="w-10 h-9 sm:w-12 sm:h-11 rounded-t-2xl overflow-hidden border-2 border-[#EADFCC] bg-[#FFF9F0] -mb-2 z-10 shadow-xs transition-transform group-hover:-translate-y-0.5">
            {!heroImgFailed ? (
              <img
                src={GOAT_HERO_SRC}
                alt="Dê An An đội mũ Noel"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full object-cover object-top"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-[#C8282E]" />
              </div>
            )}
          </div>

          {/* Pine Garland + Red Ribbon Nameplate */}
          <div className="relative z-20 px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-full bg-gradient-to-r from-[#A91E23] via-[#C8282E] to-[#A91E23] border-2 border-[#1E5B3A] text-white text-[10px] sm:text-[11px] font-extrabold tracking-tight shadow-md whitespace-nowrap">
            Hỏi Dê An An
          </div>
        </button>

        {/* Contact Menu: 3 circular buttons stacked vertically above bottom circular Dê An An button */}
        <AnimatePresence>
          {contactMenuOpen && (
            <motion.div
              role="menu"
              aria-label="Menu liên hệ hỗ trợ"
              data-testid="floating-contact-menu"
              initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 12, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.94 }}
              transition={{ duration: prefersReducedMotion ? 0.08 : 0.2, ease: 'easeOut' }}
              className="flex flex-col items-end gap-2 py-1"
            >
              {/* 1. Facebook */}
              <a
                href={CONTACT_CONFIG.facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                role="menuitem"
                data-testid="contact-item-facebook"
                aria-label="Liên hệ qua Facebook"
                className="group flex items-center gap-2 focus:outline-none"
              >
                <span className="px-2.5 py-1 rounded-full bg-[#FFFDF9] border border-[#EADFCC] text-[#2B2118] text-[11px] font-extrabold shadow-sm whitespace-nowrap group-hover:bg-[#FFF9F0] transition-colors">
                  Facebook
                </span>
                <span className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#1877F2] hover:bg-[#1465D1] text-white border-2 border-white shadow-[0_8px_18px_-5px_rgba(24,119,242,0.55)] flex items-center justify-center shrink-0 transition-transform group-hover:scale-105">
                  <svg
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    aria-hidden="true"
                    className="w-4 h-4 sm:w-5 sm:h-5"
                  >
                    <path d="M13.5 21v-7.8h2.6l.4-3h-3v-1.9c0-.9.3-1.5 1.5-1.5h1.6V4.1c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1v2.1H7.6v3h2.6V21h3.3z" />
                  </svg>
                </span>
              </a>

              {/* 2. Zalo */}
              <a
                href={CONTACT_CONFIG.zaloUrl}
                target="_blank"
                rel="noopener noreferrer"
                role="menuitem"
                data-testid="contact-item-zalo"
                aria-label="Liên hệ qua Zalo"
                className="group flex items-center gap-2 focus:outline-none"
              >
                <span className="px-2.5 py-1 rounded-full bg-[#FFFDF9] border border-[#EADFCC] text-[#2B2118] text-[11px] font-extrabold shadow-sm whitespace-nowrap group-hover:bg-[#FFF9F0] transition-colors">
                  Zalo
                </span>
                <span className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#0068FF] hover:bg-[#0055D4] text-white border-2 border-white shadow-[0_8px_18px_-5px_rgba(0,104,255,0.55)] flex items-center justify-center shrink-0 transition-transform group-hover:scale-105">
                  <span className="text-[11px] font-black tracking-tight leading-none">
                    Zalo
                  </span>
                </span>
              </a>

              {/* 3. Gọi điện (tel: on mobile, small copy popup on desktop) */}
              <div className="relative flex items-center">
                {phonePopupOpen && !isMobileDevice && (
                  <div
                    role="dialog"
                    aria-label="Số điện thoại hỗ trợ"
                    data-testid="contact-phone-popup"
                    className="absolute right-full mr-3 bottom-0 z-50 w-[235px] rounded-2xl bg-[#FFFDF9] border border-[#EADFCC] shadow-[0_18px_40px_-10px_rgba(43,33,24,0.28)] p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-[#6E5F51]">
                        Hotline hỗ trợ
                      </span>
                      <button
                        type="button"
                        aria-label="Đóng hộp số điện thoại"
                        onClick={() => setPhonePopupOpen(false)}
                        className="w-6 h-6 rounded-full border border-[#EADFCC] bg-white hover:bg-[#FFF9F0] flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-3 h-3 text-[#2B2118]" />
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-2 bg-[#FFF9F0] border border-[#EADFCC] rounded-xl px-2.5 py-1.5">
                      <span
                        data-testid="contact-phone-number"
                        className="font-mono-num text-sm font-extrabold text-[#2B2118] tracking-tight"
                      >
                        {CONTACT_CONFIG.phoneNumber}
                      </span>
                      <button
                        type="button"
                        data-testid="contact-phone-copy-btn"
                        onClick={() => void handleCopyPhone()}
                        className="px-2.5 py-1 rounded-full bg-[#1E5B3A] hover:bg-[#17462C] text-white text-[11px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
                      >
                        {phoneCopied ? (
                          <>
                            <Check className="w-3 h-3" />
                            <span>Đã chép</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Sao chép</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {isMobileDevice ? (
                  <a
                    href={CONTACT_CONFIG.telHref}
                    role="menuitem"
                    data-testid="contact-item-phone"
                    aria-label={`Gọi điện ${CONTACT_CONFIG.phoneNumber}`}
                    onClick={() => setContactMenuOpen(false)}
                    className="group flex items-center gap-2 focus:outline-none"
                  >
                    <span className="px-2.5 py-1 rounded-full bg-[#FFFDF9] border border-[#EADFCC] text-[#2B2118] text-[11px] font-extrabold shadow-sm whitespace-nowrap group-hover:bg-[#FFF9F0] transition-colors">
                      Gọi điện
                    </span>
                    <span className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#1E5B3A] hover:bg-[#17462C] text-white border-2 border-white shadow-[0_8px_18px_-5px_rgba(30,91,58,0.5)] flex items-center justify-center shrink-0 transition-transform group-hover:scale-105">
                      <Phone className="w-4 h-4" />
                    </span>
                  </a>
                ) : (
                  <button
                    type="button"
                    role="menuitem"
                    data-testid="contact-item-phone"
                    aria-expanded={phonePopupOpen}
                    aria-label={`Gọi điện ${CONTACT_CONFIG.phoneNumber}`}
                    onClick={() => {
                      setPhoneCopied(false);
                      setPhonePopupOpen((prev) => !prev);
                    }}
                    className="group flex items-center gap-2 cursor-pointer focus:outline-none"
                  >
                    <span className="px-2.5 py-1 rounded-full bg-[#FFFDF9] border border-[#EADFCC] text-[#2B2118] text-[11px] font-extrabold shadow-sm whitespace-nowrap group-hover:bg-[#FFF9F0] transition-colors">
                      Gọi điện
                    </span>
                    <span className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#1E5B3A] hover:bg-[#17462C] text-white border-2 border-white shadow-[0_8px_18px_-5px_rgba(30,91,58,0.5)] flex items-center justify-center shrink-0 transition-transform group-hover:scale-105">
                      <Phone className="w-4 h-4" />
                    </span>
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Bottom Circular Button with Mini Goat Avatar + Red Due Badge (toggles Contact Menu) */}
        <button
          type="button"
          data-testid="floating-contact-toggle"
          aria-expanded={contactMenuOpen}
          aria-label={contactMenuOpen ? 'Đóng menu liên hệ' : 'Mở menu liên hệ'}
          onClick={handleToggleContactMenu}
          className={`relative w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-white border shadow-[0_8px_22px_-6px_rgba(43,33,24,0.22)] hover:scale-105 transition-all flex items-center justify-center cursor-pointer ${
            contactMenuOpen
              ? 'border-[#1E5B3A] ring-2 ring-[#E3F2DC]'
              : 'border-[#EADFCC]'
          }`}
        >
          {!miniImgFailed ? (
            <img
              src={GOAT_LOGO_SRC}
              alt="Dê An An"
              referrerPolicy="no-referrer"
              onError={() => setMiniImgFailed(true)}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full object-cover"
            />
          ) : (
            <MessageCircle className="w-5 h-5 text-[#C8282E]" />
          )}
          <span
            data-testid="floating-goat-due-badge"
            className="absolute -top-1 -right-0.5 min-w-[18px] h-[18px] sm:min-w-[19px] sm:h-[19px] px-1 rounded-full bg-[#C8282E] text-white font-mono-num text-[10px] font-bold flex items-center justify-center border-2 border-white"
          >
            {badgeText}
          </span>
        </button>
      </div>
    </div>
  );
};
