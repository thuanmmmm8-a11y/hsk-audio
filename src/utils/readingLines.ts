export interface ReadingLinePair {
  hanzi: string;
  pinyin: string;
}

function splitNonEmptyLines(raw: string): string[] {
  return String(raw || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

/**
 * Pairs each line of Chinese reading text with its corresponding Pinyin line
 * so Hanzi renders prominently above smaller Pinyin in a single unified block.
 */
export function buildInterleavedReadingLines(
  readingHanzi: string,
  readingPinyin: string,
): ReadingLinePair[] {
  const hanziLines = splitNonEmptyLines(readingHanzi);
  const pinyinLines = splitNonEmptyLines(readingPinyin);
  const total = Math.max(hanziLines.length, pinyinLines.length);

  if (total === 0) return [];

  const pairs: ReadingLinePair[] = [];
  for (let i = 0; i < total; i += 1) {
    pairs.push({
      hanzi: hanziLines[i] || '',
      pinyin: pinyinLines[i] || '',
    });
  }
  return pairs;
}
