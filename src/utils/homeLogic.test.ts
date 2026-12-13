import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COMMON_RADICALS,
  HSK_HOT_EXAMS,
  PLACEMENT_QUESTIONS,
} from '../data/homeContent';
import {
  buildRealLeaderboardRows,
  convertVietnameseNameToChinese,
  cycleSpotlightIndex,
  filterAvailableHotExams,
  filterHotExams,
  filterRadicals,
  gradePlacementQuiz,
} from './homeLogic';

test('cycleSpotlightIndex wraps cleanly forward and backward', () => {
  assert.equal(cycleSpotlightIndex(0, -1, 4), 3);
  assert.equal(cycleSpotlightIndex(3, 1, 4), 0);
  assert.equal(cycleSpotlightIndex(1, 1, 4), 2);
});

test('filterHotExams matches HSK 1 through 6 and supports all', () => {
  assert.equal(filterHotExams(HSK_HOT_EXAMS, 'all').length, 6);
  const hsk3 = filterHotExams(HSK_HOT_EXAMS, 3);
  assert.equal(hsk3.length, 1);
  assert.equal(hsk3[0].code, 'H30000');
  assert.equal(hsk3[0].durationMinutes, 90);
  assert.equal(hsk3[0].questionCount, 80);
});

test('filterAvailableHotExams hides HSK 2-6 when only HSK 1 published vocabulary exists', () => {
  const words = [
    { hskLevel: 1, isPublished: true },
    { hskLevel: 2, isPublished: false },
  ];
  const visible = filterAvailableHotExams(HSK_HOT_EXAMS, words);
  assert.deepEqual(
    visible.map((e) => e.code),
    ['H10000'],
  );

  const withHsk3 = [...words, { hskLevel: 3, isPublished: true }];
  assert.deepEqual(
    filterAvailableHotExams(HSK_HOT_EXAMS, withHsk3).map((e) => e.code),
    ['H10000', 'H30000'],
  );

  const importedExam = {
    ...HSK_HOT_EXAMS[4],
    id: 'exam_imported_5',
    code: 'HSK5_MOCK_01',
    hasQuestions: true,
    isPublished: true,
  };
  assert.deepEqual(
    filterAvailableHotExams([importedExam], []).map((e) => e.code),
    ['HSK5_MOCK_01'],
  );
});

test('filterRadicals finds radicals by pinyin, Sino-Viet, or meaning', () => {
  const hits = filterRadicals(COMMON_RADICALS, 'nhân đứng');
  assert.equal(hits.length, 1);
  assert.equal(hits[0].radical, '亻');
  assert.equal(filterRadicals(COMMON_RADICALS, '').length, COMMON_RADICALS.length);
});

test('gradePlacementQuiz calculates recommended HSK level accurately', () => {
  const allCorrect: Record<string, number> = {};
  for (const q of PLACEMENT_QUESTIONS) {
    allCorrect[q.id] = q.answerIndex;
  }
  const highRes = gradePlacementQuiz(allCorrect, PLACEMENT_QUESTIONS);
  assert.equal(highRes.correctCount, 5);
  assert.equal(highRes.recommendedLevel, 5);

  const lowRes = gradePlacementQuiz({ pq1: 0 }, PLACEMENT_QUESTIONS);
  assert.equal(lowRes.correctCount, 0);
  assert.equal(lowRes.recommendedLevel, 1);
});

test('convertVietnameseNameToChinese converts common Vietnamese names accurately', () => {
  const res = convertVietnameseNameToChinese('Nguyễn Minh Anh');
  assert.equal(res.hanzi, '阮明英');
  assert.equal(res.pinyin, 'Ruǎn Míng Yīng');
  assert.equal(res.notes.length, 3);
});

test('buildRealLeaderboardRows strictly uses real entries and never generates fake names', () => {
  assert.deepEqual(buildRealLeaderboardRows([], null), []);

  const realEntries = [
    { uid: 'u1', displayName: 'Nguyễn An', tuVi: 320, highestRealmIndex: 2, streakCount: 4 },
    { uid: 'u2', displayName: 'Trần Bình', tuVi: 510, highestRealmIndex: 4, streakCount: 2 },
  ];
  const rows = buildRealLeaderboardRows(realEntries, {
    uid: 'u3',
    name: 'Lê Chi',
    points: 450,
    streakDays: 6,
  });

  assert.equal(rows.length, 3);
  assert.deepEqual(
    rows.map((r) => ({ rank: r.rank, name: r.name, points: r.points })),
    [
      { rank: 1, name: 'Trần Bình', points: 510 },
      { rank: 2, name: 'Lê Chi', points: 450 },
      { rank: 3, name: 'Nguyễn An', points: 320 },
    ],
  );
  assert.equal(rows[1].isCurrentUser, true);

  const byStreak = buildRealLeaderboardRows(
    realEntries,
    { uid: 'u3', name: 'Lê Chi', points: 450, streakDays: 6 },
    'streak',
  );
  assert.equal(byStreak[0].name, 'Lê Chi');
  assert.equal(byStreak[1].name, 'Nguyễn An');
});

