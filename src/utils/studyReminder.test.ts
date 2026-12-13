import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PROMPT_SNOOZE_MS,
  REVIEW_REMINDER_COOLDOWN_MS,
  buildStudyReminderPayload,
  createDefaultReminderSettings,
  createWelcomeNotificationPayload,
  evaluateDueReminderNotification,
  formatNotificationTestFeedback,
  normalizeReminderTime,
  parseReminderTime,
  resolveEffectiveReminderTag,
  shouldShowPermissionPrompt,
} from './studyReminder';

test('normalizeReminderTime validates HH:mm and falls back to 20:00', () => {
  assert.equal(normalizeReminderTime('8:05'), '08:05');
  assert.equal(normalizeReminderTime('21:30'), '21:30');
  assert.equal(normalizeReminderTime('25:99'), '20:00');
  assert.equal(normalizeReminderTime('invalid'), '20:00');
  assert.deepEqual(parseReminderTime('07:45'), { hour: 7, minute: 45 });
});

test('shouldShowPermissionPrompt shows only when permission is default and not snoozed', () => {
  const now = 1_700_000_000_000;
  assert.equal(
    shouldShowPermissionPrompt({ permission: 'default', promptDismissedAt: 0, nowMs: now }),
    true,
  );
  assert.equal(
    shouldShowPermissionPrompt({
      permission: 'default',
      promptDismissedAt: now - 1000,
      nowMs: now,
    }),
    false,
  );
  assert.equal(
    shouldShowPermissionPrompt({
      permission: 'default',
      promptDismissedAt: now - PROMPT_SNOOZE_MS - 100,
      nowMs: now,
    }),
    true,
  );
  assert.equal(
    shouldShowPermissionPrompt({ permission: 'granted', promptDismissedAt: 0, nowMs: now }),
    false,
  );
  assert.equal(
    shouldShowPermissionPrompt({ permission: 'denied', promptDismissedAt: 0, nowMs: now }),
    false,
  );
  assert.equal(
    shouldShowPermissionPrompt({ permission: 'unsupported', promptDismissedAt: 0, nowMs: now }),
    false,
  );
});

test('evaluateDueReminderNotification triggers daily reminder after scheduled time', () => {
  const baseDate = new Date(2026, 11, 6, 20, 5, 0).getTime();
  const earlyDate = new Date(2026, 11, 6, 19, 30, 0).getTime();
  const settings = createDefaultReminderSettings();

  assert.equal(
    evaluateDueReminderNotification({
      settings,
      permission: 'granted',
      dueCount: 4,
      mistakeCount: 1,
      lastStudyDate: '2026-12-05',
      streakCount: 3,
      todayIso: '2026-12-06',
      nowMs: earlyDate,
    }),
    null,
  );

  const payload = evaluateDueReminderNotification({
    settings,
    permission: 'granted',
    dueCount: 4,
    mistakeCount: 1,
    lastStudyDate: '2026-12-05',
    streakCount: 3,
    todayIso: '2026-12-06',
    nowMs: baseDate,
  });

  assert.ok(payload);
  assert.equal(payload.kind, 'srs_review');
  assert.equal(payload.targetTab, 'review');
  assert.match(payload.title, /4 từ đến hạn/);
  assert.match(payload.body, /chuỗi 3 ngày/);
});

test('evaluateDueReminderNotification suppresses repeat daily notification unless SRS cooldown elapsed', () => {
  const now = new Date(2026, 11, 6, 21, 0, 0).getTime();
  const settings = {
    ...createDefaultReminderSettings(),
    lastNotifiedDate: '2026-12-06',
    lastReviewNotifiedAt: now - 60_000,
  };

  assert.equal(
    evaluateDueReminderNotification({
      settings,
      permission: 'granted',
      dueCount: 3,
      mistakeCount: 0,
      lastStudyDate: '2026-12-06',
      streakCount: 5,
      todayIso: '2026-12-06',
      nowMs: now,
    }),
    null,
  );

  const afterCooldown = evaluateDueReminderNotification({
    settings: {
      ...settings,
      lastReviewNotifiedAt: now - REVIEW_REMINDER_COOLDOWN_MS - 1000,
    },
    permission: 'granted',
    dueCount: 3,
    mistakeCount: 0,
    lastStudyDate: '2026-12-06',
    streakCount: 5,
    todayIso: '2026-12-06',
    nowMs: now,
  });

  assert.ok(afterCooldown);
  assert.equal(afterCooldown.kind, 'srs_review');
});

test('buildStudyReminderPayload and welcome payload format copy cleanly', () => {
  const daily = buildStudyReminderPayload({
    dueCount: 0,
    mistakeCount: 0,
    streakCount: 2,
    hasStudiedToday: false,
  });
  assert.equal(daily.kind, 'daily_study');
  assert.equal(daily.targetTab, 'learn');
  assert.match(daily.body, /chuỗi 2 ngày/);

  const welcome = createWelcomeNotificationPayload('9:05');
  assert.match(welcome.body, /09:05/);
  assert.equal(normalizeReminderTime('9:5'), '20:00');
});

test('resolveEffectiveReminderTag makes test notifications unique and formatNotificationTestFeedback reports clearly', () => {
  const tag1 = resolveEffectiveReminderTag({ kind: 'test', tag: 'hanngu-test-reminder' }, 1000);
  const tag2 = resolveEffectiveReminderTag({ kind: 'test', tag: 'hanngu-test-reminder' }, 2000);
  assert.notEqual(tag1, tag2);
  assert.equal(
    resolveEffectiveReminderTag({ kind: 'daily_study', tag: 'hanngu-daily-study' }, 1000),
    'hanngu-daily-study',
  );

  const okMsg = formatNotificationTestFeedback(
    { nativeShown: true, method: 'window', inIframe: false },
    'granted',
  );
  assert.match(okMsg, /Đã gửi thông báo thử/);

  const iframeMsg = formatNotificationTestFeedback(
    { nativeShown: true, method: 'window', inIframe: true },
    'granted',
  );
  assert.match(iframeMsg, /tab độc lập/);

  const deniedMsg = formatNotificationTestFeedback(
    { nativeShown: false, method: 'blocked', inIframe: false },
    'denied',
  );
  assert.match(deniedMsg, /đang chặn/);
});

