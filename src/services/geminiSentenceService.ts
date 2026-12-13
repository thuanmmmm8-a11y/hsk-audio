import type { VocabWord } from '../types/hsk';

export interface GeneratedSentenceExercise {
  id: string;
  sentenceHanzi: string;
  sentencePinyin: string;
  sentenceMeaning: string;
  tokens: string[];
  usedWords: string[];
}

export async function generateAiSentenceExercises(params: {
  currentWords: VocabWord[];
  priorWords: VocabWord[];
  hskLevel: number;
  lessonTitle: string;
  count?: number;
}): Promise<GeneratedSentenceExercise[]> {
  const response = await fetch('/api/gemini/sentence-exercises', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      currentWords: params.currentWords.map((w) => ({
        hanzi: w.hanzi,
        pinyin: w.pinyin,
        meaning: w.meaning,
      })),
      priorWords: params.priorWords.map((w) => ({
        hanzi: w.hanzi,
        pinyin: w.pinyin,
        meaning: w.meaning,
      })),
      hskLevel: params.hskLevel,
      lessonTitle: params.lessonTitle,
      count: params.count ?? 5,
    }),
  });

  const data = (await response.json()) as {
    items?: Array<{
      sentenceHanzi: string;
      sentencePinyin: string;
      sentenceMeaning: string;
      tokens: string[];
      usedWords: string[];
    }>;
    error?: string;
  };

  if (!response.ok) {
    throw new Error(data.error || 'Không thể tạo câu ghép từ Gemini AI.');
  }

  return (data.items || []).map((item, idx) => ({
    id: `ai_sent_${Date.now()}_${idx}`,
    sentenceHanzi: item.sentenceHanzi,
    sentencePinyin: item.sentencePinyin,
    sentenceMeaning: item.sentenceMeaning,
    tokens: item.tokens,
    usedWords: item.usedWords || [],
  }));
}
