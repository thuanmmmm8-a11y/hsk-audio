import React, { useState } from 'react';
import { Bell, BellOff, BellRing, CheckCircle2, Clock, Send, ShieldAlert, X } from 'lucide-react';
import { ScrollCard } from './XianxiaDecor';
import {
  formatNotificationTestFeedback,
  normalizeReminderTime,
  type DispatchNotificationResult,
  type NotificationPermissionState,
  type ReminderSettings,
} from '../utils/studyReminder';
import { isAppleMobileBrowserWithoutPush } from '../utils/notificationBridge';

export interface SendTestNotificationOutcome {
  result: DispatchNotificationResult;
  permission: NotificationPermissionState;
}

interface ReminderSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  permission: NotificationPermissionState;
  settings: ReminderSettings;
  dueCount: number;
  onRequestPermission: (options?: {
    suppressWelcome?: boolean;
  }) => Promise<NotificationPermissionState>;
  onUpdateSettings: (next: Partial<ReminderSettings>) => void;
  onSendTestNotification: () => Promise<SendTestNotificationOutcome>;
}

const PRESET_TIMES = ['08:00', '12:30', '20:00', '21:30'];

export const ReminderSettingsModal: React.FC<ReminderSettingsModalProps> = ({
  isOpen,
  onClose,
  permission,
  settings,
  dueCount,
  onRequestPermission,
  onUpdateSettings,
  onSendTestNotification,
}) => {
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [statusTone, setStatusTone] = useState<'success' | 'warning'>('success');

  if (!isOpen) return null;

  const isIosTabUnsupported = isAppleMobileBrowserWithoutPush();

  const handleRequestPermission = async () => {
    setBusy(true);
    setStatusMessage('');
    try {
      const result = await onRequestPermission();
      if (result === 'granted') {
        setStatusTone('success');
        setStatusMessage('Đã cấp quyền thông báo trên thiết bị thành công!');
      } else if (result === 'denied') {
        setStatusTone('warning');
        setStatusMessage('Trình duyệt đã chặn thông báo. Hãy bật lại trong cài đặt trang web.');
      } else if (result === 'unsupported') {
        setStatusTone('warning');
        setStatusMessage('Trình duyệt hiện tại không hỗ trợ thông báo đẩy.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleTest = async () => {
    setBusy(true);
    setStatusMessage('');
    try {
      if (permission === 'default') {
        await onRequestPermission({ suppressWelcome: true });
      }
      const outcome = await onSendTestNotification();
      setStatusTone(outcome.result.nativeShown ? 'success' : 'warning');
      setStatusMessage(formatNotificationTestFeedback(outcome.result, outcome.permission));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#070d0d]/65 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Cài đặt thông báo nhắc nhở học tập"
    >
      <ScrollCard className="w-full max-w-[336px] sm:max-w-md bg-[#FFFFFF]/96 text-[#2B2118] rounded-2xl border-2 border-[#EADFCC] p-4 sm:p-6 max-h-[82dvh] sm:max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="flex items-center justify-between gap-3 pb-3 sm:pb-4 border-b border-[#EADFCC]/40">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#C8282E] text-white flex items-center justify-center shrink-0">
              <Bell className="w-4 h-4" />
            </div>
            <h2 className="font-serif-vn text-base sm:text-lg font-bold text-[#2B2118] truncate">
              Thông báo nhắc nhở
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cài đặt thông báo"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#6E5F51] hover:bg-[#EADFCC] hover:text-[#2B2118] transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="pt-3.5 sm:pt-5 space-y-3.5 sm:space-y-4">
          {/* Permission status card */}
          <div className="p-3 sm:p-3.5 rounded-xl bg-[#FFF9F0] border border-[#EADFCC]/60 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#4a3b2c]">Quyền trên thiết bị</span>
              {permission === 'granted' ? (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#2d6e5d]">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Đã cho phép
                </span>
              ) : permission === 'denied' ? (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#C8282E]">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  Đang bị chặn
                </span>
              ) : permission === 'unsupported' ? (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#6b5640]">
                  <BellOff className="w-3.5 h-3.5" />
                  Chưa hỗ trợ
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#C8282E]">
                  <Bell className="w-3.5 h-3.5" />
                  Chưa cấp quyền
                </span>
              )}
            </div>

            {permission === 'default' && (
              <button
                type="button"
                disabled={busy}
                onClick={handleRequestPermission}
                className="w-full min-h-[40px] px-3.5 py-2 rounded-xl bg-[#C8282E] border border-[#EADFCC]/65 text-[#FFFFFF] text-xs font-semibold flex items-center justify-center gap-2 hover:bg-[#A91E23] transition-colors disabled:opacity-60 cursor-pointer"
              >
                <BellRing className="w-4 h-4 text-[#f3d98b]" />
                <span>Cho phép thông báo trên máy này</span>
              </button>
            )}

            {permission === 'denied' && (
              <p className="text-[11px] text-[#6E5F51] leading-relaxed">
                Trình duyệt đang chặn thông báo từ trang này. Hãy nhấn vào biểu tượng ổ khóa cạnh thanh địa chỉ, chọn <strong>Thông báo → Cho phép</strong> rồi tải lại trang.
              </p>
            )}

            {permission === 'unsupported' && (
              <p className="text-[11px] text-[#6E5F51] leading-relaxed">
                {isIosTabUnsupported
                  ? 'Trên iPhone/iPad, hãy mở menu Chia sẻ → "Thêm vào Màn hình chính", sau đó mở ứng dụng từ màn hình chính để bật thông báo.'
                  : 'Trình duyệt này chưa hỗ trợ thông báo hệ thống.'}
              </p>
            )}
          </div>

          {/* Toggle reminders */}
          <div className="flex items-center justify-between gap-3 p-3 sm:p-3.5 rounded-xl bg-[#FFF9F0] border border-[#EADFCC]/50">
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-semibold text-[#2B2118]">
                Nhắc học &amp; ôn tập mỗi ngày
              </p>
              <p className="text-[11px] text-[#6E5F51]">
                {dueCount > 0
                  ? `Hiện có ${dueCount} từ đến hạn ôn tập SRS`
                  : 'Nhắc giữ chuỗi ngày học và ôn bài mới'}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.enabled}
              onClick={() => onUpdateSettings({ enabled: !settings.enabled })}
              className={`min-h-[34px] px-3 rounded-xl text-xs font-bold border transition-colors shrink-0 cursor-pointer ${
                settings.enabled
                  ? 'bg-[#2d6e5d] text-[#FFFFFF] border-[#2d6e5d]'
                  : 'bg-[#EADFCC] text-[#6E5F51] border-[#EADFCC]/60'
              }`}
            >
              {settings.enabled ? 'Đang bật' : 'Đã tắt'}
            </button>
          </div>

          {/* Preferred time */}
          <div className="p-3 sm:p-3.5 rounded-xl bg-[#FFF9F0] border border-[#EADFCC]/50 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="reminder-time-input" className="text-xs sm:text-sm font-semibold text-[#2B2118] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#C8282E]" />
                <span>Khung giờ nhắc hằng ngày</span>
              </label>
              <input
                id="reminder-time-input"
                type="time"
                value={settings.reminderTime}
                onChange={(e) =>
                  onUpdateSettings({ reminderTime: normalizeReminderTime(e.target.value) })
                }
                className="min-h-[36px] px-2.5 rounded-lg bg-white border border-[#EADFCC]/70 font-mono-num text-xs font-semibold text-[#2B2118]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {PRESET_TIMES.map((preset) => {
                const active = settings.reminderTime === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onUpdateSettings({ reminderTime: preset })}
                    className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-mono-num font-semibold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#C8282E] text-[#FFFFFF] border-[#EADFCC]'
                        : 'bg-[#EADFCC]/70 text-[#4a3b2c] border-[#EADFCC]/45 hover:bg-[#EADFCC]'
                    }`}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>
          </div>

          {statusMessage && (
            <p
              role="status"
              data-testid="reminder-test-status"
              className={`text-xs font-medium rounded-xl p-2.5 border ${
                statusTone === 'success'
                  ? 'text-[#184a3d] bg-[#2d6e5d]/12 border-[#2d6e5d]/35'
                  : 'text-[#6e241b] bg-[#C8282E]/10 border-[#C8282E]/35'
              }`}
            >
              {statusMessage}
            </p>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              disabled={busy}
              data-testid="send-test-notification-btn"
              onClick={handleTest}
              className="flex-1 min-h-[40px] px-3 rounded-xl border border-[#EADFCC]/80 bg-[#FFF9F0] text-xs font-semibold text-[#2B2118] hover:bg-[#EADFCC] transition-colors flex items-center justify-center gap-1.5 disabled:opacity-60 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5 text-[#C8282E]" />
              <span>{busy ? 'Đang gửi...' : 'Gửi thông báo thử'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 min-h-[40px] rounded-xl bg-[#C8282E] border border-[#EADFCC]/65 text-[#FFFFFF] text-xs font-semibold hover:bg-[#A91E23] transition-colors cursor-pointer"
            >
              Lưu &amp; Đóng
            </button>
          </div>
        </div>
      </ScrollCard>
    </div>
  );
};
