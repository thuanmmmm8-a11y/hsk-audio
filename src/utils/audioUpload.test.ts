import test from 'node:test';
import assert from 'node:assert/strict';
import type { HotExamQuestion } from '../types/hsk';
import {
  classifyStorageUploadError,
  matchAudioFilesToExam,
  parseAudioFilename,
  sanitizeAudioStorageFileName,
} from './audioUpload';

function makeQuestion(overrides: Partial<HotExamQuestion> & { id: string; questionNo: number }): HotExamQuestion {
  return {
    id: overrides.id,
    examId: overrides.examId ?? 'exam_HSK30-C1-01',
    examKey: overrides.examKey ?? 'HSK30-C1-01',
    skill: overrides.skill ?? 'listening',
    part: overrides.part ?? 1,
    questionNo: overrides.questionNo,
    audioUrl: overrides.audioUrl ?? '',
    imageUrl: overrides.imageUrl ?? '',
    stem: overrides.stem ?? '',
    stemPinyin: overrides.stemPinyin ?? '',
    question: overrides.question ?? `Câu ${overrides.questionNo}`,
    options: overrides.options ?? [
      { key: 'A', text: 'A', imageUrl: '' },
      { key: 'B', text: 'B', imageUrl: '' },
    ],
    correct: overrides.correct ?? 'A',
    explanation: overrides.explanation ?? '',
  };
}

test('parseAudioFilename accepts q01, q1, underscores in examKey, and case-insensitive .MP3', () => {
  assert.deepEqual(parseAudioFilename('HSK30-C1-01_q01.mp3'), {
    ok: true,
    examKey: 'HSK30-C1-01',
    questionNo: 1,
  });

  assert.deepEqual(parseAudioFilename('HSK30-C1-01_q1.mp3'), {
    ok: true,
    examKey: 'HSK30-C1-01',
    questionNo: 1,
  });

  assert.deepEqual(parseAudioFilename('HSK1_2026_01_Q012.MP3'), {
    ok: true,
    examKey: 'HSK1_2026_01',
    questionNo: 12,
  });
});

test('parseAudioFilename rejects non-mp3 files, zero question numbers, and invalid patterns', () => {
  const wav = parseAudioFilename('HSK30-C1-01_q01.wav');
  assert.equal(wav.ok, false);

  const zero = parseAudioFilename('HSK30-C1-01_q00.mp3');
  assert.equal(zero.ok, false);

  const missingQ = parseAudioFilename('HSK30-C1-01_01.mp3');
  assert.equal(missingQ.ok, false);

  const emptyPrefix = parseAudioFilename('_q01.mp3');
  assert.equal(emptyPrefix.ok, false);
});

test('matchAudioFilesToExam maps matched files, flags unmatched files, detects overwrites, and lists missing listening questions', () => {
  const questions: HotExamQuestion[] = [
    makeQuestion({ id: 'q_1_1', questionNo: 1, skill: 'listening', audioUrl: 'https://cdn.example/old_q1.mp3' }),
    makeQuestion({ id: 'q_2_2', questionNo: 2, skill: 'listening', audioUrl: '' }),
    makeQuestion({ id: 'q_3_3', questionNo: 3, skill: 'listening', audioUrl: '' }),
    makeQuestion({ id: 'q_4_4', questionNo: 4, skill: 'reading', audioUrl: '' }),
  ];

  const summary = matchAudioFilesToExam({
    expectedExamKey: 'HSK30-C1-01',
    questions,
    files: [
      { id: 'f1', name: 'HSK30-C1-01_q01.mp3', size: 12000 }, // matched + overwrite
      { id: 'f2', name: 'HSK30-C1-01_q2.mp3', size: 14000 }, // matched + new
      { id: 'f3', name: 'HSK30-C1-01_q02.mp3', size: 15000 }, // duplicate for Q2 -> unmatched
      { id: 'f4', name: 'OTHER-EXAM_q03.mp3', size: 10000 }, // wrong examKey -> unmatched
      { id: 'f5', name: 'HSK30-C1-01_q99.mp3', size: 10000 }, // question 99 missing -> unmatched
      { id: 'f6', name: 'random_track.ogg', size: 8000 }, // invalid format -> unmatched
    ],
  });

  assert.equal(summary.matchedItems.length, 2);
  assert.equal(summary.matchedItems[0].question?.id, 'q_1_1');
  assert.equal(summary.matchedItems[0].alreadyHasAudio, true);
  assert.equal(summary.matchedItems[1].question?.id, 'q_2_2');
  assert.equal(summary.matchedItems[1].alreadyHasAudio, false);

  assert.equal(summary.overwriteItems.length, 1);
  assert.equal(summary.overwriteItems[0].questionNo, 1);

  assert.equal(summary.unmatchedItems.length, 4);
  assert.match(summary.unmatchedItems[0].errorReason || '', /Trùng file/i);
  assert.match(summary.unmatchedItems[1].errorReason || '', /Sai mã đề/i);
  assert.match(summary.unmatchedItems[2].errorReason || '', /Không tìm thấy câu số 99/i);
  assert.match(summary.unmatchedItems[3].errorReason || '', /\.mp3/i);

  // Missing listening questions initially: Q2 and Q3 (Q1 already has audio, Q4 is reading)
  assert.deepEqual(
    summary.missingListeningQuestions.map((q) => q.questionNo),
    [2, 3],
  );
  // After matching Q2, only Q3 remains missing audio
  assert.deepEqual(
    summary.uncoveredMissingListeningQuestions.map((q) => q.questionNo),
    [3],
  );
});

test('sanitizeAudioStorageFileName strips unsafe characters', () => {
  assert.equal(sanitizeAudioStorageFileName('HSK30-C1-01_q01 (1).mp3'), 'HSK30-C1-01_q01_1_.mp3');
});

test('classifyStorageUploadError detects disabled Firebase Storage bucket vs unauthorized rules', () => {
  const notEnabled = classifyStorageUploadError(
    { code: 'storage/unknown', serverResponse: '{"error":{"code":404,"message":"Not Found."}}' },
    'capable-access-2drm3.firebasestorage.app',
  );
  assert.equal(notEnabled.isStorageNotEnabled, true);
  assert.match(notEnabled.message, /chưa được bật/i);

  const unauthorized = classifyStorageUploadError(
    { code: 'storage/unauthorized', message: 'User does not have permission' },
    'capable-access-2drm3.firebasestorage.app',
  );
  assert.equal(unauthorized.isStorageNotEnabled, false);
  assert.equal(unauthorized.isUnauthorized, true);
});
