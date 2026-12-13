import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInboxNotifications,
  formatRelativeTimeVi,
  resolveNotificationLinkTarget,
  sanitizeInternalNotificationLink,
  type AppNotification,
} from './notifications';

test('formatRelativeTimeVi renders crisp Vietnamese relative timestamps', () => {
  const now = 1_700_000_000_000;
  assert.equal(formatRelativeTimeVi(now - 20_000, now), 'Vừa xong');
  assert.equal(formatRelativeTimeVi(now - 7 * 60_000, now), '7 phút trước');
  assert.equal(formatRelativeTimeVi(now - 3 * 3_600_000, now), '3 giờ trước');
  assert.equal(formatRelativeTimeVi(now - 2 * 86_400_000, now), '2 ngày trước');
});

test('sanitizeInternalNotificationLink blocks dangerous protocols and resolves internal targets', () => {
  assert.equal(sanitizeInternalNotificationLink('javascript:alert(1)'), '');
  assert.equal(sanitizeInternalNotificationLink('data:text/html,<script>'), '');
  assert.equal(resolveNotificationLinkTarget('/review'), 'review');
  assert.equal(resolveNotificationLinkTarget('games'), 'games');
  assert.equal(resolveNotificationLinkTarget('https://example.com'), null);
});

test('buildInboxNotifications filters expired/VIP items, adds auto SRS & welcome, and tracks read state', () => {
  const now = 1_700_000_000_000;
  const adminList: AppNotification[] = [
    {
      id: 'n_all',
      title: 'Cập nhật HSK 2',
      content: 'Đã mở bài mới.',
      icon: 'megaphone',
      link: 'learn',
      targetAudience: 'all',
      expiresAtMs: now + 60_000,
      createdAtMs: now - 5_000,
      createdBy: 'admin1',
      source: 'admin',
    },
    {
      id: 'n_vip',
      title: 'Ưu đãi VIP',
      content: '50 lượt hỏi AI mỗi ngày.',
      icon: 'crown',
      link: 'vip',
      targetAudience: 'vip',
      expiresAtMs: null,
      createdAtMs: now - 3_000,
      createdBy: 'admin1',
      source: 'admin',
    },
    {
      id: 'n_expired',
      title: 'Thông báo cũ',
      content: 'Đã hết hạn.',
      icon: 'bell',
      link: '',
      targetAudience: 'all',
      expiresAtMs: now - 1_000,
      createdAtMs: now - 10_000,
      createdBy: 'admin1',
      source: 'admin',
    },
  ];

  const normalInbox = buildInboxNotifications({
    adminNotifications: adminList,
    readIds: { sys_welcome_anan: true },
    isVip: false,
    dueCount: 4,
    todayDateKey: '2026-12-12',
    nowMs: now,
    welcomeCreatedAtMs: now - 600_000,
  });

  // Should contain auto SRS (unread), n_all (unread), and sys_welcome_anan (read)
  assert.equal(normalInbox.length, 3);
  assert.equal(normalInbox[0].id, 'sys_srs_2026-12-12');
  assert.equal(normalInbox[0].title, 'Có 4 từ đến hạn ôn');
  assert.equal(normalInbox[0].isRead, false);
  assert.equal(normalInbox.some((n) => n.id === 'n_vip'), false);
  assert.equal(normalInbox.some((n) => n.id === 'n_expired'), false);
  assert.equal(normalInbox.find((n) => n.id === 'sys_welcome_anan')?.isRead, true);

  const vipInbox = buildInboxNotifications({
    adminNotifications: adminList,
    readIds: {},
    isVip: true,
    dueCount: 0,
    todayDateKey: '2026-12-12',
    nowMs: now,
    welcomeCreatedAtMs: now - 600_000,
  });

  assert.equal(vipInbox.length, 3); // n_vip + n_all + sys_welcome_anan
  assert.equal(vipInbox.some((n) => n.id === 'n_vip'), true);
});
