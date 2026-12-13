import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  Bell,
  BookOpen,
  CheckCheck,
  Crown,
  Flame,
  Gift,
  Inbox,
  LogIn,
  Megaphone,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import {
  formatRelativeTimeVi,
  resolveNotificationLinkTarget,
  type InboxNotificationItem,
  type NotificationIconKind,
  type NotificationLinkTarget,
} from '../utils/notifications';

interface NotificationInboxProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: InboxNotificationItem[];
  isAuthenticated: boolean;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onOpenReminderSettings: () => void;
  onOpenAuth: () => void;
  onNavigateLink: (target: NotificationLinkTarget) => void;
}

function renderNotifIcon(icon: NotificationIconKind) {
  switch (icon) {
    case 'sparkles':
      return <Sparkles className="w-4 h-4" />;
    case 'book':
      return <BookOpen className="w-4 h-4" />;
    case 'flame':
      return <Flame className="w-4 h-4" />;
    case 'crown':
      return <Crown className="w-4 h-4" />;
    case 'gift':
      return <Gift className="w-4 h-4" />;
    case 'megaphone':
      return <Megaphone className="w-4 h-4" />;
    default:
      return <Bell className="w-4 h-4" />;
  }
}

function getNotifIconColors(icon: NotificationIconKind): string {
  switch (icon) {
    case 'flame':
    case 'megaphone':
      return 'bg-[#C8282E]/12 text-[#C8282E] border-[#C8282E]/20';
    case 'crown':
    case 'gift':
      return 'bg-[#F6C453]/30 text-[#8E5B24] border-[#F6C453]/50';
    default:
      return 'bg-[#E3F2DC] text-[#1E5B3A] border-[#C3DFBA]';
  }
}

export const NotificationInbox: React.FC<NotificationInboxProps> = ({
  isOpen,
  onClose,
  notifications,
  isAuthenticated,
  onMarkRead,
  onMarkAllRead,
  onOpenReminderSettings,
  onOpenAuth,
  onNavigateLink,
}) => {
  const [activeTab, setActiveTab] = useState<'unread' | 'all'>('unread');
  const [detailItem, setDetailItem] = useState<InboxNotificationItem | null>(null);
  const [allModalOpen, setAllModalOpen] = useState(false);

  const unreadItems = useMemo(
    () => notifications.filter((n) => !n.isRead),
    [notifications],
  );
  const unreadCount = unreadItems.length;
  const displayedPopoverItems = activeTab === 'unread' ? unreadItems : notifications;

  const handleOpenItem = (item: InboxNotificationItem) => {
    onMarkRead(item.id);
    const target = resolveNotificationLinkTarget(item.link);
    if (target) {
      setAllModalOpen(false);
      setDetailItem(null);
      onClose();
      onNavigateLink(target);
      return;
    }
    setAllModalOpen(false);
    onClose();
    setDetailItem({ ...item, isRead: true });
  };

  return (
    <>
      {isOpen && (
        <div
          role="dialog"
          aria-label="Hộp Thư An An"
          data-testid="notification-inbox-popover"
          className="fixed left-3 right-3 top-[74px] sm:left-auto sm:right-0 sm:top-full sm:mt-2.5 sm:w-[400px] z-50 rounded-3xl bg-[#FFFDF9] border border-[#EADFCC] shadow-[0_24px_60px_-15px_rgba(43,33,24,0.25)] overflow-hidden flex flex-col max-h-[calc(100dvh-5.5rem)]"
        >
          <div aria-hidden="true" className="h-1.5 w-full candy-cane-strip shrink-0" />

          {/* Header */}
          <div className="px-4 py-3 bg-[#FFF9F0] border-b border-[#EADFCC] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <h3 className="font-serif-vn text-sm sm:text-base font-extrabold text-[#2B2118] truncate">
                Hộp Thư An An
              </h3>
              <span
                data-testid="inbox-unread-pill"
                className={`px-2 py-0.5 rounded-full font-mono-num text-[11px] font-bold shrink-0 ${
                  unreadCount > 0
                    ? 'bg-[#C8282E] text-white'
                    : 'bg-[#E3F2DC] text-[#1E5B3A]'
                }`}
              >
                {unreadCount} mới
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                data-testid="inbox-mark-all-read-btn"
                disabled={unreadCount === 0}
                onClick={onMarkAllRead}
                className="min-h-[30px] px-2.5 rounded-full border border-[#EADFCC] bg-white hover:bg-[#E3F2DC] disabled:opacity-45 text-[11px] font-bold text-[#1E5B3A] inline-flex items-center gap-1 cursor-pointer disabled:cursor-default transition-colors"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Đọc hết</span>
              </button>

              <button
                type="button"
                data-testid="inbox-reminder-gear-btn"
                aria-label="Cài đặt thông báo nhắc nhở"
                title="Thông báo nhắc nhở"
                onClick={() => {
                  onClose();
                  onOpenReminderSettings();
                }}
                className="w-8 h-8 rounded-full border border-[#EADFCC] bg-white hover:bg-[#FFF4DF] text-[#2B2118] flex items-center justify-center cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                aria-label="Đóng hộp thư thông báo"
                onClick={onClose}
                className="sm:hidden w-8 h-8 rounded-full border border-[#EADFCC] bg-white hover:bg-[#FFF4DF] text-[#2B2118] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Guest Banner */}
          {!isAuthenticated && (
            <button
              type="button"
              data-testid="inbox-guest-login-banner"
              onClick={() => {
                onClose();
                onOpenAuth();
              }}
              className="w-full px-4 py-2 bg-[#FFF4D6] hover:bg-[#FCE9B8] border-b border-[#EADFCC] text-left flex items-center justify-between gap-2 transition-colors cursor-pointer shrink-0"
            >
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#8E5B24]">
                <LogIn className="w-3.5 h-3.5 shrink-0" />
                <span>Đăng nhập để lưu hộp thư và tiến trình</span>
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-[#8E5B24] shrink-0" />
            </button>
          )}

          {/* 2 Tabs */}
          <div
            role="tablist"
            aria-label="Lọc thông báo"
            className="px-4 py-2 bg-white border-b border-[#EADFCC] grid grid-cols-2 gap-1.5 shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'unread'}
              data-testid="inbox-tab-unread"
              onClick={() => setActiveTab('unread')}
              className={`min-h-[32px] px-3 rounded-full text-xs font-extrabold transition-colors cursor-pointer ${
                activeTab === 'unread'
                  ? 'bg-[#E3F2DC] text-[#1E5B3A]'
                  : 'bg-[#FFF9F0] text-[#6E5F51] hover:bg-[#FFF4DF]'
              }`}
            >
              Chưa đọc ({unreadCount})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'all'}
              data-testid="inbox-tab-all"
              onClick={() => setActiveTab('all')}
              className={`min-h-[32px] px-3 rounded-full text-xs font-extrabold transition-colors cursor-pointer ${
                activeTab === 'all'
                  ? 'bg-[#E3F2DC] text-[#1E5B3A]'
                  : 'bg-[#FFF9F0] text-[#6E5F51] hover:bg-[#FFF4DF]'
              }`}
            >
              Tất cả ({notifications.length})
            </button>
          </div>

          {/* Notification Items List */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2 max-h-[360px]">
            {displayedPopoverItems.length === 0 ? (
              <div
                data-testid="inbox-empty-state"
                className="py-10 px-4 text-center space-y-2"
              >
                <div className="w-11 h-11 rounded-2xl bg-[#FFF9F0] border border-[#EADFCC] text-[#6E5F51] flex items-center justify-center mx-auto">
                  <Inbox className="w-5 h-5" />
                </div>
                <p className="text-sm font-bold text-[#2B2118]">Hộp thư đang trống</p>
                <p className="text-xs text-[#6E5F51]">
                  {activeTab === 'unread'
                    ? 'Bạn đã đọc hết các thông báo hiện tại.'
                    : 'Chưa có thông báo nào trong hộp thư.'}
                </p>
              </div>
            ) : (
              displayedPopoverItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`inbox-item-${item.id}`}
                  onClick={() => handleOpenItem(item)}
                  className={`w-full text-left p-3 rounded-2xl border transition-colors flex items-start gap-3 cursor-pointer ${
                    item.isRead
                      ? 'bg-white border-[#EADFCC] hover:bg-[#FFF9F0]'
                      : 'bg-[#FFF9F0]/90 border-[#F6C453]/70 hover:bg-[#FFF4DF]'
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${getNotifIconColors(
                      item.icon,
                    )}`}
                  >
                    {renderNotifIcon(item.icon)}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-extrabold text-[#2B2118] leading-snug">
                        {item.title}
                      </p>
                      {!item.isRead && (
                        <span
                          aria-label="Chưa đọc"
                          className="w-2 h-2 rounded-full bg-[#C8282E] shrink-0 mt-1"
                        />
                      )}
                    </div>
                    <p className="text-xs text-[#6E5F51] line-clamp-2 leading-relaxed">
                      {item.content}
                    </p>
                    <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px]">
                      <span className="text-[#6E5F51]/85 font-medium">
                        {formatRelativeTimeVi(item.createdAtMs)}
                      </span>
                      <span className="font-bold text-[#1E5B3A]">Xem chi tiết →</span>
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>

          {/* Footer */}
          <div className="px-4 py-2.5 bg-[#FFF9F0] border-t border-[#EADFCC] shrink-0">
            <button
              type="button"
              data-testid="inbox-view-all-btn"
              onClick={() => {
                onClose();
                setAllModalOpen(true);
              }}
              className="w-full min-h-[36px] rounded-full bg-white hover:bg-[#E3F2DC] border border-[#EADFCC] text-xs font-extrabold text-[#1E5B3A] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Xem tất cả thông báo</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {detailItem &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={detailItem.title}
            data-testid="notification-detail-modal"
            className="fixed inset-0 z-50 bg-[#2B2118]/45 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <div className="bg-[#FFFDF9] rounded-3xl border border-[#EADFCC] max-w-lg w-full overflow-hidden shadow-2xl">
              <div aria-hidden="true" className="h-2 w-full candy-cane-strip" />
              <div className="p-6 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${getNotifIconColors(
                        detailItem.icon,
                      )}`}
                    >
                      {renderNotifIcon(detailItem.icon)}
                    </div>
                    <div className="min-w-0">
                      <h2 className="font-serif-vn text-lg font-extrabold text-[#2B2118]">
                        {detailItem.title}
                      </h2>
                      <p className="text-xs text-[#6E5F51]">
                        {formatRelativeTimeVi(detailItem.createdAtMs)}
                        {detailItem.targetAudience === 'vip' ? ' · Thông báo VIP' : ''}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    aria-label="Đóng chi tiết thông báo"
                    onClick={() => setDetailItem(null)}
                    className="w-9 h-9 rounded-full border border-[#EADFCC] bg-white hover:bg-[#FFF9F0] flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <X className="w-4 h-4 text-[#2B2118]" />
                  </button>
                </div>

                <div className="p-4 rounded-2xl bg-white border border-[#EADFCC] text-sm text-[#2B2118] whitespace-pre-line leading-relaxed">
                  {detailItem.content}
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setDetailItem(null)}
                    className="min-h-[38px] px-5 rounded-full bg-[#1E5B3A] hover:bg-[#17462C] text-white text-xs font-bold cursor-pointer"
                  >
                    Đã hiểu
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* All Notifications Modal */}
      {allModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Tất cả thông báo"
            data-testid="notification-all-modal"
            className="fixed inset-0 z-50 bg-[#2B2118]/45 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <div className="bg-[#FFFDF9] rounded-3xl border border-[#EADFCC] max-w-2xl w-full max-h-[85dvh] overflow-hidden flex flex-col shadow-2xl">
              <div aria-hidden="true" className="h-2 w-full candy-cane-strip shrink-0" />
              <div className="px-6 py-4 bg-[#FFF9F0] border-b border-[#EADFCC] flex items-center justify-between gap-3 shrink-0">
                <div>
                  <h2 className="font-serif-vn text-xl font-extrabold text-[#2B2118]">
                    Tất cả thông báo ({notifications.length})
                  </h2>
                  <p className="text-xs text-[#6E5F51]">
                    Cập nhật lộ trình HSK, lịch ôn tập SRS và tin mới từ Dê An An
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={unreadCount === 0}
                    onClick={onMarkAllRead}
                    className="min-h-[34px] px-3 rounded-full border border-[#EADFCC] bg-white hover:bg-[#E3F2DC] disabled:opacity-45 text-xs font-bold text-[#1E5B3A] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    <span>Đọc hết</span>
                  </button>
                  <button
                    type="button"
                    aria-label="Đóng danh sách thông báo"
                    onClick={() => setAllModalOpen(false)}
                    className="w-9 h-9 rounded-full border border-[#EADFCC] bg-white hover:bg-[#FFF4DF] flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4 text-[#2B2118]" />
                  </button>
                </div>
              </div>

              <div className="p-5 space-y-2.5 overflow-y-auto flex-1">
                {notifications.length === 0 ? (
                  <p className="text-sm text-[#6E5F51] text-center py-8">
                    Hộp thư đang trống.
                  </p>
                ) : (
                  notifications.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleOpenItem(item)}
                      className={`w-full text-left p-4 rounded-2xl border transition-colors flex items-start gap-3 cursor-pointer ${
                        item.isRead
                          ? 'bg-white border-[#EADFCC] hover:bg-[#FFF9F0]'
                          : 'bg-[#FFF9F0] border-[#F6C453]/70 hover:bg-[#FFF4DF]'
                      }`}
                    >
                      <div
                        className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${getNotifIconColors(
                          item.icon,
                        )}`}
                      >
                        {renderNotifIcon(item.icon)}
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-extrabold text-[#2B2118]">{item.title}</p>
                          {!item.isRead && (
                            <span className="w-2.5 h-2.5 rounded-full bg-[#C8282E] shrink-0 mt-1" />
                          )}
                        </div>
                        <p className="text-xs text-[#6E5F51] line-clamp-2">{item.content}</p>
                        <div className="flex items-center justify-between text-[11px] pt-0.5">
                          <span className="text-[#6E5F51]/85">
                            {formatRelativeTimeVi(item.createdAtMs)}
                          </span>
                          <span className="font-bold text-[#1E5B3A]">Xem chi tiết →</span>
                        </div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
};
