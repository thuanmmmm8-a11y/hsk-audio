import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import {
  HOT_EXAM_FORM_MISSING_FILE_COLUMNS,
  HOT_EXAM_IMPORT_HEADERS,
  SAMPLE_IMPORT_CSV,
  buildSampleHotExamsCSV,
  buildSampleHotExamsExcelBuffer,
  buildSampleLessonsCSV,
  buildSampleLessonsExcelBuffer,
  buildSampleWordsCSV,
  buildSampleWordsExcelBuffer,
  buildUniqueHotExamCopy,
  parseBulkHotExamsCSV,
  parseBulkHotExamsExcelBuffer,
  parseBulkLessonsCSV,
  parseBulkLessonsExcelBuffer,
  parseBulkWordsCSV,
  parseBulkWordsExcelBuffer,
  parsePublishedFlag,
} from './csvImport';

test('parsePublishedFlag handles boolean, number, and TRUE/true/1/có strings', () => {
  assert.equal(parsePublishedFlag(true), true);
  assert.equal(parsePublishedFlag(false), false);
  assert.equal(parsePublishedFlag(1), true);
  assert.equal(parsePublishedFlag(0), false);
  assert.equal(parsePublishedFlag('TRUE'), true);
  assert.equal(parsePublishedFlag('true'), true);
  assert.equal(parsePublishedFlag(' 1 '), true);
  assert.equal(parsePublishedFlag('Có'), true);
  assert.equal(parsePublishedFlag('FALSE'), false);
  assert.equal(parsePublishedFlag('0'), false);
  assert.equal(parsePublishedFlag('không'), false);
  assert.equal(parsePublishedFlag(''), false);
});

test('buildSampleLessonsExcelBuffer generates valid BaiHoc xlsx and round-trips through parseBulkLessonsExcelBuffer', () => {
  const bytes = buildSampleLessonsExcelBuffer();
  assert.ok(bytes instanceof Uint8Array);
  assert.equal(bytes[0], 0x50);
  assert.equal(bytes[1], 0x4b);
  assert.equal(bytes[2], 0x03);
  assert.equal(bytes[3], 0x04);

  const wb = XLSX.read(bytes, { type: 'array' });
  assert.deepEqual(wb.SheetNames, ['BaiHoc']);

  const result = parseBulkLessonsExcelBuffer(bytes, 1, 'admin_uid_1', 'xls1');
  assert.equal(result.errors.length, 0);
  assert.equal(result.warnings.length, 0);
  assert.equal(result.lessons.length, 2);

  const l1 = result.lessons[0].lesson;
  assert.equal(l1.order, 1);
  assert.equal(l1.title, 'Bài 1: Chào hỏi & Làm quen');
  assert.equal(l1.readingHanzi, 'A: 你好！我叫小明。\nB: 你好！认识你很高兴。');
  assert.equal(l1.isPublished, true);
  assert.equal(l1.grammars.length, 2);

  const l2 = result.lessons[1].lesson;
  assert.equal(l2.order, 2);
  assert.equal(l2.isPublished, true);
  assert.equal(l2.grammars.length, 0);
});

test('parseBulkLessonsExcelBuffer falls back to first sheet, handles boolean published, and skips whitespace-only rows', () => {
  const ws = XLSX.utils.aoa_to_sheet([
    [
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
    ],
    [1, 'Bài 1 Excel', 'Mô tả', 'Đọc', 'A\nB', 'a\nb', '1\n2', true, 'NP1', 'S+V', 'GT', '我。', 'Wǒ.', 'Tôi.'],
    ['   ', '', '  ', '', '', '', '', '', '', '', '', '', '', ''],
    [2, 'Bài 2 Excel', 'Mô tả 2', 'Đọc 2', 'C', 'c', '3', false, '', '', '', '', '', ''],
  ]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'SheetCustom');
  const buf = new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer);

  const result = parseBulkLessonsExcelBuffer(buf, 3, 'admin_2', 'xls2');
  assert.equal(result.errors.length, 0);
  assert.equal(result.lessons.length, 2);
  assert.equal(result.lessons[0].lesson.isPublished, true);
  assert.equal(result.lessons[1].lesson.isPublished, false);
  assert.equal(result.lessons[1].firstLine, 4);
});

test('buildSampleLessonsCSV and parseBulkLessonsCSV support comma and Vietnam-locale semicolon delimiters', () => {
  const sampleCsv = buildSampleLessonsCSV();
  assert.ok(sampleCsv.startsWith('\uFEFF'));

  const result = parseBulkLessonsCSV(sampleCsv, 2, 'admin_uid_1', 'test1');
  assert.equal(result.errors.length, 0);
  assert.equal(result.warnings.length, 0);
  assert.equal(result.lessons.length, 2);

  const semicolonCsv = [
    '\uFEFFlessonOrder;lessonTitle;lessonDescription;readingTitle;readingHanzi;readingPinyin;readingMeaning;published;grammarTitle;grammarStructure;grammarExplanation;grammarExampleHanzi;grammarExamplePinyin;grammarExampleMeaning',
    '1;Bài 1 dấu chấm phẩy;Mô tả;Đọc;"Dòng 1\nDòng 2";"Dòng 1\nDòng 2";"Dòng 1\nDòng 2";TRUE;NP 1;S+V;GT;我。;Wǒ.;Tôi.',
  ].join('\n');

  const semiRes = parseBulkLessonsCSV(semicolonCsv, 1, 'admin_1', 'semi');
  assert.equal(semiRes.errors.length, 0);
  assert.equal(semiRes.lessons.length, 1);
  assert.equal(semiRes.lessons[0].lesson.title, 'Bài 1 dấu chấm phẩy');
  assert.equal(semiRes.lessons[0].lesson.readingHanzi, 'Dòng 1\nDòng 2');
  assert.equal(semiRes.lessons[0].lesson.grammars.length, 1);
});

test('parseBulkLessonsCSV trims BOM and headers, picks first non-empty metadata, and warns without blocking on mismatched reading line counts', () => {
  const csv = [
    '\uFEFF lessonOrder , lessonTitle , lessonDescription , readingTitle , readingHanzi , readingPinyin , readingMeaning , published , grammarTitle , grammarStructure , grammarExplanation , grammarExampleHanzi , grammarExamplePinyin , grammarExampleMeaning ',
    '3,"","",Bài đọc 3,"Dòng 1\nDòng 2","Dòng 1","Dòng 1\nDòng 2",FALSE,Ngữ pháp A,S+V,Giải thích A,我吃。,Wǒ chī.,Tôi ăn.',
    '3,Bài 3: Tiêu đề từ dòng sau,Mô tả 3,,,,,,Ngữ pháp B,S+O,Giải thích B,他喝。,Tā hē.,Anh ấy uống.',
  ].join('\n');

  const result = parseBulkLessonsCSV(csv, 1, 'admin_1', 't2');
  assert.equal(result.errors.length, 0);
  assert.equal(result.lessons.length, 1);
  assert.equal(result.warnings.length, 1);
  assert.match(result.warnings[0], /Hanzi: 2, Pinyin: 1, Nghĩa: 2/);

  const lesson = result.lessons[0].lesson;
  assert.equal(lesson.order, 3);
  assert.equal(lesson.title, 'Bài 3: Tiêu đề từ dòng sau');
  assert.equal(lesson.isPublished, false);
  assert.equal(lesson.grammars.length, 2);
  assert.equal(lesson.grammars[0].title, 'Ngữ pháp A');
  assert.equal(lesson.grammars[1].title, 'Ngữ pháp B');
});

test('parseBulkLessonsCSV reports accurate line numbers for non-integer lessonOrder and missing lessonTitle', () => {
  const csv = [
    'lessonOrder,lessonTitle,lessonDescription,readingTitle,readingHanzi,readingPinyin,readingMeaning,published,grammarTitle,grammarStructure,grammarExplanation,grammarExampleHanzi,grammarExamplePinyin,grammarExampleMeaning',
    '1,Bài 1,,"Đọc 1","Dòng 1\nDòng 2","Dòng 1\nDòng 2","Dòng 1\nDòng 2",1,,,,,,',
    'abc,Bài lỗi 1,,,,,,,,,,,,',
    '2,"",,,,,,,,,,,,',
  ].join('\n');

  const result = parseBulkLessonsCSV(csv, 1, 'admin_1', 't3');
  assert.equal(result.lessons.length, 1);
  assert.equal(result.errors.length, 2);
  assert.match(result.errors[0], /^Dòng 3:/);
  assert.match(result.errors[1], /^Dòng 4:/);
});

test('buildSampleWordsExcelBuffer and parseBulkWordsExcelBuffer round-trip TuMoiHSK xlsx words accurately', () => {
  const bytes = buildSampleWordsExcelBuffer();
  assert.ok(bytes instanceof Uint8Array);
  assert.equal(bytes[0], 0x50);
  assert.equal(bytes[1], 0x4b);
  assert.equal(bytes[2], 0x03);
  assert.equal(bytes[3], 0x04);

  const wb = XLSX.read(bytes, { type: 'array' });
  assert.deepEqual(wb.SheetNames, ['TuMoiHSK']);

  const result = parseBulkWordsExcelBuffer(bytes, 'hsk1_bai_2', 1, 1, 'xls');
  assert.equal(result.errors.length, 0);
  assert.equal(result.words.length, 2);
  assert.equal(result.words[0].hanzi, '朋友');
  assert.deepEqual(result.words[0].sentenceTokens, ['他', '是', '我的', '好', '朋友。']);
  assert.equal(result.words[1].hanzi, '学习');
});

test('parseBulkWordsExcelBuffer falls back to first sheet, normalizes headers case-insensitively, skips blank rows, and allows empty sentenceTokens', () => {
  const ws = XLSX.utils.aoa_to_sheet([
    [' Hanzi ', 'PINYIN', 'Meaning', 'exampleHanzi', 'examplePinyin', 'exampleMeaning', 'SentenceTokens'],
    ['老师', 'lǎoshī', 'Giáo viên', '她是老师。', 'Tā shì lǎoshī.', 'Cô ấy là giáo viên.', ''],
    ['   ', '', '  ', '', '', '', ''],
  ]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'SheetOther');
  const buf = new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer);

  const result = parseBulkWordsExcelBuffer(buf, 'hsk1_bai_3', 1, 1, 'xls2');
  assert.equal(result.errors.length, 0);
  assert.equal(result.words.length, 1);
  assert.equal(result.words[0].hanzi, '老师');
  assert.deepEqual(result.words[0].sentenceTokens, ['她', '是', '老', '师。']);
});

test('buildSampleWordsCSV and parseBulkWordsCSV support comma, semicolon, and tab delimiters without breaking | in sentenceTokens', () => {
  const sampleCsv = buildSampleWordsCSV();
  assert.ok(sampleCsv.startsWith('\uFEFF'));

  const commaCsv = `${SAMPLE_IMPORT_CSV}\n"学生",xuésheng,"Học sinh, sinh viên",我是学生。,Wǒ shì xuésheng.,Tôi là học sinh.,我|是|学生。`;
  const commaRes = parseBulkWordsCSV(commaCsv, 'hsk1_bai_2', 1, 1, 't1');
  assert.equal(commaRes.errors.length, 0);
  assert.equal(commaRes.words.length, 3);
  assert.deepEqual(commaRes.words[0].sentenceTokens, ['他', '是', '我的', '好', '朋友。']);
  assert.equal(commaRes.words[2].meaning, 'Học sinh, sinh viên');

  const semicolonCsv =
    '\uFEFF Hanzi ; Pinyin ; Meaning ; exampleHanzi ; examplePinyin ; exampleMeaning ; sentenceTokens \n' +
    '朋友;péngyou;Bạn bè;他是我的好朋友。;Tā shì wǒ de hǎo péngyou.;Anh ấy là bạn tốt của tôi.;他|是|我的|好|朋友。\n' +
    '   ;   ;   ;   ;   ;   ;   \n' +
    '书;shū;Sách;我看书。;Wǒ kàn shū.;Tôi đọc sách.;';
  const semiRes = parseBulkWordsCSV(semicolonCsv, 'hsk1_bai_2', 1, 1, 't2');
  assert.equal(semiRes.errors.length, 0);
  assert.equal(semiRes.words.length, 2);
  assert.deepEqual(semiRes.words[0].sentenceTokens, ['他', '是', '我的', '好', '朋友。']);
  assert.deepEqual(semiRes.words[1].sentenceTokens, ['我', '看', '书。']);

  const tabPasted =
    'hanzi\tpinyin\tmeaning\texampleHanzi\texamplePinyin\texampleMeaning\tsentenceTokens\n' +
    '喝茶\thē chá\tUống trà\t我喜欢喝茶。\tWǒ xǐhuan hē chá.\tTôi thích uống trà.\t我|喜欢|喝茶。';
  const tabRes = parseBulkWordsCSV(tabPasted, 'hsk1_bai_2', 1, 1, 't3');
  assert.equal(tabRes.errors.length, 0);
  assert.equal(tabRes.words.length, 1);
  assert.equal(tabRes.words[0].hanzi, '喝茶');
  assert.deepEqual(tabRes.words[0].sentenceTokens, ['我', '喜欢', '喝茶。']);
});

test('HOT_EXAM_IMPORT_HEADERS defines exact 27 columns and sample workbook builds sheet DeThi', () => {
  assert.equal(HOT_EXAM_IMPORT_HEADERS.length, 27);
  assert.equal(HOT_EXAM_FORM_MISSING_FILE_COLUMNS.length, 23);

  const bytes = buildSampleHotExamsExcelBuffer();
  assert.ok(bytes instanceof Uint8Array);
  assert.equal(bytes[0], 0x50);
  assert.equal(bytes[1], 0x4b);

  const wb = XLSX.read(bytes, { type: 'array' });
  assert.deepEqual(wb.SheetNames, ['DeThi']);

  const parsed = parseBulkHotExamsExcelBuffer(bytes);
  assert.equal(parsed.errors.length, 0);
  assert.equal(parsed.exams.length, 1);
  assert.equal(parsed.totalQuestions, 3);
  assert.equal(parsed.totalListening, 2);
  assert.equal(parsed.totalReading, 1);
  assert.equal(parsed.missingAudioCount, 1);
  assert.ok(parsed.warnings.some((w) => w.includes('Thiếu file nghe')));

  const examItem = parsed.exams[0];
  assert.equal(examItem.exam.code, 'HSK1_2026_01');
  assert.equal(examItem.exam.title, 'Đề thi thử HSK 1 chuẩn 3.0 · Số 01');
  assert.equal(examItem.exam.hskLevel, 1);
  assert.equal(examItem.exam.durationMinutes, 35);
  assert.equal(examItem.exam.isPublished, true);
  assert.equal(examItem.exam.hasQuestions, true);
  assert.equal(examItem.questions[0].stem, '你好，请问你叫什么名字？\n我叫李明。');
  assert.equal(examItem.questions[1].options.length, 2);
  assert.equal(examItem.questions[1].options[0].imageUrl, 'https://example.com/images/bookstore.png');
  assert.equal(examItem.questions[1].options[0].text, 'Hiệu sách');
});

test('parseBulkHotExamsExcelBuffer falls back to first sheet, takes first non-empty group metadata, sorts by questionNo, and handles missing stem/pinyin/question', () => {
  const ws = XLSX.utils.aoa_to_sheet([
    [...HOT_EXAM_IMPORT_HEADERS],
    [
      'H30001',
      '',
      '',
      '',
      '',
      'reading',
      2,
      10,
      '',
      '',
      '',
      '',
      '',
      'Văn bản A\nDòng 2',
      'Văn bản B',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      'b',
      'Giải thích chi tiết',
    ],
    ['  ', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', ''],
    [
      'H30001',
      'Bộ đề HSK 3 đọc hiểu',
      3,
      55,
      true,
      'reading',
      1,
      2,
      '',
      'https://example.com/img.png',
      'Đoạn văn\nxuống dòng',
      'Duànwén\nxuống dòng',
      'Chọn đáp án đúng',
      'Đáp án 1',
      '',
      'Đáp án 3',
      '',
      'Đáp án 5',
      'Đáp án 6',
      '',
      '',
      '',
      '',
      '',
      '',
      'F',
      'Dòng 1\nDòng 2',
    ],
  ]);

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'FirstCustomSheet');
  const buf = new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer);

  const res = parseBulkHotExamsExcelBuffer(buf);
  assert.equal(res.errors.length, 0);
  assert.equal(res.exams.length, 1);

  const { exam, questions } = res.exams[0];
  assert.equal(exam.code, 'H30001');
  assert.equal(exam.title, 'Bộ đề HSK 3 đọc hiểu');
  assert.equal(exam.hskLevel, 3);
  assert.equal(exam.durationMinutes, 55);
  assert.equal(exam.isPublished, true);
  assert.equal(questions.length, 2);
  // Sorted ascending by questionNo: 2 before 10
  assert.equal(questions[0].questionNo, 2);
  assert.deepEqual(
    questions[0].options.map((o) => o.key),
    ['A', 'C', 'E', 'F'],
  );
  assert.equal(questions[0].correct, 'F');
  assert.equal(questions[0].explanation, 'Dòng 1\nDòng 2');
  assert.equal(questions[1].questionNo, 10);
  assert.equal(questions[1].stem, '');
  assert.equal(questions[1].stemPinyin, '');
  assert.equal(questions[1].question, '');
  assert.equal(questions[1].options[0].text, 'Văn bản A\nDòng 2');
  assert.equal(questions[1].correct, 'B');
});

test('parseBulkHotExamsCSV handles BOM, semicolon delimiter, and exact validation errors with line numbers', () => {
  const sampleCsv = buildSampleHotExamsCSV();
  assert.ok(sampleCsv.startsWith('\uFEFF'));
  const sampleParsed = parseBulkHotExamsCSV(sampleCsv);
  assert.equal(sampleParsed.errors.length, 0);
  assert.equal(sampleParsed.totalQuestions, 3);

  const badCsv = [
    HOT_EXAM_IMPORT_HEADERS.join(';'),
    // Row 2: invalid skill
    'EX1;Đề 1;2;40;TRUE;speaking;1;1;;;;;;;;;;;;;;;A;;;;',
    // Row 3: invalid part (5)
    'EX1;Đề 1;2;40;TRUE;reading;5;2;;;;;;;;;;;;;;;A;;;;',
    // Row 4: invalid hskLevel (10) & correct points to empty option C
    'EX1;Đề 1;10;40;TRUE;reading;2;3;;;;;;Option A;;;;;;;;;;;C;',
  ].join('\n');

  const res = parseBulkHotExamsCSV(`\uFEFF${badCsv}`);
  assert.ok(res.errors.some((e) => e.startsWith('Dòng 2:') && e.includes('listening')));
  assert.ok(res.errors.some((e) => e.startsWith('Dòng 3:') && e.includes('1 đến 4')));
  assert.ok(res.errors.some((e) => e.startsWith('Dòng 4:') && e.includes('1 đến 9')));
  assert.ok(res.errors.some((e) => e.startsWith('Dòng 4:') && e.includes('correct')));
});

test('buildUniqueHotExamCopy avoids code and docId collisions', () => {
  const existing = [
    { id: 'exam_HSK1_01', code: 'HSK1_01' },
    { id: 'exam_HSK1_01_2', code: 'HSK1_01_2' },
  ];
  const copy = buildUniqueHotExamCopy(
    {
      id: 'exam_HSK1_01',
      code: 'HSK1_01',
      hskLevel: 1,
      versionTag: '3.0',
      publisher: 'Hán Ngữ HSK',
      durationMinutes: 40,
      questionCount: 10,
      views: 0,
      skills: [],
      isPublished: false,
    },
    existing,
  );
  assert.equal(copy.code, 'HSK1_01_3');
  assert.notEqual(copy.id, 'exam_HSK1_01');
});

