import React, { useState } from 'react';
import { BellRing, CheckCircle2, Clock, ShieldAlert, Sparkles, X } from 'lucide-react';
import { ScrollCard } from './XianxiaDecor';
import type { NotificationPermissionState, StudyReminderPayload } from '../utils/studyReminder';

interface StudyReminderFloatingPromptProps {
  showPermissionPrompt: boolean;
  permission: NotificationPermissionState;
  reminderTime: string;
  dueCount: number;
  activeReminderToast: StudyReminderPayload | null;
  onRequestPermission: () => Promise<NotificationPermissionState>;
  onDismissPrompt: () => void;
  onOpenSettings: () => void;
  onDismissToast: () => void;
  onNavigateFromToast: (targetTab: 'learn' | 'review') => void;
}

export const StudyReminderFloatingPrompt: React.FC<StudyReminderFloatingPromptProps> = ({
  showPermissionPrompt,
  permission,
  reminderTime,
  dueCount,
  activeReminderToast,
  onRequestPermission,
  onDismissPrompt,
  onOpenSettings,
  onDismissToast,
  onNavigateFromToast,
}) => {
  const [requesting, setRequesting] = useState(false);
  const [feedbackState, setFeedbackState] = useState<'idle' | 'granted' | 'denied'>('idle');

  const handleAllowClick = async () => {
    setRequesting(true);
    try {
      const next = await onRequestPermission();
      if (next === 'granted') {
        setFeedbackState('granted');
      } else if (next === 'denied') {
        setFeedbackState('denied');
      }
    } finally {
      setRequesting(false);
    }
  };

  return (
    <>
      {activeReminderToast && (
        <div
          data-testid="study-reminder-floating-toast"
          role="status"
          aria-live="polite"
          className="fixed top-16 left-3 right-3 sm:left-auto sm:right-5 z-[60] mx-auto sm:mx-0 w-auto max-w-[336px] sm:w-[376px] sm:max-w-[376px]"
        >
          <ScrollCard className="bg-[#FFFFFF]/98 text-[#2B2118] border-2 border-[#EADFCC] rounded-2xl p-3.5 sm:p-4 shadow-[0_20px_48px_-12px_rgba(0,0,0,0.8)] space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-[#C8282E]/12 text-[#C8282E] flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4" />
                </div>
                <p className="font-serif-vn text-sm font-bold text-[#2B2118] leading-snug">
                  {activeReminderToast.title}
                </p>
              </div>
              <button
                type="button"
                onClick={onDismissToast}
                aria-label="Đóng nhắc nhở"
                className="p-1.5 rounded-lg text-[#6E5F51] hover:bg-[#EADFCC] shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#4a3b2c] leading-relaxed">{activeReminderToast.body}</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigateFromToast(activeReminderToast.targetTab)}
                className="flex-1 min-h-[38px] px-3 rounded-xl bg-[#C8282E] border border-[#EADFCC]/65 text-[#FFFFFF] text-xs font-semibold hover:bg-[#A91E23] transition-colors cursor-pointer"
              >
                {activeReminderToast.targetTab === 'review' ? 'Vào Ôn hôm nay' : 'Vào học ngay'}
              </button>
              <button
                type="button"
                onClick={onDismissToast}
                className="min-h-[38px] px-3 rounded-xl border border-[#EADFCC]/75 bg-[#FFF9F0] text-xs font-semibold text-[#4a3b2c] hover:bg-[#EADFCC] transition-colors cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </ScrollCard>
        </div>
      )}

      {(showPermissionPrompt || feedbackState !== 'idle') && (
        <div
          data-testid="notification-floating-prompt"
          role="region"
          aria-label="Yêu cầu quyền thông báo nhắc nhở học tập"
          className="fixed bottom-20 md:bottom-5 left-3 right-3 sm:left-auto sm:right-5 z-40 mx-auto sm:mx-0 w-auto max-w-[336px] sm:w-[376px] sm:max-w-[376px]"
        >
          <ScrollCard className="bg-[#FFFFFF]/96 text-[#2B2118] border-2 border-[#EADFCC] rounded-2xl p-3.5 sm:p-4 shadow-[0_20px_48px_-12px_rgba(0,0,0,0.75)] space-y-2.5 sm:space-y-3">
            {feedbackState === 'granted' ? (
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-[#2d6e5d]/15 text-[#2d6e5d] flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-serif-vn text-sm font-bold text-[#2B2118]">
                        Đã bật thông báo nhắc nhở!
                      </p>
                      <p className="text-[11px] text-[#4a3b2c]">
                        Hằng ngày lúc <span className="font-mono-num font-semibold">{reminderTime}</span> sẽ nhắc học &amp; ôn tập.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFeedbackState('idle')}
                    aria-label="Đóng thông báo"
                    className="p-1.5 rounded-lg text-[#6E5F51] hover:bg-[#EADFCC] shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setFeedbackState('idle');
                      onOpenSettings();
                    }}
                    className="flex-1 min-h-[36px] px-3 rounded-xl border border-[#EADFCC]/75 bg-[#FFF9F0] text-xs font-semibold text-[#2B2118] hover:bg-[#EADFCC] transition-colors flex items-center justify-center gap-1.5"
                  >
                    <Clock className="w-3.5 h-3.5 text-[#C8282E]" />
                    <span>Đổi giờ nhắc</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFeedbackState('idle')}
                    className="min-h-[36px] px-3.5 rounded-xl bg-[#2d6e5d] text-[#FFFFFF] text-xs font-semibold hover:bg-[#24594b] transition-colors"
                  >
                    Xong
                  </button>
                </div>
              </div>
            ) : feedbackState === 'denied' || permission === 'denied' ? (
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-[#C8282E]/12 text-[#C8282E] flex items-center justify-center shrink-0 mt-0.5">
                      <ShieldAlert className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-serif-vn text-sm font-bold text-[#C8282E]">
                        Trình duyệt đang chặn thông báo
                      </p>
                      <p className="text-[11px] text-[#4a3b2c] leading-relaxed">
                        Hãy nhấn biểu tượng ổ khóa trên thanh địa chỉ trình duyệt và chuyển mục <strong>Thông báo</strong> sang <strong>Cho phép</strong>.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setFeedbackState('idle');
                      onDismissPrompt();
                    }}
                    aria-label="Đóng hướng dẫn thông báo"
                    className="p-1.5 rounded-lg text-[#6E5F51] hover:bg-[#EADFCC] shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setFeedbackState('idle');
                    onDismissPrompt();
                  }}
                  className="w-full min-h-[36px] px-3 rounded-xl border border-[#EADFCC]/75 bg-[#FFF9F0] text-xs font-semibold text-[#2B2118] hover:bg-[#EADFCC] transition-colors"
                >
                  Đã hiểu
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-[#C8282E] text-white flex items-center justify-center shrink-0">
                      <BellRing className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-serif-vn text-sm sm:text-[15px] font-bold text-[#2B2118] leading-tight">
                        Bật thông báo nhắc học &amp; ôn tập
                      </p>
                      <p className="text-[11px] text-[#1E5B3A] font-medium">
                        Nhận thông báo trực tiếp trên thiết bị
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onDismissPrompt}
                    aria-label="Đóng lời mời bật thông báo"
                    className="p-1.5 rounded-lg text-[#6E5F51] hover:bg-[#EADFCC] hover:text-[#2B2118] transition-colors shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-xs text-[#4a3b2c] leading-relaxed">
                  Cho phép gửi thông báo trên máy để nhắc bạn giữ chuỗi ngày học hằng ngày và ôn từ đến hạn SRS
                  {dueCount > 0 ? ` (đang có ${dueCount} từ cần ôn)` : ''}.
                </p>

                <div className="flex items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    disabled={requesting}
                    onClick={handleAllowClick}
                    className="flex-1 min-h-[38px] sm:min-h-[40px] px-3 rounded-xl bg-[#C8282E] border border-[#EADFCC]/65 text-[#FFFFFF] text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#A91E23] transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    <BellRing className="w-3.5 h-3.5 text-[#f3d98b]" />
                    <span>{requesting ? 'Đang xin quyền...' : 'Cho phép thông báo'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={requesting}
                    onClick={onDismissPrompt}
                    className="min-h-[38px] sm:min-h-[40px] px-3 rounded-xl border border-[#EADFCC]/75 bg-[#FFF9F0] text-xs font-semibold text-[#4a3b2c] hover:bg-[#EADFCC] transition-colors cursor-pointer"
                  >
                    Để sau
                  </button>
                </div>
              </>
            )}
          </ScrollCard>
        </div>
      )}
    </>
  );
};
