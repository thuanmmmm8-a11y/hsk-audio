import type { VocabWord } from '../types/hsk';
import { isWriteRecallAnswerCorrect } from './quiz';

export function normalizeMeaningText(raw: string, stripDiacritics = false): string {
  let text = raw
    .normalize('NFC')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[.,;:!?'"“”‘’\-_/\\|·…]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (stripDiacritics) {
    text = text
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/gi, 'd')
      .replace(/\s+/g, ' ')
      .trim();
  }
  return text;
}

/**
 * Checks if user's typed Vietnamese meaning matches the target meaning
 * (accepts full phrase or any comma/semicolon/slash-separated synonym, case & minor diacritic tolerant).
 */
export function isMeaningAnswerCorrect(rawMeaning: string, targetMeaning: string): boolean {
  const userNorm = normalizeMeaningText(rawMeaning, false);
  const userAscii = normalizeMeaningText(rawMeaning, true);
  if (!userNorm || !userAscii) return false;

  const fullTargetNorm = normalizeMeaningText(targetMeaning, false);
  const fullTargetAscii = normalizeMeaningText(targetMeaning, true);
  if (userNorm === fullTargetNorm || userAscii === fullTargetAscii) {
    return true;
  }

  const segments = targetMeaning
    .split(/[,;/|]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  return segments.some((seg) => {
    const segNorm = normalizeMeaningText(seg, false);
    const segAscii = normalizeMeaningText(seg, true);
    return (segNorm && userNorm === segNorm) || (segAscii && userAscii === segAscii);
  });
}

export type VocabConfirmFailureReason = 'not_listened' | 'wrong_word' | 'wrong_meaning';

export function validateVocabReadConfirmation(params: {
  hasListened: boolean;
  wordInput: string;
  meaningInput: string;
  word: VocabWord;
}): { ok: boolean; reason?: VocabConfirmFailureReason } {
  if (!params.hasListened) {
    return { ok: false, reason: 'not_listened' };
  }
  if (!isWriteRecallAnswerCorrect(params.wordInput, params.word)) {
    return { ok: false, reason: 'wrong_word' };
  }
  if (!isMeaningAnswerCorrect(params.meaningInput, params.word.meaning)) {
    return { ok: false, reason: 'wrong_meaning' };
  }
  return { ok: true };
}

export function findInitialVocabIndex(
  words: VocabWord[],
  confirmedMap: Record<string, boolean>,
  vocabDone?: boolean,
): number {
  if (words.length === 0 || vocabDone) return 0;
  const firstUnconfirmed = words.findIndex((w) => !confirmedMap[w.id]);
  return firstUnconfirmed >= 0 ? firstUnconfirmed : 0;
}

export function findNextVocabIndex(
  words: VocabWord[],
  confirmedMap: Record<string, boolean>,
  currentIdx: number,
): number {
  if (words.length === 0) return 0;
  const safeCurrent = Math.max(0, Math.min(words.length - 1, currentIdx));

  for (let i = safeCurrent + 1; i < words.length; i += 1) {
    if (!confirmedMap[words[i].id]) {
      return i;
    }
  }
  for (let i = 0; i < safeCurrent; i += 1) {
    if (!confirmedMap[words[i].id]) {
      return i;
    }
  }
  return safeCurrent;
}

