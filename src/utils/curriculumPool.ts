import type { Lesson, VocabWord } from '../types/hsk';

/**
 * Collects all published words from earlier lessons in the same HSK level
 * AND all lower HSK levels so Gemini AI can combine current lesson words
 * with previously learned vocabulary (e.g., HSK 1 Lesson 10 + Lessons 1..9,
 * or HSK 2 + HSK 1).
 */
export function getCumulativePriorWords(
  currentLesson: Lesson,
  allLessons: Lesson[],
  allWords: VocabWord[],
): VocabWord[] {
  const priorLessonIds = new Set<string>();

  for (const lesson of allLessons) {
    if (!lesson.isPublished) continue;
    if (lesson.id === currentLesson.id) continue;

    if (
      lesson.hskLevel < currentLesson.hskLevel ||
      (lesson.hskLevel === currentLesson.hskLevel && lesson.order < currentLesson.order)
    ) {
      priorLessonIds.add(lesson.id);
    }
  }

  const currentHanziSet = new Set(
    allWords.filter((w) => w.lessonId === currentLesson.id).map((w) => w.hanzi),
  );

  const seenHanzi = new Set<string>();
  const result: VocabWord[] = [];

  const sortedWords = [...allWords].sort(
    (a, b) => a.hskLevel - b.hskLevel || a.order - b.order,
  );

  for (const word of sortedWords) {
    if (!word.isPublished) continue;
    if (!priorLessonIds.has(word.lessonId)) continue;
    if (currentHanziSet.has(word.hanzi) || seenHanzi.has(word.hanzi)) continue;
    seenHanzi.add(word.hanzi);
    result.push(word);
  }

  return result;
}
