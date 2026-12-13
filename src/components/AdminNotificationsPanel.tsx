import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  BookOpen,
  CalendarClock,
  Crown,
  Edit3,
  Flame,
  Gift,
  Megaphone,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  adminDeleteNotification,
  adminSaveNotification,
  fetchAdminNotifications,
} from '../services/firestoreService';
import {
  formatRelativeTimeVi,
  sanitizeInternalNotificationLink,
  type AppNotification,
  type NotificationAudience,
  type NotificationIconKind,
} from '../utils/notifications';

interface AdminNotificationsPanelProps {
  adminUid: string;
  onNotificationsChanged?: () => Promise<void> | void;
  onNotify: (msg: string, isError?: boolean) => void;
}

const ICON_OPTIONS: ReadonlyArray<{
  value: NotificationIconKind;
  label: string;
  render: (cls: string) => React.ReactNode;
}> = [
  { value: 'megaphone', label: 'Thông báo chung', render: (c) => <Megaphone className={c} /> },
  { value: 'sparkles', label: 'Tính năng mới', render: (c) => <Sparkles className={c} /> },
  { value: 'book', label: 'Bài học / Tài liệu', render: (c) => <BookOpen className={c} /> },
  { value: 'flame', label: 'Nhắc ôn / Chuỗi học', render: (c) => <Flame className={c} /> },
  { value: 'gift', label: 'Sự kiện / Quà tặng', render: (c) => <Gift className={c} /> },
  { value: 'crown', label: 'Ưu đãi VIP', render: (c) => <Crown className={c} /> },
  { value: 'bell', label: 'Chuông nhắc nhở', render: (c) => <Bell className={c} /> },
];

const INTERNAL_LINK_PRESETS: ReadonlyArray<{ value: string; label: string }> = [
  { value: '', label: 'Không gắn liên kết (chỉ mở chi tiết)' },
  { value: 'learn', label: 'Trang Bài học theo cấp HSK (learn)' },
  { value: 'review', label: 'Ôn tập từ vựng SRS (review)' },
  { value: 'practice', label: 'Trung tâm Luyện 4 kỹ năng (practice)' },
  { value: 'stories', label: 'Kho Truyện HSK có Audio (stories)' },
  { value: 'games', label: 'Kho Game tương tác HSK (games)' },
  { value: 'mistakes', label: 'Sổ từ hay sai (mistakes)' },
  { value: 'progress', label: 'Hội & Tiến độ học tập (progress)' },
  { value: 'vip', label: 'Đặc quyền Thành viên VIP (vip)' },
];

function renderNotificationIcon(kind: NotificationIconKind, className: string): React.ReactNode {
  const matched = ICON_OPTIONS.find((item) => item.value === kind);
  return matched ? matched.render(className) : <Bell className={className} />;
}

function toDateInputValue(epochMs: number | null): string {
  if (!epochMs || !Number.isFinite(epochMs)) return '';
  const d = new Date(epochMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function fromDateInputEndOfDay(dateStr: string): number | null {
  const clean = dateStr.trim();
  if (!clean) return null;
  const parts = clean.split('-').map((p) => Number(p));
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
  const d = new Date(parts[0], parts[1] - 1, parts[2], 23, 59, 59, 999);
  return Number.isNaN(d.getTime()) ? null : d.getTime();
}

export const AdminNotificationsPanel: React.FC<AdminNotificationsPanelProps> = ({
  adminUid,
  onNotificationsChanged,
  onNotify,
}) => {
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [icon, setIcon] = useState<NotificationIconKind>('megaphone');
  const [link, setLink] = useState('');
  const [targetAudience, setTargetAudience] = useState<NotificationAudience>('all');
  const [expiresDate, setExpiresDate] = useState('');

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchAdminNotifications();
      setItems(list);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Không thể tải danh sách thông báo.',
        true,
      );
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setContent('');
    setIcon('megaphone');
    setLink('');
    setTargetAudience('all');
    setExpiresDate('');
  };

  const startEdit = (item: AppNotification) => {
    setEditingId(item.id);
    setTitle(item.title);
    setContent(item.content);
    setIcon(item.icon);
    setLink(item.link);
    setTargetAudience(item.targetAudience);
    setExpiresDate(toDateInputValue(item.expiresAtMs));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) {
      onNotify('Vui lòng nhập đầy đủ tiêu đề và nội dung thông báo.', true);
      return;
    }

    setBusy(true);
    try {
      const isNew = editingId === null;
      const docId = editingId || `notif_${Date.now().toString(36)}`;
      await adminSaveNotification(
        {
          id: docId,
          title: title.trim(),
          content: content.trim(),
          icon,
          link: sanitizeInternalNotificationLink(link),
          targetAudience,
          expiresAtMs: fromDateInputEndOfDay(expiresDate),
        },
        adminUid,
        isNew,
      );
      resetForm();
      await loadNotifications();
      await onNotificationsChanged?.();
      onNotify(isNew ? 'Đã phát hành thông báo mới.' : 'Đã cập nhật thông báo.', false);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Lỗi khi lưu thông báo.', true);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (item: AppNotification) => {
    setBusy(true);
    try {
      await adminDeleteNotification(item.id);
      if (editingId === item.id) {
        resetForm();
      }
      await loadNotifications();
      await onNotificationsChanged?.();
      onNotify(`Đã xóa thông báo "${item.title}".`, false);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không thể xóa thông báo.', true);
    } finally {
      setBusy(false);
    }
  };

  const nowMs = Date.now();

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5" data-testid="admin-notifications-panel">
      {/* Left: Compose / Edit Form + Live Preview */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-6 rounded-3xl bg-white border border-[#EADFCC] p-5 space-y-4 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EADFCC]">
          <div>
            <h3 className="font-serif-vn text-lg font-extrabold text-[#2B2118]">
              {editingId ? 'Chỉnh sửa thông báo' : 'Soạn thông báo mới'}
            </h3>
            <p className="text-xs text-[#6E5F51] mt-0.5">
              Thông báo xuất bản sẽ hiển thị ngay trong Hộp Thư An An trên thanh đầu trang.
            </p>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="min-h-[34px] px-3 rounded-full border border-[#EADFCC] bg-[#FFF9F0] text-xs font-bold text-[#2B2118] cursor-pointer"
            >
              Tạo mới
            </button>
          )}
        </div>

        <div>
          <label htmlFor="notif-title-input" className="block text-xs font-bold text-[#2B2118] mb-1">
            Tiêu đề thông báo
          </label>
          <input
            id="notif-title-input"
            type="text"
            required
            maxLength={160}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ví dụ: Ra mắt bộ đề HSK 4 cập nhật mới nhất!"
            className="w-full min-h-[42px] px-3.5 rounded-2xl border border-[#EADFCC] bg-[#FFFDF9] text-sm text-[#2B2118] focus:outline-none focus:border-[#1E5B3A]"
          />
        </div>

        <div>
          <label htmlFor="notif-content-input" className="block text-xs font-bold text-[#2B2118] mb-1">
            Nội dung chi tiết
          </label>
          <textarea
            id="notif-content-input"
            required
            rows={4}
            maxLength={2000}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Nhập thông tin hướng dẫn, tin tức HSK hoặc lời nhắc gửi tới học viên..."
            className="w-full p-3.5 rounded-2xl border border-[#EADFCC] bg-[#FFFDF9] text-sm text-[#2B2118] focus:outline-none focus:border-[#1E5B3A]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="notif-icon-select" className="block text-xs font-bold text-[#2B2118] mb-1">
              Biểu tượng hiển thị
            </label>
            <select
              id="notif-icon-select"
              value={icon}
              onChange={(e) => setIcon(e.target.value as NotificationIconKind)}
              className="w-full min-h-[40px] px-3 rounded-xl border border-[#EADFCC] bg-white text-xs font-semibold text-[#2B2118]"
            >
              {ICON_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="notif-audience-select" className="block text-xs font-bold text-[#2B2118] mb-1">
              Đối tượng nhận
            </label>
            <select
              id="notif-audience-select"
              value={targetAudience}
              onChange={(e) => setTargetAudience(e.target.value as NotificationAudience)}
              className="w-full min-h-[40px] px-3 rounded-xl border border-[#EADFCC] bg-white text-xs font-semibold text-[#2B2118]"
            >
              <option value="all">Tất cả học viên</option>
              <option value="vip">Chỉ thành viên VIP</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="notif-link-preset" className="block text-xs font-bold text-[#2B2118] mb-1">
              Đích điều hướng khi bấm
            </label>
            <select
              id="notif-link-preset"
              value={
                INTERNAL_LINK_PRESETS.some((p) => p.value === link) ? link : '__custom__'
              }
              onChange={(e) => {
                if (e.target.value !== '__custom__') {
                  setLink(e.target.value);
                }
              }}
              className="w-full min-h-[40px] px-3 rounded-xl border border-[#EADFCC] bg-white text-xs font-semibold text-[#2B2118]"
            >
              {INTERNAL_LINK_PRESETS.map((p) => (
                <option key={p.value || 'none'} value={p.value}>
                  {p.label}
                </option>
              ))}
              {!INTERNAL_LINK_PRESETS.some((p) => p.value === link) && (
                <option value="__custom__">Tùy chỉnh: {link}</option>
              )}
            </select>
          </div>

          <div>
            <label htmlFor="notif-expires-input" className="block text-xs font-bold text-[#2B2118] mb-1">
              Ngày hết hạn (không bắt buộc)
            </label>
            <input
              id="notif-expires-input"
              type="date"
              value={expiresDate}
              onChange={(e) => setExpiresDate(e.target.value)}
              className="w-full min-h-[40px] px-3 rounded-xl border border-[#EADFCC] bg-white text-xs text-[#2B2118]"
            />
          </div>
        </div>

        {/* Live Card Preview */}
        <div className="space-y-1.5 pt-2 border-t border-[#EADFCC]">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#6E5F51]">
            Xem trước trong Hộp Thư An An
          </p>
          <div className="p-3.5 rounded-2xl border border-[#EADFCC] bg-[#FFFDF9] flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#FFF3E0] border border-[#EADFCC] text-[#C8282E] flex items-center justify-center shrink-0">
              {renderNotificationIcon(icon, 'w-5 h-5')}
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-extrabold text-[#2B2118] leading-snug">
                  {title.trim() || 'Tiêu đề thông báo sẽ hiện ở đây'}
                </p>
                <span className="w-2 h-2 rounded-full bg-[#C8282E] mt-1.5 shrink-0" />
              </div>
              <p className="text-xs text-[#6E5F51] line-clamp-2 leading-relaxed">
                {content.trim() || 'Nội dung tóm tắt tối đa 2 dòng trong danh sách hộp thư...'}
              </p>
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <span className="text-[11px] text-[#6E5F51]">
                  Vừa xong
                  {targetAudience === 'vip' && (
                    <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-[#F6C453]/35 text-[#8E5B24] font-bold text-[10px]">
                      VIP
                    </span>
                  )}
                </span>
                <span className="text-[11px] font-bold text-[#1E5B3A]">Xem chi tiết →</span>
              </div>
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={busy}
          data-testid="admin-notif-submit-btn"
          className="w-full min-h-[44px] px-5 rounded-full bg-[#C8282E] hover:bg-[#A91E23] text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
        >
          <Plus className="w-4 h-4" />
          <span>
            {busy
              ? 'Đang lưu...'
              : editingId
                ? 'Lưu cập nhật thông báo'
                : 'Đăng thông báo ngay'}
          </span>
        </button>
      </form>

      {/* Right: Existing Notifications List */}
      <div className="lg:col-span-6 rounded-3xl bg-white border border-[#EADFCC] p-5 space-y-4 shadow-xs">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EADFCC]">
          <div>
            <h3 className="font-serif-vn text-lg font-extrabold text-[#2B2118]">
              Thông báo đã đăng ({items.length})
            </h3>
            <p className="text-xs text-[#6E5F51] mt-0.5">
              Quản lý toàn bộ thông báo hệ thống lưu trên Firestore.
            </p>
          </div>
        </div>

        {loading ? (
          <p className="text-xs text-[#6E5F51] py-8 text-center">
            Đang tải danh sách thông báo...
          </p>
        ) : items.length === 0 ? (
          <div className="p-6 rounded-2xl bg-[#FFFDF9] border border-[#EADFCC] text-center space-y-1.5">
            <p className="text-sm font-bold text-[#2B2118]">Chưa có thông báo tùy chỉnh nào</p>
            <p className="text-xs text-[#6E5F51]">
              Hãy soạn thông báo đầu tiên ở cột bên trái để gửi đến học viên.
            </p>
          </div>
        ) : (
          <div className="space-y-3 max-h-[640px] overflow-y-auto pr-1">
            {items.map((item) => {
              const expired = item.expiresAtMs !== null && item.expiresAtMs <= nowMs;
              return (
                <div
                  key={item.id}
                  className="p-4 rounded-2xl border border-[#EADFCC] bg-[#FFFDF9] space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-[#FFF3E0] border border-[#EADFCC] text-[#C8282E] flex items-center justify-center shrink-0">
                        {renderNotificationIcon(item.icon, 'w-4 h-4')}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold text-[#2B2118] leading-snug">
                          {item.title}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          <span className="text-[11px] text-[#6E5F51]">
                            {formatRelativeTimeVi(item.createdAtMs, nowMs)}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                              item.targetAudience === 'vip'
                                ? 'bg-[#F6C453]/35 text-[#8E5B24]'
                                : 'bg-[#E3F2DC] text-[#1E5B3A]'
                            }`}
                          >
                            {item.targetAudience === 'vip' ? 'Chỉ VIP' : 'Mọi học viên'}
                          </span>
                          {expired && (
                            <span className="px-2 py-0.5 rounded-full bg-[#FCE8EC] text-[#C8282E] text-[10px] font-extrabold">
                              Đã hết hạn
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-[#6E5F51] line-clamp-2">{item.content}</p>

                  {item.expiresAtMs && (
                    <p className="text-[11px] text-[#6E5F51] inline-flex items-center gap-1">
                      <CalendarClock className="w-3.5 h-3.5 text-[#1E5B3A]" />
                      <span>
                        Hết hạn: {new Date(item.expiresAtMs).toLocaleDateString('vi-VN')}
                      </span>
                    </p>
                  )}

                  <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-[#EADFCC]/70">
                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      className="min-h-[34px] px-3 rounded-full border border-[#EADFCC] bg-white hover:bg-[#FFF3E0] text-xs font-bold text-[#2B2118] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Sửa</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleDelete(item)}
                      className="min-h-[34px] px-3 rounded-full border border-[#C8282E]/30 bg-[#FCE8EC] hover:bg-[#f9d5dc] text-xs font-bold text-[#C8282E] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Xóa</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
