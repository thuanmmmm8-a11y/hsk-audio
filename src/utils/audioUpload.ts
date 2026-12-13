import type { HotExamQuestion } from '../types/hsk';

export interface AudioFileDescriptor {
  id: string;
  name: string;
  size: number;
}

export type ParsedAudioFilenameResult =
  | {
      ok: true;
      examKey: string;
      questionNo: number;
    }
  | {
      ok: false;
      error: string;
    };

export interface MatchedAudioFileResult {
  fileId: string;
  fileName: string;
  fileSize: number;
  status: 'matched' | 'unmatched';
  parsedExamKey?: string;
  questionNo?: number;
  question?: HotExamQuestion;
  alreadyHasAudio: boolean;
  errorReason?: string;
}

export interface AudioBatchMatchSummary {
  items: MatchedAudioFileResult[];
  matchedItems: MatchedAudioFileResult[];
  unmatchedItems: MatchedAudioFileResult[];
  overwriteItems: MatchedAudioFileResult[];
  missingListeningQuestions: HotExamQuestion[];
  uncoveredMissingListeningQuestions: HotExamQuestion[];
}

export interface StorageErrorClassification {
  message: string;
  isStorageNotEnabled: boolean;
  isUnauthorized: boolean;
}

export function parseAudioFilename(fileName: string): ParsedAudioFilenameResult {
  const trimmed = fileName.trim();
  if (!trimmed) {
    return { ok: false, error: 'Tên file trống.' };
  }

  if (!/\.mp3$/i.test(trimmed)) {
    return { ok: false, error: 'Chỉ chấp nhận file định dạng .mp3.' };
  }

  const match = /^(.+)_q(\d+)\.mp3$/i.exec(trimmed);
  if (!match) {
    return {
      ok: false,
      error: 'Sai quy tắc tên file (đúng dạng: <examKey>_q<số câu>.mp3, ví dụ HSK30-C1-01_q01.mp3).',
    };
  }

  const examKey = match[1].trim();
  const questionNo = Number.parseInt(match[2], 10);

  if (!examKey) {
    return {
      ok: false,
      error: 'Thiếu mã đề <examKey> trước "_q".',
    };
  }

  if (!Number.isSafeInteger(questionNo) || questionNo < 1) {
    return {
      ok: false,
      error: 'Số câu sau "_q" phải là số nguyên dương từ 1 trở lên.',
    };
  }

  return {
    ok: true,
    examKey,
    questionNo,
  };
}

export function formatAudioFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function sanitizeAudioStorageFileName(fileName: string): string {
  const cleaned = fileName
    .trim()
    .replace(/[^a-zA-Z0-9._\-]/g, '_')
    .replace(/_+/g, '_');
  return cleaned.slice(0, 140) || `audio_${Date.now()}.mp3`;
}

export function matchAudioFilesToExam(params: {
  files: AudioFileDescriptor[];
  expectedExamKey: string;
  questions: HotExamQuestion[];
}): AudioBatchMatchSummary {
  const { files, expectedExamKey, questions } = params;
  const cleanExpectedKey = expectedExamKey.trim();

  const questionsByNo = new Map<number, HotExamQuestion[]>();
  for (const q of questions) {
    const list = questionsByNo.get(q.questionNo);
    if (list) list.push(q);
    else questionsByNo.set(q.questionNo, [q]);
  }

  const seenQuestionIds = new Set<string>();
  const matchedQuestionIds = new Set<string>();
  const items: MatchedAudioFileResult[] = [];

  for (const file of files) {
    const parsed = parseAudioFilename(file.name);
    if (!parsed.ok) {
      items.push({
        fileId: file.id,
        fileName: file.name,
        fileSize: file.size,
        status: 'unmatched',
        alreadyHasAudio: false,
        errorReason: parsed.error,
      });
      continue;
    }

    const candidates = questionsByNo.get(parsed.questionNo) || [];
    const targetQuestion =
      candidates.find((q) => q.skill === 'listening') || candidates[0];

    const referenceKey = (targetQuestion?.examKey || cleanExpectedKey).trim();
    const matchesExpectedKey =
      cleanExpectedKey.length > 0 &&
      parsed.examKey.toLowerCase() === cleanExpectedKey.toLowerCase();
    const matchesQuestionKey =
      referenceKey.length > 0 &&
      parsed.examKey.toLowerCase() === referenceKey.toLowerCase();

    if (!matchesExpectedKey && !matchesQuestionKey) {
      items.push({
        fileId: file.id,
        fileName: file.name,
        fileSize: file.size,
        status: 'unmatched',
        parsedExamKey: parsed.examKey,
        questionNo: parsed.questionNo,
        alreadyHasAudio: false,
        errorReason: `Sai mã đề "${parsed.examKey}" (bộ đề này là "${cleanExpectedKey || referenceKey}").`,
      });
      continue;
    }

    if (!targetQuestion) {
      items.push({
        fileId: file.id,
        fileName: file.name,
        fileSize: file.size,
        status: 'unmatched',
        parsedExamKey: parsed.examKey,
        questionNo: parsed.questionNo,
        alreadyHasAudio: false,
        errorReason: `Không tìm thấy câu số ${parsed.questionNo} trong bộ đề này.`,
      });
      continue;
    }

    if (seenQuestionIds.has(targetQuestion.id)) {
      items.push({
        fileId: file.id,
        fileName: file.name,
        fileSize: file.size,
        status: 'unmatched',
        parsedExamKey: parsed.examKey,
        questionNo: parsed.questionNo,
        question: targetQuestion,
        alreadyHasAudio: Boolean(targetQuestion.audioUrl.trim()),
        errorReason: `Trùng file cho Câu ${targetQuestion.questionNo} (đã có file khác khớp câu này).`,
      });
      continue;
    }

    seenQuestionIds.add(targetQuestion.id);
    matchedQuestionIds.add(targetQuestion.id);

    items.push({
      fileId: file.id,
      fileName: file.name,
      fileSize: file.size,
      status: 'matched',
      parsedExamKey: parsed.examKey,
      questionNo: parsed.questionNo,
      question: targetQuestion,
      alreadyHasAudio: Boolean(targetQuestion.audioUrl.trim()),
    });
  }

  const matchedItems = items.filter((item) => item.status === 'matched');
  const unmatchedItems = items.filter((item) => item.status === 'unmatched');
  const overwriteItems = matchedItems.filter((item) => item.alreadyHasAudio);

  const missingListeningQuestions = questions
    .filter((q) => q.skill === 'listening' && !q.audioUrl.trim())
    .sort((a, b) => a.questionNo - b.questionNo);

  const uncoveredMissingListeningQuestions = missingListeningQuestions.filter(
    (q) => !matchedQuestionIds.has(q.id),
  );

  return {
    items,
    matchedItems,
    unmatchedItems,
    overwriteItems,
    missingListeningQuestions,
    uncoveredMissingListeningQuestions,
  };
}

export function classifyStorageUploadError(
  error: unknown,
  storageBucket?: string,
): StorageErrorClassification {
  const errObj = (error && typeof error === 'object' ? error : {}) as {
    code?: string;
    message?: string;
    serverResponse?: string;
  };
  const code = String(errObj.code || '').toLowerCase();
  const message = String(errObj.message || (error instanceof Error ? error.message : String(error || '')));
  const serverResp = String(errObj.serverResponse || '');
  const combined = `${code} ${message} ${serverResp}`.toLowerCase();

  if (
    code === 'storage/bucket-not-found' ||
    code === 'storage/project-not-found' ||
    combined.includes('does not exist') ||
    (combined.includes('404') && combined.includes('not found'))
  ) {
    return {
      isStorageNotEnabled: true,
      isUnauthorized: false,
      message: storageBucket
        ? `Firebase Storage chưa được bật cho bucket "${storageBucket}". Cần bật Storage trong Firebase Console.`
        : 'Firebase Storage chưa được bật trên dự án. Cần bật Storage trong Firebase Console.',
    };
  }

  if (code === 'storage/unauthorized' || code === 'storage/unauthenticated' || combined.includes('403')) {
    return {
      isStorageNotEnabled: false,
      isUnauthorized: true,
      message:
        'Không có quyền tải lên Firebase Storage (Storage Rules chưa cấp quyền ghi cho tài khoản quản trị).',
    };
  }

  if (code === 'storage/retry-limit-exceeded') {
    return {
      isStorageNotEnabled: false,
      isUnauthorized: false,
      message: 'Quá thời gian chờ tải lên Firebase Storage. Hãy kiểm tra mạng hoặc cấu hình Storage.',
    };
  }

  if (code === 'storage/canceled') {
    return {
      isStorageNotEnabled: false,
      isUnauthorized: false,
      message: 'Đã hủy tải file lên.',
    };
  }

  return {
    isStorageNotEnabled: false,
    isUnauthorized: false,
    message: message || 'Lỗi không xác định khi tải file âm thanh.',
  };
}
