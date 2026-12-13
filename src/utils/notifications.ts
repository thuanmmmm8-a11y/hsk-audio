export type NotificationIconKind =
  | 'bell'
  | 'sparkles'
  | 'book'
  | 'flame'
  | 'crown'
  | 'gift'
  | 'megaphone';

export type NotificationAudience = 'all' | 'vip';

export type NotificationLinkTarget =
  | ''
  | 'learn'
  | 'review'
  | 'practice'
  | 'stories'
  | 'games'
  | 'mistakes'
  | 'progress'
  | 'vip';

export interface AppNotification {
  id: string;
  title: string;
  content: string;
  icon: NotificationIconKind;
  link: string;
  targetAudience: NotificationAudience;
  expiresAtMs: number | null;
  createdAtMs: number;
  createdBy: string;
  source: 'admin' | 'system_srs' | 'system_welcome';
}

export interface InboxNotificationItem extends AppNotification {
  isRead: boolean;
}

const GUEST_READ_STORAGE_KEY = 'hanngu_read_notifications_v1';

export function formatRelativeTimeVi(createdAtMs: number, nowMs: number = Date.now()): string {
  const diffMs = Math.max(0, nowMs - createdAtMs);
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 60) return 'Vừa xong';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} giờ trước`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays} ngày trước`;
  const diffMonths = Math.floor(diffDays / 30);
  return `${diffMonths} tháng trước`;
}

export function sanitizeInternalNotificationLink(rawLink: string | undefined | null): string {
  const trimmed = String(rawLink || '').trim();
  if (!trimmed) return '';
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('vbscript:')
  ) {
    return '';
  }
  return trimmed.slice(0, 200);
}

export function resolveNotificationLinkTarget(rawLink: string): NotificationLinkTarget | null {
  const clean = sanitizeInternalNotificationLink(rawLink).replace(/^\/+/, '').toLowerCase();
  if (!clean) return null;
  if (clean === 'learn' || clean === 'hsk' || clean === 'bai-hoc' || clean === 'home') return 'learn';
  if (clean === 'review' || clean === 'srs' || clean === 'on-tap' || clean === 'on-hom-nay') {
    return 'review';
  }
  if (clean === 'practice' || clean === 'luyen-tap') return 'practice';
  if (clean === 'stories' || clean === 'truyen-hsk' || clean === 'truyen') return 'stories';
  if (clean === 'games' || clean === 'game' || clean === 'tro-choi') return 'games';
  if (clean === 'mistakes' || clean === 'so-tu-sai') return 'mistakes';
  if (clean === 'progress' || clean === 'tien-do' || clean === 'hoi') return 'progress';
  if (clean === 'vip') return 'vip';
  return null;
}

export function buildWelcomeNotification(createdAtMs: number): AppNotification {
  return {
    id: 'sys_welcome_anan',
    title: 'Chào mừng bạn đến với Hán Ngữ HSK 3.0!',
    content:
      'Chúc bạn học tập thật hứng khởi cùng Dê An An. Bạn có thể học bài theo lộ trình HSK 1–9, ôn từ vựng SRS mỗi ngày và thử sức ở Kho Game tương tác.',
    icon: 'sparkles',
    link: 'learn',
    targetAudience: 'all',
    expiresAtMs: null,
    createdAtMs,
    createdBy: 'system',
    source: 'system_welcome',
  };
}

export function buildAutoSrsNotification(params: {
  dueCount: number;
  todayDateKey: string;
  createdAtMs: number;
}): AppNotification | null {
  if (params.dueCount <= 0) return null;
  return {
    id: `sys_srs_${params.todayDateKey}`,
    title: `Có ${params.dueCount} từ đến hạn ôn`,
    content: `Hôm nay có ${params.dueCount} từ vựng đã đến lịch lặp lại ngắt quãng SRS. Dành 3 phút ôn ngay để ghi nhớ sâu và giữ vững chuỗi ngày học nhé!`,
    icon: 'flame',
    link: 'review',
    targetAudience: 'all',
    expiresAtMs: null,
    createdAtMs: params.createdAtMs,
    createdBy: 'system',
    source: 'system_srs',
  };
}

export function buildInboxNotifications(params: {
  adminNotifications: AppNotification[];
  readIds: ReadonlySet<string> | Record<string, boolean>;
  isVip: boolean;
  dueCount: number;
  todayDateKey: string;
  nowMs: number;
  welcomeCreatedAtMs: number;
}): InboxNotificationItem[] {
  const {
    adminNotifications,
    readIds,
    isVip,
    dueCount,
    todayDateKey,
    nowMs,
    welcomeCreatedAtMs,
  } = params;

  const isIdRead = (id: string): boolean =>
    readIds instanceof Set
      ? readIds.has(id)
      : Boolean((readIds as Record<string, boolean>)[id]);

  const visibleAdmin = adminNotifications.filter((n) => {
    if (n.expiresAtMs !== null && n.expiresAtMs <= nowMs) return false;
    if (n.targetAudience === 'vip' && !isVip) return false;
    return true;
  });

  const srsNotif = buildAutoSrsNotification({
    dueCount,
    todayDateKey,
    createdAtMs: nowMs,
  });

  const welcomeNotif = buildWelcomeNotification(welcomeCreatedAtMs);

  const merged: AppNotification[] = [
    ...(srsNotif ? [srsNotif] : []),
    ...visibleAdmin,
    welcomeNotif,
  ];

  merged.sort((a, b) => {
    if (a.source === 'system_srs' && b.source !== 'system_srs') return -1;
    if (b.source === 'system_srs' && a.source !== 'system_srs') return 1;
    return b.createdAtMs - a.createdAtMs;
  });

  return merged.map((n) => ({
    ...n,
    isRead: isIdRead(n.id),
  }));
}

export function loadGuestReadNotificationIds(): Record<string, boolean> {
  if (typeof localStorage === 'undefined') return {};
  try {
    const raw = localStorage.getItem(GUEST_READ_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const out: Record<string, boolean> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (v === true && k) out[k] = true;
    }
    return out;
  } catch {
    return {};
  }
}

export function saveGuestReadNotificationIds(readMap: Record<string, boolean>): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(GUEST_READ_STORAGE_KEY, JSON.stringify(readMap));
  } catch {
    // Ignore storage quota errors
  }
}
