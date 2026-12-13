import type { VocabWord, WrongTestItem } from '../types/hsk';

export interface VocabChoiceOption {
  wordId: string;
  hanzi: string;
  pinyin: string;
  meaning: string;
  isCorrect: boolean;
}

export type ExamSkillSection = 'nghe' | 'doc' | 'viet';

export type QuizQuestion =
  | {
      id: string;
      section?: ExamSkillSection;
      kind: 'vi_to_zh';
      word: VocabWord;
      prompt: string;
      options: VocabChoiceOption[];
    }
  | {
      id: string;
      section?: ExamSkillSection;
      kind: 'zh_to_vi';
      word: VocabWord;
      prompt: string;
      options: VocabChoiceOption[];
    }
  | {
      id: string;
      section?: ExamSkillSection;
      kind: 'listen_to_meaning';
      word: VocabWord;
      audioText: string;
      prompt: string;
      options: VocabChoiceOption[];
    }
  | {
      id: string;
      section?: ExamSkillSection;
      kind: 'sentence_order';
      word: VocabWord;
      prompt: string;
      targetTokens: string[];
      shuffledTokens: string[];
    }
  | {
      id: string;
      section?: ExamSkillSection;
      kind: 'write_recall';
      word: VocabWord;
      prompt: string;
    };

export function shuffleArray<T>(items: T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function generateVocabChoices(
  targetWord: VocabWord,
  sameLessonWords: VocabWord[],
  sameLevelWords: VocabWord[] = [],
  count: number = 4,
  rng: () => number = Math.random,
): VocabChoiceOption[] {
  const seenIds = new Set<string>([targetWord.id]);
  const seenHanzi = new Set<string>([targetWord.hanzi]);
  const distractors: VocabWord[] = [];

  const pushCandidates = (pool: VocabWord[]) => {
    const shuffled = shuffleArray(pool, rng);
    for (const candidate of shuffled) {
      if (distractors.length >= count - 1) break;
      if (seenIds.has(candidate.id) || seenHanzi.has(candidate.hanzi)) continue;
      seenIds.add(candidate.id);
      seenHanzi.add(candidate.hanzi);
      distractors.push(candidate);
    }
  };

  pushCandidates(sameLessonWords);
  if (distractors.length < count - 1) {
    pushCandidates(sameLevelWords);
  }

  const options: VocabChoiceOption[] = [
    {
      wordId: targetWord.id,
      hanzi: targetWord.hanzi,
      pinyin: targetWord.pinyin,
      meaning: targetWord.meaning,
      isCorrect: true,
    },
    ...distractors.map((w) => ({
      wordId: w.id,
      hanzi: w.hanzi,
      pinyin: w.pinyin,
      meaning: w.meaning,
      isCorrect: false,
    })),
  ];

  return shuffleArray(options, rng);
}

export function getSentenceTokensForWord(word: VocabWord): string[] {
  if (word.sentenceTokens && word.sentenceTokens.length >= 2) {
    return word.sentenceTokens;
  }
  const clean = word.exampleHanzi.trim();
  if (!clean) return [word.hanzi];
  const chars = Array.from(clean);
  const tokens: string[] = [];
  for (const ch of chars) {
    if (/^[，。！？、,.!?]$/.test(ch) && tokens.length > 0) {
      tokens[tokens.length - 1] += ch;
    } else if (ch.trim()) {
      tokens.push(ch);
    }
  }
  return tokens;
}

export function shuffleTokensNonIdentical(
  tokens: string[],
  rng: () => number = Math.random,
): string[] {
  if (tokens.length <= 1) return [...tokens];
  let shuffled = shuffleArray(tokens, rng);
  let attempts = 0;
  while (shuffled.join('|') === tokens.join('|') && attempts < 6) {
    shuffled = shuffleArray(tokens, rng);
    attempts++;
  }
  if (shuffled.join('|') === tokens.join('|')) {
    return [...tokens].reverse();
  }
  return shuffled;
}

export function checkSentenceOrder(selectedTokens: string[], targetTokens: string[]): boolean {
  if (selectedTokens.length !== targetTokens.length) return false;
  return selectedTokens.every((tok, idx) => tok === targetTokens[idx]);
}

export function normalizeWriteAnswer(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ü/gi, 'u')
    .replace(/v/gi, 'u')
    .toLowerCase()
    .replace(/[\s,.;:!?'"，。！？、·\-_()（）]/g, '')
    .trim();
}

export function isWriteRecallAnswerCorrect(rawAnswer: string, word: VocabWord): boolean {
  const userNorm = normalizeWriteAnswer(rawAnswer);
  if (!userNorm) return false;

  const hanziNorm = normalizeWriteAnswer(word.hanzi);
  if (userNorm === hanziNorm) return true;

  // Accept pinyin variants separated by / or , (and strip tone notes in parentheses)
  const cleanPinyin = word.pinyin.replace(/\([^)]*\)/g, '');
  const variants = cleanPinyin
    .split(/[\/,;]+/)
    .map((v) => normalizeWriteAnswer(v))
    .filter(Boolean);

  return variants.some((v) => v === userNorm);
}

export function buildTestQuestions(
  targetWords: VocabWord[],
  distractorPool: VocabWord[],
  maxQuestions: number = 10,
  rng: () => number = Math.random,
): QuizQuestion[] {
  if (targetWords.length === 0) return [];
  const selected = shuffleArray(targetWords, rng).slice(0, maxQuestions);
  return selected.map((word, index) => {
    const tokens = getSentenceTokensForWord(word);
    const useSentence = index % 3 === 2 && tokens.length >= 2 && Boolean(word.exampleMeaning);
    if (useSentence) {
      return {
        id: `q_${word.id}_${index}`,
        kind: 'sentence_order',
        word,
        prompt: word.exampleMeaning,
        targetTokens: tokens,
        shuffledTokens: shuffleTokensNonIdentical(tokens, rng),
      };
    }
    return {
      id: `q_${word.id}_${index}`,
      kind: 'vi_to_zh',
      word,
      prompt: word.meaning,
      options: generateVocabChoices(word, targetWords, distractorPool, 4, rng),
    };
  });
}

/**
 * Xây dựng bài kiểm tra tổng hợp cuối cấp 50 câu gồm 3 phần:
 * - Phần 1 · Nghe (17 câu)
 * - Phần 2 · Đọc (17 câu)
 * - Phần 3 · Viết (16 câu: ghép câu & gõ chữ Hán / Pinyin)
 */
export function buildLevelComprehensiveQuestions(
  targetWords: VocabWord[],
  distractorPool: VocabWord[],
  rng: () => number = Math.random,
): QuizQuestion[] {
  if (targetWords.length === 0) return [];

  const LISTENING_COUNT = 17;
  const READING_COUNT = 17;
  const WRITING_COUNT = 16;
  const TOTAL = LISTENING_COUNT + READING_COUNT + WRITING_COUNT; // 50

  // Pull from a shuffled deck without repeating until deck is exhausted
  const pickedWords: VocabWord[] = [];
  while (pickedWords.length < TOTAL) {
    const batch = shuffleArray(targetWords, rng);
    for (const w of batch) {
      if (pickedWords.length >= TOTAL) break;
      pickedWords.push(w);
    }
  }

  const questions: QuizQuestion[] = [];
  let cursor = 0;

  // Phần 1 · Nghe (17 câu)
  for (let i = 0; i < LISTENING_COUNT; i++) {
    const word = pickedWords[cursor++];
    questions.push({
      id: `lvl_listen_${word.id}_${i}`,
      section: 'nghe',
      kind: 'listen_to_meaning',
      word,
      audioText: word.hanzi,
      prompt: 'Nghe phát âm tiếng Trung và chọn nghĩa tiếng Việt đúng:',
      options: generateVocabChoices(word, targetWords, distractorPool, 4, rng),
    });
  }

  // Phần 2 · Đọc (17 câu: đan xen Hán -> Việt và Việt -> Hán)
  for (let i = 0; i < READING_COUNT; i++) {
    const word = pickedWords[cursor++];
    if (i % 2 === 0) {
      questions.push({
        id: `lvl_read_zh_${word.id}_${i}`,
        section: 'doc',
        kind: 'zh_to_vi',
        word,
        prompt: word.hanzi,
        options: generateVocabChoices(word, targetWords, distractorPool, 4, rng),
      });
    } else {
      questions.push({
        id: `lvl_read_vi_${word.id}_${i}`,
        section: 'doc',
        kind: 'vi_to_zh',
        word,
        prompt: word.meaning,
        options: generateVocabChoices(word, targetWords, distractorPool, 4, rng),
      });
    }
  }

  // Phần 3 · Viết (16 câu: đan xen ghép từ thành câu và viết/nhập Hán tự hoặc Pinyin)
  for (let i = 0; i < WRITING_COUNT; i++) {
    const word = pickedWords[cursor++];
    const tokens = getSentenceTokensForWord(word);
    const canSentenceOrder = tokens.length >= 2 && Boolean(word.exampleMeaning);
    if (i % 2 === 0 && canSentenceOrder) {
      questions.push({
        id: `lvl_write_sent_${word.id}_${i}`,
        section: 'viet',
        kind: 'sentence_order',
        word,
        prompt: word.exampleMeaning,
        targetTokens: tokens,
        shuffledTokens: shuffleTokensNonIdentical(tokens, rng),
      });
    } else {
      questions.push({
        id: `lvl_write_recall_${word.id}_${i}`,
        section: 'viet',
        kind: 'write_recall',
        word,
        prompt: word.meaning,
      });
    }
  }

  return questions;
}

export function gradeTestQuestions(
  questions: QuizQuestion[],
  answers: Record<string, string>,
  includePinyin: boolean = true,
): {
  score: number;
  correctCount: number;
  totalQuestions: number;
  wrongItems: WrongTestItem[];
} {
  if (questions.length === 0) {
    return { score: 0, correctCount: 0, totalQuestions: 0, wrongItems: [] };
  }

  let correctCount = 0;
  const wrongItems: WrongTestItem[] = [];

  for (const q of questions) {
    const rawAnswer = (answers[q.id] ?? '').trim();
    if (q.kind === 'vi_to_zh') {
      const correctOpt = q.options.find((o) => o.isCorrect);
      const chosenOpt = q.options.find((o) => o.wordId === rawAnswer);
      if (chosenOpt?.isCorrect) {
        correctCount++;
      } else {
        wrongItems.push({
          prompt: `[Đọc] Dịch: "${q.prompt}"`,
          userAnswer: chosenOpt
            ? includePinyin
              ? `${chosenOpt.hanzi} (${chosenOpt.pinyin})`
              : chosenOpt.hanzi
            : 'Chưa trả lời',
          correctAnswer: correctOpt
            ? includePinyin
              ? `${correctOpt.hanzi} (${correctOpt.pinyin})`
              : correctOpt.hanzi
            : q.word.hanzi,
          pinyin: includePinyin ? q.word.pinyin : '',
          wordId: q.word.id,
        });
      }
    } else if (q.kind === 'zh_to_vi') {
      const correctOpt = q.options.find((o) => o.isCorrect);
      const chosenOpt = q.options.find((o) => o.wordId === rawAnswer);
      if (chosenOpt?.isCorrect) {
        correctCount++;
      } else {
        wrongItems.push({
          prompt: `[Đọc] Chữ Hán: "${q.prompt}"`,
          userAnswer: chosenOpt ? chosenOpt.meaning : 'Chưa trả lời',
          correctAnswer: correctOpt ? `${correctOpt.hanzi} — ${correctOpt.meaning}` : q.word.meaning,
          pinyin: includePinyin ? q.word.pinyin : '',
          wordId: q.word.id,
        });
      }
    } else if (q.kind === 'listen_to_meaning') {
      const correctOpt = q.options.find((o) => o.isCorrect);
      const chosenOpt = q.options.find((o) => o.wordId === rawAnswer);
      if (chosenOpt?.isCorrect) {
        correctCount++;
      } else {
        wrongItems.push({
          prompt: `[Nghe] Từ: "${q.audioText}"`,
          userAnswer: chosenOpt ? chosenOpt.meaning : 'Chưa trả lời',
          correctAnswer: correctOpt ? `${correctOpt.hanzi} — ${correctOpt.meaning}` : q.word.meaning,
          pinyin: includePinyin ? q.word.pinyin : '',
          wordId: q.word.id,
        });
      }
    } else if (q.kind === 'write_recall') {
      if (isWriteRecallAnswerCorrect(rawAnswer, q.word)) {
        correctCount++;
      } else {
        wrongItems.push({
          prompt: `[Viết] Nghĩa: "${q.prompt}"`,
          userAnswer: rawAnswer || 'Chưa trả lời',
          correctAnswer: includePinyin ? `${q.word.hanzi} (${q.word.pinyin})` : q.word.hanzi,
          pinyin: includePinyin ? q.word.pinyin : '',
          wordId: q.word.id,
        });
      }
    } else {
      const targetStr = q.targetTokens.join('');
      const userStr = rawAnswer;
      if (userStr === targetStr) {
        correctCount++;
      } else {
        wrongItems.push({
          prompt: `[Viết] Ghép câu: "${q.prompt}"`,
          userAnswer: userStr || 'Chưa trả lời',
          correctAnswer: targetStr,
          pinyin: includePinyin ? q.word.examplePinyin || q.word.pinyin : '',
          wordId: q.word.id,
        });
      }
    }
  }

  const score = Math.round((correctCount / questions.length) * 100);
  return {
    score,
    correctCount,
    totalQuestions: questions.length,
    wrongItems,
  };
}
