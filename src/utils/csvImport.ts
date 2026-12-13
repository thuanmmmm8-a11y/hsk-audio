import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import type { GrammarPoint, Lesson, VocabWord } from '../types/hsk';

export interface ImportParseResult {
  words: VocabWord[];
  errors: string[];
}

export interface ParsedLessonPreviewItem {
  lesson: Lesson;
  firstLine: number;
  rowCount: number;
  lineWarning?: string;
}

export interface LessonImportParseResult {
  lessons: ParsedLessonPreviewItem[];
  errors: string[];
  warnings: string[];
}

export const LESSON_CSV_HEADERS = [
  'lessonOrder',
  'lessonTitle',
  'lessonDescription',
  'readingTitle',
  'readingHanzi',
  'readingPinyin',
  'readingMeaning',
  'published',
  'grammarTitle',
  'grammarStructure',
  'grammarExplanation',
  'grammarExampleHanzi',
  'grammarExamplePinyin',
  'grammarExampleMeaning',
] as const;

export const WORD_CSV_HEADERS = [
  'hanzi',
  'pinyin',
  'meaning',
  'exampleHanzi',
  'examplePinyin',
  'exampleMeaning',
  'sentenceTokens',
] as const;

function stripBom(text: string): string {
  return text.replace(/^\uFEFF/, '');
}

function normalizeCellMultiline(raw: unknown): string {
  return String(raw ?? '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .trim();
}

function normalizeCellSingleline(raw: unknown): string {
  return normalizeCellMultiline(raw).replace(/\s+/g, ' ').trim();
}

/**
 * Computes the 1-based physical starting line number in the CSV file for every
 * logical non-empty data row (skipping the header row and any blank lines outside quotes),
 * matching PapaParse's `header: true, skipEmptyLines: true`.
 */
function computeDataRowStartLines(cleanText: string): number[] {
  const normalized = cleanText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const recordLines: number[] = [];

  let inQuotes = false;
  let recordStartLine = 1;
  let hasContentInRecord = false;
  let currentLine = 1;

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    if (ch === '"') {
      hasContentInRecord = true;
      if (inQuotes && normalized[i + 1] === '"') {
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === '\n' && !inQuotes) {
      if (hasContentInRecord) {
        recordLines.push(recordStartLine);
      }
      currentLine++;
      recordStartLine = currentLine;
      hasContentInRecord = false;
    } else {
      if (ch.trim() !== '') {
        hasContentInRecord = true;
      }
    }
  }
  if (hasContentInRecord) {
    recordLines.push(recordStartLine);
  }

  // index 0 is the header row; return start lines for data rows (index 1+)
  return recordLines.slice(1);
}

export function parsePublishedFlag(raw: unknown): boolean {
  if (typeof raw === 'boolean') return raw;
  if (typeof raw === 'number') return raw === 1;
  const norm = String(raw ?? '').trim().toLowerCase();
  return norm === 'true' || norm === '1' || norm === 'có';
}

function countReadingLines(text: string): number {
  const clean = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!clean) return 0;
  return clean.split('\n').length;
}

function isRowAllBlank(row: Record<string, unknown>): boolean {
  return Object.values(row).every((val) => String(val ?? '').trim() === '');
}

function sanitizeTrimmedRow(rawRow: Record<string, unknown>): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(rawRow)) {
    const cleanKey = stripBom(key).trim();
    if (!cleanKey) continue;
    if (typeof value === 'string') {
      clean[cleanKey] = value.trim() === '' ? '' : value;
    } else {
      clean[cleanKey] = value ?? '';
    }
  }
  return clean;
}

interface IndexedLessonRow {
  line: number;
  row: Record<string, unknown>;
}

function processLessonImportRows(
  rowsWithLine: IndexedLessonRow[],
  fields: string[],
  hskLevel: number,
  adminUid: string,
  idPrefix: string,
  preErrors: string[] = [],
): LessonImportParseResult {
  const errors: string[] = [...preErrors];
  const warnings: string[] = [];

  if (!fields.includes('lessonOrder') || !fields.includes('lessonTitle')) {
    return {
      lessons: [],
      errors: [
        ...errors,
        'Dòng 1: Thiếu cột bắt buộc "lessonOrder" hoặc "lessonTitle". Vui lòng dùng đúng file mẫu.',
      ],
      warnings: [],
    };
  }

  const nonBlankRows = rowsWithLine.filter((item) => !isRowAllBlank(item.row));
  if (nonBlankRows.length === 0) {
    return {
      lessons: [],
      errors:
        errors.length > 0
          ? errors
          : ['File chưa có dữ liệu bài học (chỉ có tiêu đề hoặc dòng trống).'],
      warnings: [],
    };
  }

  const grouped = new Map<number, IndexedLessonRow[]>();

  nonBlankRows.forEach(({ line, row }) => {
    const rawOrder = String(row.lessonOrder ?? '').trim();

    if (!rawOrder) {
      errors.push(`Dòng ${line}: Thiếu giá trị lessonOrder.`);
      return;
    }
    if (!/^-?\d+$/.test(rawOrder)) {
      errors.push(`Dòng ${line}: lessonOrder ("${rawOrder}") phải là số nguyên.`);
      return;
    }
    const orderNum = Number(rawOrder);
    if (!Number.isSafeInteger(orderNum) || orderNum < 1 || orderNum > 10000) {
      errors.push(`Dòng ${line}: lessonOrder (${orderNum}) phải là số nguyên từ 1 đến 10000.`);
      return;
    }

    const list = grouped.get(orderNum);
    if (list) {
      list.push({ line, row });
    } else {
      grouped.set(orderNum, [{ line, row }]);
    }
  });

  const lessons: ParsedLessonPreviewItem[] = [];
  const sortedOrders = Array.from(grouped.keys()).sort((a, b) => a - b);

  for (const orderNum of sortedOrders) {
    const groupRows = grouped.get(orderNum)!;
    const firstLine = groupRows[0].line;
    const allLines = groupRows.map((g) => g.line).join(', ');

    const pickFirst = (key: string, preserveMultiline: boolean): string => {
      for (const item of groupRows) {
        const val = preserveMultiline
          ? normalizeCellMultiline(item.row[key])
          : normalizeCellSingleline(item.row[key]);
        if (val !== '') return val;
      }
      return '';
    };

    const pickFirstRaw = (key: string): unknown => {
      for (const item of groupRows) {
        const raw = item.row[key];
        if (typeof raw === 'boolean' || typeof raw === 'number') return raw;
        if (String(raw ?? '').trim() !== '') return raw;
      }
      return '';
    };

    const lessonTitle = pickFirst('lessonTitle', false).slice(0, 160);
    if (!lessonTitle) {
      errors.push(`Dòng ${allLines}: Thiếu lessonTitle cho bài có lessonOrder = ${orderNum}.`);
      continue;
    }

    const lessonDescription = pickFirst('lessonDescription', true).slice(0, 400);
    const readingTitle = pickFirst('readingTitle', false).slice(0, 160);
    const readingHanzi = pickFirst('readingHanzi', true).slice(0, 3000);
    const readingPinyin = pickFirst('readingPinyin', true).slice(0, 3000);
    const readingMeaning = pickFirst('readingMeaning', true).slice(0, 3000);
    const isPublished = parsePublishedFlag(pickFirstRaw('published'));

    const hLines = countReadingLines(readingHanzi);
    const pLines = countReadingLines(readingPinyin);
    const mLines = countReadingLines(readingMeaning);
    let lineWarning: string | undefined;

    if (hLines !== pLines || hLines !== mLines) {
      lineWarning = `Dòng ${firstLine} (Bài ${orderNum} - ${lessonTitle}): Số dòng bài đọc lệch nhau (Hanzi: ${hLines}, Pinyin: ${pLines}, Nghĩa: ${mLines}).`;
      warnings.push(lineWarning);
    }

    const grammars: GrammarPoint[] = [];
    const lessonId = `hsk${hskLevel}_bai_${orderNum}_${idPrefix}`;

    for (const item of groupRows) {
      const gTitle = normalizeCellSingleline(item.row.grammarTitle).slice(0, 160);
      if (!gTitle) continue;

      if (grammars.length >= 20) {
        warnings.push(
          `Dòng ${item.line} (Bài ${orderNum}): Vượt quá 20 điểm ngữ pháp/bài, đã bỏ qua "${gTitle}".`,
        );
        continue;
      }

      grammars.push({
        id: `g_${lessonId}_${grammars.length + 1}`,
        title: gTitle,
        structure: normalizeCellSingleline(item.row.grammarStructure).slice(0, 200),
        explanation: normalizeCellMultiline(item.row.grammarExplanation).slice(0, 1000),
        exampleHanzi: normalizeCellMultiline(item.row.grammarExampleHanzi).slice(0, 300),
        examplePinyin: normalizeCellMultiline(item.row.grammarExamplePinyin).slice(0, 400),
        exampleMeaning: normalizeCellMultiline(item.row.grammarExampleMeaning).slice(0, 400),
      });
    }

    lessons.push({
      lesson: {
        id: lessonId,
        hskLevel,
        order: orderNum,
        title: lessonTitle,
        description: lessonDescription,
        readingTitle,
        readingHanzi,
        readingPinyin,
        readingMeaning,
        grammars,
        isPublished,
        createdBy: adminUid,
      },
      firstLine,
      rowCount: groupRows.length,
      lineWarning,
    });
  }

  return { lessons, errors, warnings };
}

export function parseBulkLessonsCSV(
  csvText: string,
  hskLevel: number,
  adminUid: string,
  idPrefix: string = String(Date.now()).slice(-5),
): LessonImportParseResult {
  const cleanText = stripBom(csvText);
  if (!cleanText.trim()) {
    return {
      lessons: [],
      errors: ['File CSV trống, không có dữ liệu bài học.'],
      warnings: [],
    };
  }

  const parsed = Papa.parse<Record<string, unknown>>(cleanText, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (header) => stripBom(header).trim(),
  });

  const preErrors: string[] = [];
  const startLines = computeDataRowStartLines(cleanText);

  for (const parseErr of parsed.errors) {
    const lineNum =
      typeof parseErr.row === 'number' ? (startLines[parseErr.row] ?? parseErr.row + 2) : 1;
    preErrors.push(`Dòng ${lineNum}: Lỗi cú pháp CSV (${parseErr.message}).`);
  }

  const fields = (parsed.meta.fields || []).map((f) => stripBom(f).trim());
  const rowsWithLine: IndexedLessonRow[] = (parsed.data || []).map((rawRow, idx) => ({
    line: startLines[idx] ?? idx + 2,
    row: sanitizeTrimmedRow(rawRow),
  }));

  return processLessonImportRows(rowsWithLine, fields, hskLevel, adminUid, idPrefix, preErrors);
}

export function parseBulkLessonsExcelBuffer(
  buffer: ArrayBuffer | Uint8Array,
  hskLevel: number,
  adminUid: string,
  idPrefix: string = String(Date.now()).slice(-5),
): LessonImportParseResult {
  try {
    const workbook = XLSX.read(buffer, { type: 'array' });
    if (workbook.SheetNames.length === 0) {
      return {
        lessons: [],
        errors: ['File Excel không có trang tính (sheet) nào.'],
        warnings: [],
      };
    }

    const targetSheetName = workbook.SheetNames.includes('BaiHoc')
      ? 'BaiHoc'
      : workbook.SheetNames[0];
    const sheet = workbook.Sheets[targetSheetName];

    const headerRows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      defval: '',
    });
    const fields = Array.isArray(headerRows[0])
      ? headerRows[0].map((cell) => stripBom(String(cell ?? '')).trim()).filter(Boolean)
      : [];

    const rawObjects = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
      defval: '',
    });

    const rowsWithLine: IndexedLessonRow[] = rawObjects.map((rawObj, idx) => {
      const sheetRowNum = (rawObj as { __rowNum__?: number }).__rowNum__;
      const line = typeof sheetRowNum === 'number' ? sheetRowNum + 1 : idx + 2;
      return {
        line,
        row: sanitizeTrimmedRow(rawObj),
      };
    });

    return processLessonImportRows(rowsWithLine, fields, hskLevel, adminUid, idPrefix);
  } catch {
    return {
      lessons: [],
      errors: ['Không thể đọc file Excel. Vui lòng kiểm tra định dạng .xlsx hoặc .xls hợp lệ.'],
      warnings: [],
    };
  }
}

function normalizeSentenceTokens(
  rawTokens: string | string[] | undefined,
  exampleHanzi: string,
  hanzi: string,
): string[] {
  if (Array.isArray(rawTokens)) {
    const cleaned = rawTokens.map((t) => String(t).trim()).filter(Boolean);
    if (cleaned.length > 0) return cleaned.slice(0, 25);
  }
  if (typeof rawTokens === 'string' && rawTokens.trim()) {
    const split = rawTokens
      .split(/[|/]/)
      .map((t) => t.trim())
      .filter(Boolean);
    if (split.length > 0) return split.slice(0, 25);
  }
  if (exampleHanzi.trim()) {
    const chars = Array.from(exampleHanzi.trim());
    const tokens: string[] = [];
    for (const ch of chars) {
      if (/^[，。！？、,.!?]$/.test(ch) && tokens.length > 0) {
        tokens[tokens.length - 1] += ch;
      } else if (ch.trim()) {
        tokens.push(ch);
      }
    }
    return tokens.slice(0, 25);
  }
  return [hanzi];
}

function makeWordId(lessonId: string, index: number, seedPrefix: string): string {
  const safeLesson = lessonId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40);
  return `${safeLesson}_w_${seedPrefix}_${index}`;
}

const WORD_CANONICAL_HEADER_MAP: Record<string, string> = {
  hanzi: 'hanzi',
  pinyin: 'pinyin',
  meaning: 'meaning',
  examplehanzi: 'exampleHanzi',
  examplepinyin: 'examplePinyin',
  examplemeaning: 'exampleMeaning',
  sentencetokens: 'sentenceTokens',
};

function canonicalizeWordHeader(rawHeader: string): string {
  const trimmed = stripBom(rawHeader).trim();
  return WORD_CANONICAL_HEADER_MAP[trimmed.toLowerCase()] ?? trimmed;
}

interface IndexedWordRow {
  line: number;
  row: Record<string, string>;
}

function sanitizeWordRow(rawRow: Record<string, unknown>): Record<string, string> {
  const clean: Record<string, string> = {};
  for (const [key, value] of Object.entries(rawRow)) {
    const cleanKey = canonicalizeWordHeader(key);
    if (!cleanKey) continue;
    clean[cleanKey] = String(value ?? '').trim();
  }
  return clean;
}

function processWordImportRows(
  rowsWithLine: IndexedWordRow[],
  fields: string[],
  lessonId: string,
  hskLevel: number,
  startOrder: number,
  seedPrefix: string,
  preErrors: string[] = [],
): ImportParseResult {
  const errors: string[] = [...preErrors];
  const canonicalFields = fields.map((f) => canonicalizeWordHeader(f));

  if (
    !canonicalFields.includes('hanzi') ||
    !canonicalFields.includes('pinyin') ||
    !canonicalFields.includes('meaning')
  ) {
    return {
      words: [],
      errors: [
        ...errors,
        'Dòng 1: Thiếu cột bắt buộc "hanzi", "pinyin" hoặc "meaning". Vui lòng dùng đúng file mẫu.',
      ],
    };
  }

  const nonBlankRows = rowsWithLine.filter((item) => !isRowAllBlank(item.row));
  if (nonBlankRows.length === 0) {
    return {
      words: [],
      errors:
        errors.length > 0
          ? errors
          : ['File chưa có dữ liệu từ vựng (chỉ có tiêu đề hoặc dòng trống).'],
    };
  }

  const words: VocabWord[] = [];

  nonBlankRows.forEach(({ line, row }) => {
    const hanzi = normalizeCellSingleline(row.hanzi).slice(0, 40);
    const pinyin = normalizeCellSingleline(row.pinyin).slice(0, 120);
    const meaning = normalizeCellSingleline(row.meaning).slice(0, 240);

    if (!hanzi || !pinyin || !meaning) {
      errors.push(`Dòng ${line}: Thiếu chữ Hán (hanzi), pinyin hoặc nghĩa tiếng Việt (meaning).`);
      return;
    }

    const exampleHanzi = normalizeCellSingleline(row.exampleHanzi).slice(0, 300);
    const examplePinyin = normalizeCellSingleline(row.examplePinyin).slice(0, 400);
    const exampleMeaning = normalizeCellSingleline(row.exampleMeaning).slice(0, 400);
    const sentenceTokens = normalizeSentenceTokens(
      normalizeCellSingleline(row.sentenceTokens),
      exampleHanzi,
      hanzi,
    );

    words.push({
      id: makeWordId(lessonId, words.length + 1, seedPrefix),
      lessonId,
      hskLevel,
      order: startOrder + words.length,
      hanzi,
      pinyin,
      meaning,
      exampleHanzi,
      examplePinyin,
      exampleMeaning,
      sentenceTokens,
      isPublished: true,
    });
  });

  return { words, errors };
}

export function parseBulkWordsCSV(
  csvText: string,
  lessonId: string,
  hskLevel: number,
  startOrder: number = 1,
  seedPrefix: string = 'imp',
): ImportParseResult {
  const cleanText = stripBom(csvText);
  if (!cleanText.trim()) {
    return { words: [], errors: ['Nội dung từ mới trống.'] };
  }

  const parsed = Papa.parse<Record<string, unknown>>(cleanText, {
    header: true,
    skipEmptyLines: true,
    delimitersToGuess: [',', ';', '\t'],
    transformHeader: (header) => canonicalizeWordHeader(header),
  });

  const startLines = computeDataRowStartLines(cleanText);
  const preErrors: string[] = [];

  for (const parseErr of parsed.errors) {
    const lineNum =
      typeof parseErr.row === 'number' ? (startLines[parseErr.row] ?? parseErr.row + 2) : 1;
    preErrors.push(`Dòng ${lineNum}: Lỗi cú pháp CSV (${parseErr.message}).`);
  }

  const fields = (parsed.meta.fields || []).map((f) => canonicalizeWordHeader(f));
  const rowsWithLine: IndexedWordRow[] = (parsed.data || []).map((rawRow, idx) => ({
    line: startLines[idx] ?? idx + 2,
    row: sanitizeWordRow(rawRow),
  }));

  return processWordImportRows(
    rowsWithLine,
    fields,
    lessonId,
    hskLevel,
    startOrder,
    seedPrefix,
    preErrors,
  );
}

export function parseBulkWordsExcelBuffer(
  buffer: ArrayBuffer | Uint8Array,
  lessonId: string,
  hskLevel: number,
  startOrder: number = 1,
  seedPrefix: string = 'xls',
): ImportParseResult {
  try {
    const workbook = XLSX.read(buffer, { type: 'array' });
    if (workbook.SheetNames.length === 0) {
      return { words: [], errors: ['File Excel không có trang tính (sheet) nào.'] };
    }

    const targetSheetName = workbook.SheetNames.includes('TuMoiHSK')
      ? 'TuMoiHSK'
      : workbook.SheetNames[0];
    const sheet = workbook.Sheets[targetSheetName];

    const headerRows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      defval: '',
    });
    const fields = Array.isArray(headerRows[0])
      ? headerRows[0].map((cell) => canonicalizeWordHeader(String(cell ?? ''))).filter(Boolean)
      : [];

    const rawObjects = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
      defval: '',
    });

    const rowsWithLine: IndexedWordRow[] = rawObjects.map((rawObj, idx) => {
      const sheetRowNum = (rawObj as { __rowNum__?: number }).__rowNum__;
      const line = typeof sheetRowNum === 'number' ? sheetRowNum + 1 : idx + 2;
      return {
        line,
        row: sanitizeWordRow(rawObj),
      };
    });

    return processWordImportRows(rowsWithLine, fields, lessonId, hskLevel, startOrder, seedPrefix);
  } catch {
    return {
      words: [],
      errors: ['Không thể đọc file Excel. Vui lòng kiểm tra định dạng .xlsx hoặc .xls hợp lệ.'],
    };
  }
}

const SAMPLE_LESSON_ROWS = [
  [...LESSON_CSV_HEADERS],
  [
    1,
    'Bài 1: Chào hỏi & Làm quen',
    'Làm quen những mẫu câu chào hỏi, giới thiệu tên và cảm ơn cơ bản.',
    'Hội thoại: Lần đầu gặp mặt',
    'A: 你好！我叫小明。\nB: 你好！认识你很高兴。',
    'A: Nǐ hǎo! Wǒ jiào Xiǎomíng.\nB: Nǐ hǎo! Rènshi nǐ hěn gāoxìng.',
    'A: Xin chào! Tôi tên là Tiểu Minh.\nB: Xin chào! Rất vui được quen bạn.',
    'TRUE',
    'Giới thiệu tên với 叫 (jiào)',
    'Chủ ngữ + 叫 + Tên',
    'Động từ 叫 dùng để giới thiệu tên mình hoặc hỏi tên người khác.',
    '我叫小明。',
    'Wǒ jiào Xiǎomíng.',
    'Tôi tên là Tiểu Minh.',
  ],
  [
    1,
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    'Câu hỏi với 吗 (ma)',
    'Câu trần thuật + 吗？',
    'Đặt trợ từ nghi vấn 吗 ở cuối câu để biến câu khẳng định thành câu hỏi Có/Không.',
    '你好吗？',
    'Nǐ hǎo ma?',
    'Bạn khỏe không?',
  ],
  [
    2,
    'Bài 2: Gia đình & Bạn bè',
    'Học cách giới thiệu thành viên gia đình và nói lời tạm biệt.',
    'Đoạn văn ngắn: Gia đình tôi',
    '这是我爸爸。\n这是我妈妈。',
    'Zhè shì wǒ bàba.\nZhè shì wǒ māma.',
    'Đây là bố tôi.\nĐây là mẹ tôi.',
    'có',
    '',
    '',
    '',
    '',
    '',
    '',
  ],
];

export function buildSampleLessonsExcelBuffer(): Uint8Array {
  const worksheet = XLSX.utils.aoa_to_sheet(SAMPLE_LESSON_ROWS);
  worksheet['!cols'] = [
    { wch: 12 }, // lessonOrder
    { wch: 28 }, // lessonTitle
    { wch: 36 }, // lessonDescription
    { wch: 26 }, // readingTitle
    { wch: 34 }, // readingHanzi
    { wch: 36 }, // readingPinyin
    { wch: 36 }, // readingMeaning
    { wch: 12 }, // published
    { wch: 26 }, // grammarTitle
    { wch: 24 }, // grammarStructure
    { wch: 38 }, // grammarExplanation
    { wch: 22 }, // grammarExampleHanzi
    { wch: 24 }, // grammarExamplePinyin
    { wch: 26 }, // grammarExampleMeaning
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'BaiHoc');
  const raw = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }) as
    | ArrayBuffer
    | Uint8Array
    | number[];
  return new Uint8Array(raw);
}

export function buildSampleLessonsCSV(): string {
  return `\uFEFF${Papa.unparse(SAMPLE_LESSON_ROWS)}`;
}

export const SAMPLE_IMPORT_CSV = `hanzi,pinyin,meaning,exampleHanzi,examplePinyin,exampleMeaning,sentenceTokens
朋友,péngyou,Bạn bè,他是我的好朋友。,Tā shì wǒ de hǎo péngyou.,Anh ấy là bạn tốt của tôi.,他|是|我的|好|朋友。
学习,xuéxí,Học tập,我每天学习汉语。,Wǒ měitiān xuéxí Hànyǔ.,Tôi học tiếng Trung mỗi ngày.,我|每天|学习|汉语。`;

const SAMPLE_WORD_ROWS = [
  [...WORD_CSV_HEADERS],
  [
    '朋友',
    'péngyou',
    'Bạn bè',
    '他是我的好朋友。',
    'Tā shì wǒ de hǎo péngyou.',
    'Anh ấy là bạn tốt của tôi.',
    '他|是|我的|好|朋友。',
  ],
  [
    '学习',
    'xuéxí',
    'Học tập',
    '我每天学习汉语。',
    'Wǒ měitiān xuéxí Hànyǔ.',
    'Tôi học tiếng Trung mỗi ngày.',
    '我|每天|学习|汉语。',
  ],
];

export function buildSampleWordsExcelBuffer(): Uint8Array {
  const worksheet = XLSX.utils.aoa_to_sheet(SAMPLE_WORD_ROWS);
  worksheet['!cols'] = [
    { wch: 12 }, // hanzi
    { wch: 14 }, // pinyin
    { wch: 22 }, // meaning
    { wch: 24 }, // exampleHanzi
    { wch: 28 }, // examplePinyin
    { wch: 30 }, // exampleMeaning
    { wch: 24 }, // sentenceTokens
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'TuMoiHSK');
  const raw = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }) as
    | ArrayBuffer
    | Uint8Array
    | number[];
  return new Uint8Array(raw);
}

export function buildSampleWordsCSV(): string {
  return `\uFEFF${SAMPLE_IMPORT_CSV}`;
}

// ============================================================================
// HOT EXAMS IMPORT (27 COLUMNS · SHEET "DeThi")
// ============================================================================

import type {
  HotExamOption,
  HotExamOptionKey,
  HotExamQuestion,
  ManagedHotExam,
} from '../types/hsk';

export const HOT_EXAM_IMPORT_HEADERS = [
  'examKey',
  'examTitle',
  'hskLevel',
  'durationMinutes',
  'published',
  'skill',
  'part',
  'questionNo',
  'audioUrl',
  'imageUrl',
  'stem',
  'stemPinyin',
  'question',
  'optionA',
  'optionB',
  'optionC',
  'optionD',
  'optionE',
  'optionF',
  'optionAImage',
  'optionBImage',
  'optionCImage',
  'optionDImage',
  'optionEImage',
  'optionFImage',
  'correct',
  'explanation',
] as const;

export const HOT_EXAM_OPTION_KEYS: readonly HotExamOptionKey[] = ['A', 'B', 'C', 'D', 'E', 'F'];

export const HOT_EXAM_FORM_MISSING_FILE_COLUMNS: readonly string[] = [
  'examTitle',
  'skill',
  'part',
  'questionNo',
  'audioUrl',
  'imageUrl',
  'stem',
  'stemPinyin',
  'question',
  'optionA',
  'optionB',
  'optionC',
  'optionD',
  'optionE',
  'optionF',
  'optionAImage',
  'optionBImage',
  'optionCImage',
  'optionDImage',
  'optionEImage',
  'optionFImage',
  'correct',
  'explanation',
];

export interface ParsedHotExamPreviewItem {
  examKey: string;
  exam: ManagedHotExam;
  questions: HotExamQuestion[];
  listeningCount: number;
  readingCount: number;
  missingAudioCount: number;
  firstLine: number;
  warnings: string[];
}

export interface HotExamImportParseResult {
  exams: ParsedHotExamPreviewItem[];
  totalQuestions: number;
  totalListening: number;
  totalReading: number;
  missingAudioCount: number;
  errors: string[];
  warnings: string[];
}

const HOT_EXAM_CANONICAL_HEADER_MAP: Record<string, string> = Object.fromEntries(
  HOT_EXAM_IMPORT_HEADERS.map((h) => [h.toLowerCase(), h]),
);

function canonicalizeHotExamHeader(rawHeader: string): string {
  const trimmed = stripBom(rawHeader).trim();
  return HOT_EXAM_CANONICAL_HEADER_MAP[trimmed.toLowerCase()] ?? trimmed;
}

function sanitizeHotExamRow(rawRow: Record<string, unknown>): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(rawRow)) {
    const cleanKey = canonicalizeHotExamHeader(key);
    if (!cleanKey) continue;
    if (typeof value === 'string') {
      clean[cleanKey] = value.trim() === '' ? '' : value;
    } else {
      clean[cleanKey] = value ?? '';
    }
  }
  return clean;
}

export function buildHotExamDocId(examKey: string): string {
  const slug = examKey
    .trim()
    .replace(/[^a-zA-Z0-9_\-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 96);
  return `exam_${slug || 'import'}`;
}

export function buildUniqueHotExamCopy(
  baseExam: ManagedHotExam,
  existingExams: Pick<ManagedHotExam, 'id' | 'code'>[],
): { id: string; code: string } {
  const usedIds = new Set(existingExams.map((e) => e.id.toLowerCase()));
  const usedCodes = new Set(existingExams.map((e) => e.code.trim().toLowerCase()));

  let suffix = 2;
  while (suffix < 1000) {
    const candidateCode = `${baseExam.code.slice(0, 26)}_${suffix}`;
    const candidateId = `${buildHotExamDocId(candidateCode)}_${Date.now().toString(36).slice(-4)}`;
    if (!usedCodes.has(candidateCode.toLowerCase()) && !usedIds.has(candidateId.toLowerCase())) {
      return { id: candidateId.slice(0, 120), code: candidateCode.slice(0, 32) };
    }
    suffix += 1;
  }
  const fallback = Date.now().toString(36);
  return {
    id: `${baseExam.id.slice(0, 100)}_${fallback}`,
    code: `${baseExam.code.slice(0, 24)}_${fallback}`.slice(0, 32),
  };
}

interface IndexedHotExamRow {
  line: number;
  row: Record<string, unknown>;
}

interface ValidatedHotExamQuestionRow {
  line: number;
  examKey: string;
  skill: 'listening' | 'reading';
  part: number;
  questionNo: number;
  audioUrl: string;
  imageUrl: string;
  stem: string;
  stemPinyin: string;
  question: string;
  options: HotExamOption[];
  correct: HotExamOptionKey;
  explanation: string;
  rawRow: Record<string, unknown>;
}

function parseStrictIntInRange(
  raw: unknown,
  min: number,
  max: number,
): { ok: true; empty: true } | { ok: true; empty: false; value: number } | { ok: false; rawStr: string } {
  const rawStr = String(raw ?? '').trim();
  if (!rawStr) return { ok: true, empty: true };
  if (!/^-?\d+$/.test(rawStr)) return { ok: false, rawStr };
  const num = Number(rawStr);
  if (!Number.isSafeInteger(num) || num < min || num > max) {
    return { ok: false, rawStr };
  }
  return { ok: true, empty: false, value: num };
}

function processHotExamImportRows(
  rowsWithLine: IndexedHotExamRow[],
  fields: string[],
  preErrors: string[] = [],
): HotExamImportParseResult {
  const errors: string[] = [...preErrors];
  const warnings: string[] = [];
  const canonicalFields = fields.map((f) => canonicalizeHotExamHeader(f));

  const requiredCols = ['examKey', 'skill', 'part', 'questionNo', 'correct'];
  const missingCols = requiredCols.filter((c) => !canonicalFields.includes(c));
  if (missingCols.length > 0) {
    return {
      exams: [],
      totalQuestions: 0,
      totalListening: 0,
      totalReading: 0,
      missingAudioCount: 0,
      errors: [
        ...errors,
        `Dòng 1: Thiếu cột bắt buộc (${missingCols.join(', ')}). Vui lòng dùng đúng file mẫu sheet "DeThi".`,
      ],
      warnings: [],
    };
  }

  const nonBlankRows = rowsWithLine.filter((item) => !isRowAllBlank(item.row));
  if (nonBlankRows.length === 0) {
    return {
      exams: [],
      totalQuestions: 0,
      totalListening: 0,
      totalReading: 0,
      missingAudioCount: 0,
      errors:
        errors.length > 0
          ? errors
          : ['File chưa có dữ liệu câu hỏi đề thi (chỉ có tiêu đề hoặc dòng trống).'],
      warnings: [],
    };
  }

  const groupedRows = new Map<string, IndexedHotExamRow[]>();
  const validatedByGroup = new Map<string, ValidatedHotExamQuestionRow[]>();

  for (const item of nonBlankRows) {
    const { line, row } = item;
    const examKey = normalizeCellSingleline(row.examKey).slice(0, 32);
    if (!examKey) {
      errors.push(`Dòng ${line}: Thiếu examKey.`);
      continue;
    }

    const groupAll = groupedRows.get(examKey);
    if (groupAll) groupAll.push(item);
    else groupedRows.set(examKey, [item]);

    const levelCheck = parseStrictIntInRange(row.hskLevel, 1, 9);
    if (!levelCheck.ok) {
      errors.push(`Dòng ${line}: hskLevel ("${levelCheck.rawStr}") phải là số nguyên từ 1 đến 9.`);
    }

    const durationCheck = parseStrictIntInRange(row.durationMinutes, 1, 600);
    if (!durationCheck.ok) {
      errors.push(
        `Dòng ${line}: durationMinutes ("${durationCheck.rawStr}") phải là số nguyên từ 1 đến 600.`,
      );
    }

    const rawSkill = normalizeCellSingleline(row.skill).toLowerCase();
    if (rawSkill !== 'listening' && rawSkill !== 'reading') {
      errors.push(`Dòng ${line}: skill ("${rawSkill || 'trống'}") chỉ nhận "listening" hoặc "reading".`);
      continue;
    }
    const skill: 'listening' | 'reading' = rawSkill;

    const partCheck = parseStrictIntInRange(row.part, 1, 4);
    if (!partCheck.ok || partCheck.empty) {
      const displayVal = partCheck.ok ? 'trống' : partCheck.rawStr;
      errors.push(`Dòng ${line}: part ("${displayVal}") phải là số nguyên từ 1 đến 4.`);
      continue;
    }

    const qNoCheck = parseStrictIntInRange(row.questionNo, 1, 500);
    if (!qNoCheck.ok || qNoCheck.empty) {
      const displayVal = qNoCheck.ok ? 'trống' : qNoCheck.rawStr;
      errors.push(`Dòng ${line}: questionNo ("${displayVal}") phải là số nguyên từ 1 đến 500.`);
      continue;
    }

    const options: HotExamOption[] = [];
    for (const key of HOT_EXAM_OPTION_KEYS) {
      const text = normalizeCellMultiline(row[`option${key}`]).slice(0, 1000);
      const imageUrl = normalizeCellSingleline(row[`option${key}Image`]).slice(0, 1000);
      if (text !== '' || imageUrl !== '') {
        options.push({ key, text, imageUrl });
      }
    }

    if (options.length === 0) {
      errors.push(
        `Dòng ${line}: Câu ${qNoCheck.value} chưa có đáp án nào từ A đến F có nội dung (chữ hoặc ảnh).`,
      );
      continue;
    }

    const rawCorrect = normalizeCellSingleline(row.correct).toUpperCase();
    const populatedKeys = options.map((o) => o.key);
    if (!populatedKeys.includes(rawCorrect as HotExamOptionKey)) {
      errors.push(
        `Dòng ${line}: correct ("${rawCorrect || 'trống'}") phải là một trong các đáp án có nội dung (${populatedKeys.join(', ')}).`,
      );
      continue;
    }

    const validatedRow: ValidatedHotExamQuestionRow = {
      line,
      examKey,
      skill,
      part: partCheck.value,
      questionNo: qNoCheck.value,
      audioUrl: normalizeCellSingleline(row.audioUrl).slice(0, 1000),
      imageUrl: normalizeCellSingleline(row.imageUrl).slice(0, 1000),
      stem: normalizeCellMultiline(row.stem).slice(0, 4000),
      stemPinyin: normalizeCellMultiline(row.stemPinyin).slice(0, 4000),
      question: normalizeCellMultiline(row.question).slice(0, 2000),
      options,
      correct: rawCorrect as HotExamOptionKey,
      explanation: normalizeCellMultiline(row.explanation).slice(0, 3000),
      rawRow: row,
    };

    const existingList = validatedByGroup.get(examKey);
    if (existingList) existingList.push(validatedRow);
    else validatedByGroup.set(examKey, [validatedRow]);
  }

  const exams: ParsedHotExamPreviewItem[] = [];
  let totalQuestions = 0;
  let totalListening = 0;
  let totalReading = 0;
  let totalMissingAudio = 0;

  for (const [examKey, groupAllRows] of groupedRows.entries()) {
    const validRows = validatedByGroup.get(examKey) || [];
    if (validRows.length === 0) continue;

    const pickFirstMeta = (key: string): string => {
      for (const item of groupAllRows) {
        const val = normalizeCellSingleline(item.row[key]);
        if (val !== '') return val;
      }
      return '';
    };

    const pickFirstPublishedRaw = (): unknown => {
      for (const item of groupAllRows) {
        const raw = item.row.published;
        if (typeof raw === 'boolean' || typeof raw === 'number') return raw;
        if (String(raw ?? '').trim() !== '') return raw;
      }
      return '';
    };

    const examTitle = pickFirstMeta('examTitle').slice(0, 200);
    const levelParse = parseStrictIntInRange(pickFirstMeta('hskLevel'), 1, 9);
    const hskLevel = levelParse.ok && !levelParse.empty ? levelParse.value : 1;

    const durationParse = parseStrictIntInRange(pickFirstMeta('durationMinutes'), 1, 600);
    const durationMinutes =
      durationParse.ok && !durationParse.empty ? durationParse.value : 40;

    const isPublished = parsePublishedFlag(pickFirstPublishedRaw());
    const examId = buildHotExamDocId(examKey);

    const sortedRows = [...validRows].sort(
      (a, b) => a.questionNo - b.questionNo || a.line - b.line,
    );

    const itemWarnings: string[] = [];
    const seenQNo = new Set<number>();
    let listeningCount = 0;
    let readingCount = 0;
    let missingAudioCount = 0;

    const questions: HotExamQuestion[] = sortedRows.map((item, idx) => {
      if (seenQNo.has(item.questionNo)) {
        const dupMsg = `Dòng ${item.line} (${examKey}): Trùng questionNo = ${item.questionNo}.`;
        warnings.push(dupMsg);
        itemWarnings.push(dupMsg);
      }
      seenQNo.add(item.questionNo);

      if (item.skill === 'listening') {
        listeningCount += 1;
        if (!item.audioUrl) {
          missingAudioCount += 1;
          const warnMsg = `Dòng ${item.line} (${examKey} - Câu ${item.questionNo}): Thiếu file nghe`;
          warnings.push(warnMsg);
          itemWarnings.push(warnMsg);
        }
      } else {
        readingCount += 1;
      }

      return {
        id: `q_${item.questionNo}_${idx + 1}`,
        examId,
        examKey,
        skill: item.skill,
        part: item.part,
        questionNo: item.questionNo,
        audioUrl: item.audioUrl,
        imageUrl: item.imageUrl,
        stem: item.stem,
        stemPinyin: item.stemPinyin,
        question: item.question,
        options: item.options,
        correct: item.correct,
        explanation: item.explanation,
      };
    });

    const skills: { label: string }[] = [];
    if (listeningCount > 0) skills.push({ label: `Nghe · ${listeningCount} câu` });
    if (readingCount > 0) skills.push({ label: `Đọc · ${readingCount} câu` });

    const exam: ManagedHotExam = {
      id: examId,
      code: examKey,
      ...(examTitle ? { title: examTitle } : {}),
      hskLevel,
      versionTag: '3.0',
      publisher: 'Hán Ngữ HSK',
      durationMinutes,
      questionCount: Math.min(300, questions.length),
      views: 0,
      skills,
      isPublished,
      hasQuestions: true,
    };

    totalQuestions += questions.length;
    totalListening += listeningCount;
    totalReading += readingCount;
    totalMissingAudio += missingAudioCount;

    exams.push({
      examKey,
      exam,
      questions,
      listeningCount,
      readingCount,
      missingAudioCount,
      firstLine: groupAllRows[0].line,
      warnings: itemWarnings,
    });
  }

  return {
    exams,
    totalQuestions,
    totalListening,
    totalReading,
    missingAudioCount: totalMissingAudio,
    errors,
    warnings,
  };
}

export function parseBulkHotExamsCSV(csvText: string): HotExamImportParseResult {
  const cleanText = stripBom(csvText);
  if (!cleanText.trim()) {
    return {
      exams: [],
      totalQuestions: 0,
      totalListening: 0,
      totalReading: 0,
      missingAudioCount: 0,
      errors: ['File CSV trống, không có dữ liệu đề thi.'],
      warnings: [],
    };
  }

  const parsed = Papa.parse<Record<string, unknown>>(cleanText, {
    header: true,
    skipEmptyLines: true,
    delimitersToGuess: [',', ';', '\t'],
    transformHeader: (header) => canonicalizeHotExamHeader(header),
  });

  const preErrors: string[] = [];
  const startLines = computeDataRowStartLines(cleanText);

  for (const parseErr of parsed.errors) {
    const lineNum =
      typeof parseErr.row === 'number' ? (startLines[parseErr.row] ?? parseErr.row + 2) : 1;
    preErrors.push(`Dòng ${lineNum}: Lỗi cú pháp CSV (${parseErr.message}).`);
  }

  const fields = (parsed.meta.fields || []).map((f) => canonicalizeHotExamHeader(f));
  const rowsWithLine: IndexedHotExamRow[] = (parsed.data || []).map((rawRow, idx) => ({
    line: startLines[idx] ?? idx + 2,
    row: sanitizeHotExamRow(rawRow),
  }));

  return processHotExamImportRows(rowsWithLine, fields, preErrors);
}

export function parseBulkHotExamsExcelBuffer(
  buffer: ArrayBuffer | Uint8Array,
): HotExamImportParseResult {
  try {
    const workbook = XLSX.read(buffer, { type: 'array' });
    if (workbook.SheetNames.length === 0) {
      return {
        exams: [],
        totalQuestions: 0,
        totalListening: 0,
        totalReading: 0,
        missingAudioCount: 0,
        errors: ['File Excel không có trang tính (sheet) nào.'],
        warnings: [],
      };
    }

    const targetSheetName = workbook.SheetNames.includes('DeThi')
      ? 'DeThi'
      : workbook.SheetNames[0];
    const sheet = workbook.Sheets[targetSheetName];

    const headerRows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      defval: '',
    });
    const fields = Array.isArray(headerRows[0])
      ? headerRows[0].map((cell) => canonicalizeHotExamHeader(String(cell ?? ''))).filter(Boolean)
      : [];

    const rawObjects = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
      defval: '',
    });

    const rowsWithLine: IndexedHotExamRow[] = rawObjects.map((rawObj, idx) => {
      const sheetRowNum = (rawObj as { __rowNum__?: number }).__rowNum__;
      const line = typeof sheetRowNum === 'number' ? sheetRowNum + 1 : idx + 2;
      return {
        line,
        row: sanitizeHotExamRow(rawObj),
      };
    });

    return processHotExamImportRows(rowsWithLine, fields);
  } catch {
    return {
      exams: [],
      totalQuestions: 0,
      totalListening: 0,
      totalReading: 0,
      missingAudioCount: 0,
      errors: ['Không thể đọc file Excel. Vui lòng kiểm tra định dạng .xlsx hoặc .xls hợp lệ.'],
      warnings: [],
    };
  }
}

const SAMPLE_HOT_EXAM_ROWS = [
  [...HOT_EXAM_IMPORT_HEADERS],
  [
    'HSK1_2026_01',
    'Đề thi thử HSK 1 chuẩn 3.0 · Số 01',
    1,
    35,
    'TRUE',
    'listening',
    1,
    1,
    'https://example.com/audio/hsk1_q1.mp3',
    '',
    '你好，请问你叫什么名字？\n我叫李明。',
    'Nǐ hǎo, qǐngwèn nǐ jiào shénme míngzi?\nWǒ jiào Lǐ Míng.',
    'Người nói tên là gì?',
    'Lý Minh (李明)',
    'Vương Hoa (王华)',
    'Trương Vĩ (张伟)',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    'A',
    'Trong đoạn hội thoại có câu "我叫李明" (Tôi tên là Lý Minh).',
  ],
  [
    'HSK1_2026_01',
    '',
    '',
    '',
    '',
    'listening',
    2,
    2,
    '',
    '',
    '今天我想去书店买书。',
    'Jīntiān wǒ xiǎng qù shūdiàn mǎi shū.',
    'Hôm nay nhân vật muốn đi đâu?',
    'Hiệu sách',
    'Bệnh viện',
    '',
    '',
    '',
    '',
    'https://example.com/images/bookstore.png',
    'https://example.com/images/hospital.png',
    '',
    '',
    '',
    '',
    'A',
    'Câu nghe có từ 书店 (hiệu sách), nên đáp án A đúng.',
  ],
  [
    'HSK1_2026_01',
    '',
    '',
    '',
    '',
    'reading',
    1,
    3,
    '',
    '',
    '他每天早上七点喝一杯热茶。\n然后去学校上课。',
    'Tā měitiān zǎoshang qī diǎn hē yì bēi rè chá.\nRánhòu qù xuéxiào shàngkè.',
    'Anh ấy làm gì lúc 7 giờ sáng?',
    'Uống trà nóng',
    'Đi siêu thị',
    'Ngủ dậy muộn',
    'Xem phim',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    'A',
    'Đoạn văn nêu rõ "七点喝一杯热茶" (7 giờ uống một cốc trà nóng).',
  ],
];

export function buildSampleHotExamsExcelBuffer(): Uint8Array {
  const worksheet = XLSX.utils.aoa_to_sheet(SAMPLE_HOT_EXAM_ROWS);
  worksheet['!cols'] = [
    { wch: 16 }, // examKey
    { wch: 34 }, // examTitle
    { wch: 10 }, // hskLevel
    { wch: 16 }, // durationMinutes
    { wch: 11 }, // published
    { wch: 12 }, // skill
    { wch: 8 }, // part
    { wch: 12 }, // questionNo
    { wch: 34 }, // audioUrl
    { wch: 30 }, // imageUrl
    { wch: 34 }, // stem
    { wch: 34 }, // stemPinyin
    { wch: 28 }, // question
    { wch: 20 }, // optionA
    { wch: 20 }, // optionB
    { wch: 20 }, // optionC
    { wch: 20 }, // optionD
    { wch: 16 }, // optionE
    { wch: 16 }, // optionF
    { wch: 30 }, // optionAImage
    { wch: 30 }, // optionBImage
    { wch: 24 }, // optionCImage
    { wch: 24 }, // optionDImage
    { wch: 24 }, // optionEImage
    { wch: 24 }, // optionFImage
    { wch: 10 }, // correct
    { wch: 36 }, // explanation
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'DeThi');
  const raw = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }) as
    | ArrayBuffer
    | Uint8Array
    | number[];
  return new Uint8Array(raw);
}

export function buildSampleHotExamsCSV(): string {
  return `\uFEFF${Papa.unparse(SAMPLE_HOT_EXAM_ROWS)}`;
}

export function downloadExcelFile(filename: string, bytes: Uint8Array): void {
  const bufferCopy = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(bufferCopy).set(bytes);
  const blob = new Blob([bufferCopy], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
