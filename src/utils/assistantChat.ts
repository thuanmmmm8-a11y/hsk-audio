import {
  ASSISTANT_DAILY_QUOTAS,
  type AssistantUserTier,
} from '../config/assistantConfig';

export interface AssistantChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAtMs: number;
}

export interface AssistantUsageRecord {
  dateKey: string;
  count: number;
}

export type InlineSegment =
  | { type: 'text'; value: string }
  | { type: 'bold'; value: string }
  | { type: 'hanzi'; value: string; speakText: string; bold?: boolean };

export type MessageBlock =
  | { type: 'paragraph'; segments: InlineSegment[] }
  | { type: 'list'; ordered: boolean; items: InlineSegment[][] };

const GUEST_USAGE_STORAGE_KEY = 'hanngu_anan_guest_usage_v1';

export function getAssistantTier(params: {
  isAuthenticated: boolean;
  isVip: boolean;
}): AssistantUserTier {
  if (!params.isAuthenticated) return 'guest';
  if (params.isVip) return 'vip';
  return 'user';
}

export function getAssistantDailyLimit(tier: AssistantUserTier): number {
  return ASSISTANT_DAILY_QUOTAS[tier];
}

export function getRemainingAssistantQuota(limit: number, usedCount: number): number {
  const safeLimit = Math.max(0, Math.floor(limit));
  const safeUsed = Math.max(0, Math.floor(usedCount));
  return Math.max(0, safeLimit - safeUsed);
}

export function normalizeAssistantUsage(
  record: Partial<AssistantUsageRecord> | null | undefined,
  todayDateKey: string,
): AssistantUsageRecord {
  if (!record || record.dateKey !== todayDateKey) {
    return { dateKey: todayDateKey, count: 0 };
  }
  const safeCount = Math.max(0, Math.floor(Number(record.count || 0)));
  return { dateKey: todayDateKey, count: safeCount };
}

export function loadGuestAssistantUsage(todayDateKey: string): AssistantUsageRecord {
  if (typeof localStorage === 'undefined') {
    return { dateKey: todayDateKey, count: 0 };
  }
  try {
    const raw = localStorage.getItem(GUEST_USAGE_STORAGE_KEY);
    if (!raw) return { dateKey: todayDateKey, count: 0 };
    const parsed = JSON.parse(raw) as Partial<AssistantUsageRecord>;
    const normalized = normalizeAssistantUsage(parsed, todayDateKey);
    if (parsed.dateKey !== todayDateKey) {
      localStorage.setItem(GUEST_USAGE_STORAGE_KEY, JSON.stringify(normalized));
    }
    return normalized;
  } catch {
    return { dateKey: todayDateKey, count: 0 };
  }
}

export function saveGuestAssistantUsage(record: AssistantUsageRecord): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(GUEST_USAGE_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Ignore storage quota errors
  }
}

export function incrementGuestAssistantUsage(todayDateKey: string): AssistantUsageRecord {
  const current = loadGuestAssistantUsage(todayDateKey);
  const next: AssistantUsageRecord = {
    dateKey: todayDateKey,
    count: current.count + 1,
  };
  saveGuestAssistantUsage(next);
  return next;
}

const HANZI_SEGMENT_RE =
  /([\u4e00-\u9fff]+(?:[，。！？、；：（）“”《》·…\s]+[\u4e00-\u9fff]+)*[，。！？、；：]*)/g;

function splitHanziInText(text: string, bold: boolean): InlineSegment[] {
  if (!text) return [];
  const out: InlineSegment[] = [];
  let lastIndex = 0;

  for (const match of text.matchAll(HANZI_SEGMENT_RE)) {
    const idx = match.index ?? 0;
    const raw = match[0];
    if (idx > lastIndex) {
      const before = text.slice(lastIndex, idx);
      if (before) {
        out.push(bold ? { type: 'bold', value: before } : { type: 'text', value: before });
      }
    }
    const cleanSpeak = raw.trim();
    if (/[\u4e00-\u9fff]/.test(cleanSpeak)) {
      out.push({
        type: 'hanzi',
        value: raw,
        speakText: cleanSpeak,
        bold: bold || undefined,
      });
    } else if (raw) {
      out.push(bold ? { type: 'bold', value: raw } : { type: 'text', value: raw });
    }
    lastIndex = idx + raw.length;
  }

  if (lastIndex < text.length) {
    const rest = text.slice(lastIndex);
    if (rest) {
      out.push(bold ? { type: 'bold', value: rest } : { type: 'text', value: rest });
    }
  }

  return out;
}

export function parseInlineFormatting(line: string): InlineSegment[] {
  const segments: InlineSegment[] = [];
  const boldRe = /\*\*(.+?)\*\*/g;
  let lastIndex = 0;

  for (const match of line.matchAll(boldRe)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      segments.push(...splitHanziInText(line.slice(lastIndex, idx), false));
    }
    segments.push(...splitHanziInText(match[1], true));
    lastIndex = idx + match[0].length;
  }

  if (lastIndex < line.length) {
    segments.push(...splitHanziInText(line.slice(lastIndex), false));
  }

  return segments;
}

export function parseAssistantMessageBlocks(markdownText: string): MessageBlock[] {
  const lines = String(markdownText || '')
    .replace(/\r\n/g, '\n')
    .split('\n');

  const blocks: MessageBlock[] = [];
  let currentList: { ordered: boolean; items: InlineSegment[][] } | null = null;

  const flushList = () => {
    if (currentList && currentList.items.length > 0) {
      blocks.push({
        type: 'list',
        ordered: currentList.ordered,
        items: currentList.items,
      });
    }
    currentList = null;
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushList();
      continue;
    }

    const bulletMatch = /^[-*•]\s+(.+)$/.exec(line);
    if (bulletMatch) {
      if (!currentList || currentList.ordered) {
        flushList();
        currentList = { ordered: false, items: [] };
      }
      currentList.items.push(parseInlineFormatting(bulletMatch[1]));
      continue;
    }

    const orderedMatch = /^\d+[.)]\s+(.+)$/.exec(line);
    if (orderedMatch) {
      if (!currentList || !currentList.ordered) {
        flushList();
        currentList = { ordered: true, items: [] };
      }
      currentList.items.push(parseInlineFormatting(orderedMatch[1]));
      continue;
    }

    flushList();
    blocks.push({
      type: 'paragraph',
      segments: parseInlineFormatting(line),
    });
  }

  flushList();
  return blocks;
}
