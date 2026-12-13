import {
  createDefaultReminderSettings,
  normalizeReminderTime,
  resolveEffectiveReminderTag,
  type DispatchNotificationResult,
  type NotificationPermissionState,
  type ReminderSettings,
  type StudyReminderPayload,
} from './studyReminder';

const STORAGE_PREFIX = 'hanngu_reminder_settings_v1_';

function getStorageKey(userId: string): string {
  return `${STORAGE_PREFIX}${userId || 'guest'}`;
}

export function loadReminderSettings(userId: string): ReminderSettings {
  const defaults = createDefaultReminderSettings();
  if (typeof window === 'undefined') return defaults;

  try {
    const raw = window.localStorage.getItem(getStorageKey(userId));
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<ReminderSettings>;
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : defaults.enabled,
      reminderTime: normalizeReminderTime(parsed.reminderTime),
      lastPromptDismissedAt: Number(parsed.lastPromptDismissedAt) || 0,
      lastNotifiedDate: typeof parsed.lastNotifiedDate === 'string' ? parsed.lastNotifiedDate : '',
      lastReviewNotifiedAt: Number(parsed.lastReviewNotifiedAt) || 0,
    };
  } catch {
    return defaults;
  }
}

export function saveReminderSettings(userId: string, settings: ReminderSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      getStorageKey(userId),
      JSON.stringify({
        ...settings,
        reminderTime: normalizeReminderTime(settings.reminderTime),
      }),
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function getBrowserNotificationPermission(): NotificationPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  const perm = window.Notification.permission;
  if (perm === 'granted' || perm === 'denied' || perm === 'default') {
    return perm;
  }
  return 'default';
}

export function isRunningInsideIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function isAppleMobileBrowserWithoutPush(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIOS = /iPhone|iPad|iPod/i.test(ua);
  const nav = navigator as Navigator & { standalone?: boolean };
  const isStandalone =
    Boolean(nav.standalone) ||
    window.matchMedia?.('(display-mode: standalone)')?.matches === true;
  return isIOS && !isStandalone && !('Notification' in window);
}

export async function ensureReminderServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    const existing = await navigator.serviceWorker.getRegistration('/');
    const reg = existing ?? (await navigator.serviceWorker.register('/sw.js', { scope: '/' }));
    if (reg.active) return reg;

    // Wait briefly for the service worker to activate so showNotification never fails with "No active service worker"
    const readyReg = await Promise.race<ServiceWorkerRegistration | null>([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 1500)),
    ]);
    return readyReg?.active ? readyReg : reg;
  } catch {
    return null;
  }
}

export async function requestBrowserNotificationPermission(): Promise<NotificationPermissionState> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const result = await window.Notification.requestPermission();
    if (result === 'granted') {
      void ensureReminderServiceWorker();
    }
    if (result === 'granted' || result === 'denied' || result === 'default') {
      return result;
    }
    return getBrowserNotificationPermission();
  } catch {
    return getBrowserNotificationPermission();
  }
}

function tryWindowNotification(
  payload: StudyReminderPayload,
  effectiveTag: string,
  onClickNavigate?: (targetTab: 'learn' | 'review') => void,
): Promise<{ ok: boolean; illegalConstructor: boolean }> {
  return new Promise((resolve) => {
    try {
      const options: NotificationOptions & { renotify?: boolean } = {
        body: payload.body,
        tag: effectiveTag,
        renotify: true,
        icon: '/favicon.ico',
      };
      const notification = new window.Notification(payload.title, options);
      let settled = false;
      const finish = (ok: boolean) => {
        if (settled) return;
        settled = true;
        resolve({ ok, illegalConstructor: false });
      };

      notification.onshow = () => finish(true);
      notification.onerror = () => finish(false);
      notification.onclick = () => {
        try {
          window.focus();
        } catch {
          // Ignore
        }
        onClickNavigate?.(payload.targetTab);
        notification.close();
      };

      // Some desktop browsers do not fire onshow reliably if already focused,
      // while failing notifications fire onerror synchronously or within ~150ms.
      window.setTimeout(() => finish(true), 300);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      const isIllegal = err instanceof TypeError || /illegal constructor/i.test(msg);
      resolve({ ok: false, illegalConstructor: isIllegal });
    }
  });
}

export async function dispatchBrowserNotification(
  payload: StudyReminderPayload,
  onClickNavigate?: (targetTab: 'learn' | 'review') => void,
): Promise<DispatchNotificationResult> {
  const inIframe = isRunningInsideIframe();
  const permission = getBrowserNotificationPermission();

  if (permission === 'unsupported') {
    return { nativeShown: false, method: 'unsupported', inIframe };
  }
  if (permission !== 'granted') {
    return { nativeShown: false, method: 'blocked', inIframe };
  }

  const effectiveTag = resolveEffectiveReminderTag(payload, Date.now());

  // 1. Prefer direct window.Notification first on desktop foreground pages for immediate feedback & onerror detection
  const winAttempt = await tryWindowNotification(payload, effectiveTag, onClickNavigate);
  if (winAttempt.ok) {
    return { nativeShown: true, method: 'window', inIframe };
  }

  // 2. Fallback to active Service Worker registration (required on Android Chrome & PWA standalone)
  try {
    const swReg = await ensureReminderServiceWorker();
    if (swReg?.active && typeof swReg.showNotification === 'function') {
      const swOptions: NotificationOptions & { renotify?: boolean } = {
        body: payload.body,
        tag: effectiveTag,
        renotify: true,
        requireInteraction: payload.kind === 'test',
        icon: '/favicon.ico',
        badge: '/favicon.ico',
        data: { targetTab: payload.targetTab },
      };
      await swReg.showNotification(payload.title, swOptions);
      return { nativeShown: true, method: 'service-worker', inIframe };
    }
  } catch {
    // Ignore SW showNotification errors and report blocked
  }

  return { nativeShown: false, method: 'blocked', inIframe };
}
