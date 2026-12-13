import type { GrammarPoint, Lesson, VocabWord } from '../types/hsk';

function normalizeSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

export interface GrammarSearchHit {
  lesson: Lesson;
  grammar: GrammarPoint;
  index: number;
}

export interface SearchCurriculumResult {
  lessons: Lesson[];
  words: VocabWord[];
  grammars: GrammarSearchHit[];
}

export function searchCurriculum(
  query: string,
  lessons: Lesson[],
  words: VocabWord[],
  limitPerGroup = 10,
): SearchCurriculumResult {
  const cleanQuery = query.trim();
  const normalizedQuery = normalizeSearchText(cleanQuery);
  const publishedLessons = lessons
    .filter((l) => l.isPublished)
    .sort((a, b) => a.hskLevel - b.hskLevel || a.order - b.order);
  const publishedWords = words
    .filter((w) => w.isPublished)
    .sort((a, b) => a.hskLevel - b.hskLevel || a.order - b.order);
  const publishedGrammars: GrammarSearchHit[] = publishedLessons.flatMap((lesson) =>
    (lesson.grammars || []).map((grammar, index) => ({
      lesson,
      grammar,
      index,
    })),
  );

  if (!normalizedQuery) {
    return {
      lessons: publishedLessons.slice(0, Math.min(4, limitPerGroup)),
      words: publishedWords.slice(0, Math.min(6, limitPerGroup)),
      grammars: publishedGrammars.slice(0, Math.min(4, limitPerGroup)),
    };
  }

  const matchedLessons = publishedLessons
    .filter((lesson) => {
      const haystack = normalizeSearchText(
        `${lesson.title} ${lesson.description} bai ${lesson.order} hsk ${lesson.hskLevel} ${lesson.readingTitle}`,
      );
      return (
        lesson.title.toLowerCase().includes(cleanQuery.toLowerCase()) ||
        haystack.includes(normalizedQuery)
      );
    })
    .slice(0, limitPerGroup);

  const matchedWords = publishedWords
    .filter((word) => {
      const haystack = normalizeSearchText(
        `${word.hanzi} ${word.pinyin} ${word.meaning} hsk ${word.hskLevel}`,
      );
      return (
        word.hanzi.includes(cleanQuery) ||
        haystack.includes(normalizedQuery)
      );
    })
    .slice(0, limitPerGroup);

  const matchedGrammars = publishedGrammars
    .filter(({ lesson, grammar }) => {
      const rawText = `${grammar.title} ${grammar.structure} ${grammar.exampleHanzi}`;
      const haystack = normalizeSearchText(
        `${grammar.title} ${grammar.structure} ${grammar.explanation} ${grammar.exampleHanzi} ${grammar.examplePinyin} ${grammar.exampleMeaning} ngu phap hsk ${lesson.hskLevel} bai ${lesson.order} ${lesson.title}`,
      );
      return (
        rawText.toLowerCase().includes(cleanQuery.toLowerCase()) ||
        haystack.includes(normalizedQuery)
      );
    })
    .slice(0, limitPerGroup);

  return {
    lessons: matchedLessons,
    words: matchedWords,
    grammars: matchedGrammars,
  };
}
