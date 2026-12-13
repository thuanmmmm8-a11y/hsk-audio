import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getAssistantDailyLimit,
  getAssistantTier,
  getRemainingAssistantQuota,
  normalizeAssistantUsage,
  parseAssistantMessageBlocks,
} from './assistantChat';

test('assistant tiers and daily quotas enforce guest=3, user=10, vip=50', () => {
  const guestTier = getAssistantTier({ isAuthenticated: false, isVip: false });
  const userTier = getAssistantTier({ isAuthenticated: true, isVip: false });
  const vipTier = getAssistantTier({ isAuthenticated: true, isVip: true });

  assert.equal(guestTier, 'guest');
  assert.equal(getAssistantDailyLimit(guestTier), 3);

  assert.equal(userTier, 'user');
  assert.equal(getAssistantDailyLimit(userTier), 10);

  assert.equal(vipTier, 'vip');
  assert.equal(getAssistantDailyLimit(vipTier), 50);

  assert.equal(getRemainingAssistantQuota(3, 1), 2);
  assert.equal(getRemainingAssistantQuota(3, 5), 0);
});

test('usage counter resets cleanly when dateKey rolls over past midnight', () => {
  const stale = normalizeAssistantUsage({ dateKey: '2026-12-11', count: 3 }, '2026-12-12');
  assert.deepEqual(stale, { dateKey: '2026-12-12', count: 0 });

  const today = normalizeAssistantUsage({ dateKey: '2026-12-12', count: 2 }, '2026-12-12');
  assert.deepEqual(today, { dateKey: '2026-12-12', count: 2 });
});

test('assistant message parser extracts bold, lists, and Hanzi speakable segments safely', () => {
  const sample = [
    '**Ngữ pháp với 把 (bǎ):** Dùng để nhấn mạnh tác động lên tân ngữ.',
    '- Ví dụ 1: 我把书看完了。 – Wǒ bǎ shū kàn wán le. – Tôi đọc xong sách rồi.',
    '- Ví dụ 2: 请你打开门。 – Qǐng nǐ dǎkāi mén.',
  ].join('\n');

  const blocks = parseAssistantMessageBlocks(sample);
  assert.equal(blocks.length, 2);
  assert.equal(blocks[0].type, 'paragraph');
  assert.equal(blocks[1].type, 'list');

  if (blocks[0].type === 'paragraph') {
    const hanziParts = blocks[0].segments.filter((s) => s.type === 'hanzi');
    assert.ok(hanziParts.some((s) => s.type === 'hanzi' && s.speakText === '把'));
  }

  if (blocks[1].type === 'list') {
    assert.equal(blocks[1].ordered, false);
    assert.equal(blocks[1].items.length, 2);
    const firstItemHanzi = blocks[1].items[0].filter((s) => s.type === 'hanzi');
    assert.ok(
      firstItemHanzi.some((s) => s.type === 'hanzi' && s.speakText === '我把书看完了。'),
    );
  }
});
