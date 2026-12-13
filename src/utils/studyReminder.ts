export type NotificationPermissionState = 'default' | 'granted' | 'denied' | 'unsupported';

export interface ReminderSettings {
  enabled: boolean;
  reminderTime: string; // HH:mm
  lastPromptDismissedAt: number;
  lastNotifiedDate: string; // YYYY-MM-DD
  lastReviewNotifiedAt: number;
}

export interface StudyReminderPayload {
  kind: 'daily_study' | 'srs_review' | 'welcome' | 'test';
  title: string;
  body: string;
  targetTab: 'learn' | 'review';
  tag: string;
}

export const DEFAULT_REMINDER_TIME = '20:00';
export const PROMPT_SNOOZE_MS = 24 * 60 * 60 * 1000; // 24 hours
export const REVIEW_REMINDER_COOLDOWN_MS = 6 * 60 * 60 * 1000; // 6 hours

export function createDefaultReminderSettings(): ReminderSettings {
  return {
    enabled: true,
    reminderTime: DEFAULT_REMINDER_TIME,
    lastPromptDismissedAt: 0,
    lastNotifiedDate: '',
    lastReviewNotifiedAt: 0,
  };
}

export function normalizeReminderTime(raw: string | undefined | null): string {
  const value = String(raw || '').trim();
  const match = /^(\d{1,2}):(\d{2})$/.exec(value);
  if (!match) return DEFAULT_REMINDER_TIME;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (
    !Number.isInteger(hour) ||
    !Number.isInteger(minute) ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59
  ) {
    return DEFAULT_REMINDER_TIME;
  }
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export function parseReminderTime(timeStr: string): { hour: number; minute: number } {
  const normalized = normalizeReminderTime(timeStr);
  const [h, m] = normalized.split(':').map(Number);
  return { hour: h, minute: m };
}

export function shouldShowPermissionPrompt(params: {
  permission: NotificationPermissionState;
  promptDismissedAt: number;
  nowMs: number;
  snoozeMs?: number;
}): boolean {
  if (params.permission !== 'default') {
    return false;
  }
  const snoozeMs = params.snoozeMs ?? PROMPT_SNOOZE_MS;
  if (params.promptDismissedAt > 0 && params.nowMs - params.promptDismissedAt < snoozeMs) {
    return false;
  }
  return true;
}

export function buildStudyReminderPayload(params: {
  dueCount: number;
  mistakeCount: number;
  streakCount: number;
  hasStudiedToday: boolean;
  kind?: 'daily_study' | 'srs_review' | 'test';
}): StudyReminderPayload {
  const { dueCount, mistakeCount, streakCount, hasStudiedToday } = params;
  const kind = params.kind ?? (dueCount > 0 ? 'srs_review' : 'daily_study');

  if (kind === 'test') {
    const dueSummary =
      dueCount > 0
        ? `Hiện có ${dueCount} từ đến hạn ôn tập SRS.`
        : 'Hệ thống đã sẵn sàng nhắc bạn học tập mỗi ngày.';
    return {
      kind: 'test',
      title: 'Hán Ngữ HSK 3.0 · Thông báo đã sẵn sàng',
      body: `${dueSummary} Nhấn để vào ${dueCount > 0 ? 'ôn tập' : 'học bài'}.`,
      targetTab: dueCount > 0 ? 'review' : 'learn',
      tag: 'hanngu-test-reminder',
    };
  }

  if (dueCount > 0) {
    const streakNote =
      !hasStudiedToday && streakCount > 0
        ? ` Đừng để đứt chuỗi ${streakCount} ngày học liên tục!`
        : '';
    return {
      kind: 'srs_review',
      title: `Nhắc ôn tập: ${dueCount} từ đến hạn ôn hôm nay`,
      body: `Vào Ôn hôm nay để ôn ${dueCount} từ vựng${mistakeCount > 0 ? ` (và ${mistakeCount} từ trong Sổ từ sai)` : ''} để giữ vững tiến độ.${streakNote}`,
      targetTab: 'review',
      tag: 'hanngu-srs-review',
    };
  }

  if (!hasStudiedToday) {
    const streakNote =
      streakCount > 0
        ? `Giữ vững chuỗi ${streakCount} ngày học hôm nay nhé.`
        : 'Chỉ cần vài phút học bài mới để duy trì thói quen mỗi ngày.';
    return {
      kind: 'daily_study',
      title: 'Nhắc nhở học tập: Đến giờ học Hán Ngữ',
      body: `${streakNote}${mistakeCount > 0 ? ` Bạn còn ${mistakeCount} từ cần ôn lại ở Sổ từ sai.` : ''}`,
      targetTab: 'learn',
      tag: 'hanngu-daily-study',
    };
  }

  return {
    kind: 'srs_review',
    title: 'Sổ từ sai có từ cần ôn lại',
    body: `Bạn còn ${mistakeCount} từ hay sai đang chờ luyện lại để ghi nhớ chắc chắn hơn.`,
    targetTab: 'learn',
    tag: 'hanngu-mistake-review',
  };
}

export function evaluateDueReminderNotification(params: {
  settings: ReminderSettings;
  permission: NotificationPermissionState;
  dueCount: number;
  mistakeCount: number;
  lastStudyDate: string;
  streakCount: number;
  todayIso: string;
  nowMs: number;
}): StudyReminderPayload | null {
  const { settings, permission, dueCount, mistakeCount, lastStudyDate, streakCount, todayIso, nowMs } =
    params;

  if (!settings.enabled) return null;
  if (permission !== 'granted') return null;

  const { hour, minute } = parseReminderTime(settings.reminderTime);
  const nowDate = new Date(nowMs);
  const currentMinutes = nowDate.getHours() * 60 + nowDate.getMinutes();
  const scheduledMinutes = hour * 60 + minute;

  if (currentMinutes < scheduledMinutes) {
    return null;
  }

  const hasStudiedToday = lastStudyDate === todayIso;
  const needsStudyOrReview = !hasStudiedToday || dueCount > 0 || mistakeCount > 0;
  if (!needsStudyOrReview) {
    return null;
  }

  if (settings.lastNotifiedDate !== todayIso) {
    return buildStudyReminderPayload({
      dueCount,
      mistakeCount,
      streakCount,
      hasStudiedToday,
      kind: dueCount > 0 ? 'srs_review' : 'daily_study',
    });
  }

  if (
    dueCount > 0 &&
    nowMs - settings.lastReviewNotifiedAt >= REVIEW_REMINDER_COOLDOWN_MS
  ) {
    return buildStudyReminderPayload({
      dueCount,
      mistakeCount,
      streakCount,
      hasStudiedToday,
      kind: 'srs_review',
    });
  }

  return null;
}

export function createWelcomeNotificationPayload(reminderTime: string): StudyReminderPayload {
  const normalized = normalizeReminderTime(reminderTime);
  return {
    kind: 'welcome',
    title: 'Đã bật nhắc nhở học Hán Ngữ',
    body: `Hệ thống sẽ nhắc bạn học bài mới và ôn tập SRS lúc ${normalized} mỗi ngày.`,
    targetTab: 'learn',
    tag: 'hanngu-welcome-reminder',
  };
}

export interface DispatchNotificationResult {
  nativeShown: boolean;
  method: 'window' | 'service-worker' | 'blocked' | 'unsupported';
  inIframe: boolean;
}

export function resolveEffectiveReminderTag(
  payload: Pick<StudyReminderPayload, 'kind' | 'tag'>,
  nowMs: number,
): string {
  if (payload.kind === 'test') {
    return `${payload.tag}-${nowMs}`;
  }
  return payload.tag;
}

export function formatNotificationTestFeedback(
  result: DispatchNotificationResult,
  permission: NotificationPermissionState,
): string {
  if (result.nativeShown) {
    if (result.inIframe) {
      return 'Đã hiển thị thẻ nhắc trên web và gửi thông báo tới trình duyệt. Nếu chưa thấy popup hệ thống, hãy mở trang ở tab độc lập hoặc tắt chế độ Không làm phiền.';
    }
    return 'Đã gửi thông báo thử tới thiết bị và hiển thị thẻ nhắc trên màn hình.';
  }
  if (permission === 'denied') {
    return 'Đã hiển thị thẻ nhắc trên web. Trình duyệt đang chặn popup hệ thống — hãy mở khóa thông báo trong cài đặt trang web.';
  }
  if (permission === 'unsupported') {
    return 'Đã hiển thị thẻ nhắc trên web (trình duyệt hiện tại không hỗ trợ thông báo hệ thống).';
  }
  return 'Đã hiển thị thẻ nhắc trên web. Trình duyệt chưa cho phép hoặc đang ẩn popup hệ thống — hãy kiểm tra quyền thông báo trên thiết bị.';
}

