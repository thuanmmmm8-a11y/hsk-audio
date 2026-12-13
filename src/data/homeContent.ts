import type {
  HotExamSkillChip,
  ManagedBlogPost,
  ManagedHotExam,
  ManagedLetterEntry,
  ManagedSpotlightVocab,
  RubyToken,
  SiteHomeConfig,
} from '../types/hsk';

export type { HotExamSkillChip, RubyToken };
export type HotExamCardData = ManagedHotExam;
export type HomeBlogPost = ManagedBlogPost;
export type SpotlightVocabItem = ManagedSpotlightVocab;
export type LetterOrSlangEntry = ManagedLetterEntry;

export const HSK_HOT_EXAMS: ManagedHotExam[] = [
  {
    id: 'h10000',
    code: 'H10000',
    hskLevel: 1,
    versionTag: '2.0',
    publisher: 'Hanban',
    durationMinutes: 40,
    questionCount: 40,
    views: 12480,
    isPublished: true,
    skills: [
      { label: 'Nghe · 15 phút · 20 câu' },
      { label: 'Đọc · 17 phút · 20 câu' },
    ],
  },
  {
    id: 'h20000',
    code: 'H20000',
    hskLevel: 2,
    versionTag: '2.0',
    publisher: 'Hanban',
    durationMinutes: 55,
    questionCount: 60,
    views: 9840,
    isPublished: true,
    skills: [
      { label: 'Nghe · 25 phút · 35 câu' },
      { label: 'Đọc · 22 phút · 25 câu' },
    ],
  },
  {
    id: 'h30000',
    code: 'H30000',
    hskLevel: 3,
    versionTag: '2.0',
    publisher: 'Hanban',
    durationMinutes: 90,
    questionCount: 80,
    views: 15210,
    isPublished: true,
    skills: [
      { label: 'Nghe · 35 phút · 40 câu' },
      { label: 'Đọc · 30 phút · 30 câu' },
      { label: 'Viết · 15 phút · 10 câu' },
    ],
  },
  {
    id: 'h40000',
    code: 'H40000',
    hskLevel: 4,
    versionTag: '2.0',
    publisher: 'Hanban',
    durationMinutes: 105,
    questionCount: 100,
    views: 18650,
    isPublished: true,
    skills: [
      { label: 'Nghe · 30 phút · 45 câu' },
      { label: 'Đọc · 40 phút · 40 câu' },
      { label: 'Viết · 25 phút · 15 câu' },
    ],
  },
  {
    id: 'h50000',
    code: 'H50000',
    hskLevel: 5,
    versionTag: '2.0',
    publisher: 'Hanban',
    durationMinutes: 125,
    questionCount: 100,
    views: 14120,
    isPublished: true,
    skills: [
      { label: 'Nghe · 30 phút · 45 câu' },
      { label: 'Đọc · 45 phút · 45 câu' },
      { label: 'Viết · 40 phút · 10 câu' },
    ],
  },
  {
    id: 'h60000',
    code: 'H60000',
    hskLevel: 6,
    versionTag: '2.0',
    publisher: 'Hanban',
    durationMinutes: 140,
    questionCount: 101,
    views: 8390,
    isPublished: true,
    skills: [
      { label: 'Nghe · 35 phút · 50 câu' },
      { label: 'Đọc · 50 phút · 50 câu' },
      { label: 'Viết · 45 phút · 1 câu' },
    ],
  },
];

export const HOME_BLOG_POSTS: ManagedBlogPost[] = [
  {
    id: 'blog-1',
    rank: 1,
    title: 'Lộ trình luyện thi HSK 3.0 từ số 0 đạt HSK 4 trong 6 tháng cùng Dê An An',
    category: 'Lộ trình học',
    readTime: '6 phút đọc',
    excerpt: 'Chia nhỏ 15–25 từ vựng mỗi ngày kết hợp lặp lại ngắt quãng SRS và nghe chép chính tả.',
    isPublished: true,
    sections: [
      {
        heading: 'Giai đoạn 1 (Tháng 1–2): Nền tảng phát âm & 500 từ HSK 1–2',
        content: 'Tập trung nắm chắc bảng thanh mẫu, vận mẫu và 4 thanh điệu chuẩn Bắc Kinh. Luyện viết liền các từ ghép 2 âm tiết để ghi nhớ mặt chữ nhanh hơn.',
      },
      {
        heading: 'Giai đoạn 2 (Tháng 3–4): Tăng tốc HSK 3 & Ngữ pháp cốt lõi',
        content: 'Đọc truyện phân cấp có Audio mỗi tối 15 phút, kết hợp bài tập ghép câu và Đục lỗ lượng từ để tránh sai cấu trúc câu chữ 把, 被.',
      },
      {
        heading: 'Giai đoạn 3 (Tháng 5–6): Giải đề HSK 4 & Luyện thi máy',
        content: 'Làm đều 2 đề thi thử mỗi tuần tại mục Đề thi hot, ghi chú các từ sai vào Sổ từ sai để ôn lại tự động vào hôm sau.',
      },
    ],
  },
  {
    id: 'blog-2',
    rank: 2,
    title: 'Bí quyết phân biệt 4 nhóm từ chuyển ý dễ mất điểm nhất trong phần Nghe HSK 3–6',
    category: 'Kỹ năng Nghe',
    readTime: '5 phút đọc',
    excerpt: 'Nắm trọn quy tắc bẫy phủ định với 但是, 不过, 反而 và 其实 để không chọn nhầm đáp án nhiễu.',
    isPublished: true,
    sections: [
      {
        heading: '1. Chú ý vế sau các từ chuyển ý',
        content: 'Trong hội thoại HSK, thông tin xuất hiện trước 但是 hoặc 可是 thường là phương án bẫy. Câu trả lời đúng hầu như luôn nằm ngay sau từ nối.',
      },
      {
        heading: '2. Nghe chép chính tả 10 phút mỗi ngày',
        content: 'Gõ lại câu ngắn giúp tai quen nhịp ngắt nghỉ tự nhiên và nhận diện chính xác các âm bật hơi như z/c, zh/ch, j/q.',
      },
    ],
  },
  {
    id: 'blog-3',
    rank: 3,
    title: 'Mẹo ghi nhớ nhanh 214 bộ thủ chữ Hán qua hình ảnh và chiết tự logic',
    category: 'Chữ Hán & Viết',
    readTime: '4 phút đọc',
    excerpt: 'Hiểu đúng bộ thủ gợi nghĩa và thanh phù gợi âm giúp giảm 60% thời gian học thuộc chữ mới.',
    isPublished: true,
    sections: [
      {
        heading: '1. Nhóm bộ thủ đời sống: 亻, 女, 口, 心, 水',
        content: 'Hơn 45% từ vựng HSK 1–3 xoay quanh 15 bộ thủ thông dụng nhất. Chỉ cần nhận diện bộ 氵 là đoán được từ liên quan tới nước.',
      },
      {
        heading: '2. Viết đúng quy tắc bút thuận ngay từ đầu',
        content: 'Áp dụng quy tắc ngang trước sổ sau, trên trước dưới sau, ngoài trước trong sau trong phần Tập viết Thần Bút.',
      },
    ],
  },
];

export type LeaderboardSortMode = 'points' | 'streak';

export const SPOTLIGHT_VOCAB_ITEMS: ManagedSpotlightVocab[] = [
  {
    id: 'spot_ai',
    hanzi: '爱',
    pinyin: 'ài',
    sinoViet: 'ÁI',
    meaning: 'yêu, yêu thích',
    hskLevel: 1,
    exampleHanzi: '我爱爸爸妈妈。',
    examplePinyin: 'Wǒ ài bàba māma.',
    exampleMeaning: 'Tôi yêu bố mẹ.',
    visualKind: 'heart',
    isPublished: true,
  },
  {
    id: 'spot_xue',
    hanzi: '学',
    pinyin: 'xué',
    sinoViet: 'HỌC',
    meaning: 'học, học tập',
    hskLevel: 1,
    exampleHanzi: '我每天都学习汉语。',
    examplePinyin: 'Wǒ měitiān dōu xuéxí Hànyǔ.',
    exampleMeaning: 'Mỗi ngày tôi đều học tiếng Trung.',
    visualKind: 'book',
    isPublished: true,
  },
  {
    id: 'spot_cha',
    hanzi: '茶',
    pinyin: 'chá',
    sinoViet: 'TRÀ',
    meaning: 'trà, nước chè',
    hskLevel: 1,
    exampleHanzi: '冬天喝一杯热茶真舒服。',
    examplePinyin: 'Dōngtiān hē yì bēi rè chá zhēn shūfu.',
    exampleMeaning: 'Mùa đông uống một tách trà nóng thật dễ chịu.',
    visualKind: 'tea',
    isPublished: true,
  },
  {
    id: 'spot_hao',
    hanzi: '好',
    pinyin: 'hǎo',
    sinoViet: 'HẢO',
    meaning: 'tốt, khỏe, hay',
    hskLevel: 1,
    exampleHanzi: '今天天气很好！',
    examplePinyin: 'Jīntiān tiānqì hěn hǎo!',
    exampleMeaning: 'Hôm nay thời tiết rất đẹp!',
    visualKind: 'sun',
    isPublished: true,
  },
];

export const LETTERS_1001: ManagedLetterEntry[] = [
  {
    id: 'letter_21',
    kind: 'letters',
    tag: 'Thư #21 · Nỗ Lực & Giấc Mơ',
    isPublished: true,
    tokens: [
      { char: '每', pinyin: 'měi' },
      { char: '一', pinyin: 'yì' },
      { char: '天', pinyin: 'tiān' },
      { char: '的', pinyin: 'de' },
      { char: '努', pinyin: 'nǔ' },
      { char: '力', pinyin: 'lì' },
      { char: '，', pinyin: '' },
      { char: '都', pinyin: 'dōu' },
      { char: '会', pinyin: 'huì' },
      { char: '照', pinyin: 'zhào' },
      { char: '亮', pinyin: 'liàng' },
      { char: '你', pinyin: 'nǐ' },
      { char: '的', pinyin: 'de' },
      { char: '梦', pinyin: 'mèng' },
      { char: '想', pinyin: 'xiǎng' },
      { char: '。', pinyin: '' },
    ],
    translation: 'Tạm dịch: Nỗ lực của mỗi ngày hôm nay đều sẽ thắp sáng giấc mơ của bạn.',
    saveWord: {
      hanzi: '努力',
      pinyin: 'nǔlì',
      meaning: 'nỗ lực, cố gắng',
      hskLevel: 3,
    },
  },
  {
    id: 'letter_22',
    kind: 'letters',
    tag: 'Thư #22 · Kiên Trì Mỗi Ngày',
    isPublished: true,
    tokens: [
      { char: '慢', pinyin: 'màn' },
      { char: '慢', pinyin: 'màn' },
      { char: '来', pinyin: 'lái' },
      { char: '，', pinyin: '' },
      { char: '每', pinyin: 'měi' },
      { char: '一', pinyin: 'yí' },
      { char: '步', pinyin: 'bù' },
      { char: '都', pinyin: 'dōu' },
      { char: '算', pinyin: 'suàn' },
      { char: '数', pinyin: 'shù' },
      { char: '。', pinyin: '' },
    ],
    translation: 'Tạm dịch: Cứ bước đi thật vững vàng, từng bước nhỏ hôm nay đều rất đáng giá.',
    saveWord: {
      hanzi: '坚持',
      pinyin: 'jiānchí',
      meaning: 'kiên trì, bền bỉ',
      hskLevel: 4,
    },
  },
  {
    id: 'letter_23',
    kind: 'letters',
    tag: 'Thư #23 · Ấm Áp Mùa Đông',
    isPublished: true,
    tokens: [
      { char: '愿', pinyin: 'yuàn' },
      { char: '你', pinyin: 'nǐ' },
      { char: '心', pinyin: 'xīn' },
      { char: '里', pinyin: 'lǐ' },
      { char: '有', pinyin: 'yǒu' },
      { char: '光', pinyin: 'guāng' },
      { char: '，', pinyin: '' },
      { char: '冬', pinyin: 'dōng' },
      { char: '日', pinyin: 'rì' },
      { char: '也', pinyin: 'yě' },
      { char: '温', pinyin: 'wēn' },
      { char: '暖', pinyin: 'nuǎn' },
      { char: '。', pinyin: '' },
    ],
    translation: 'Tạm dịch: Chúc trong tim bạn luôn có ánh nắng, dù ngày đông vẫn thấy ấm áp.',
    saveWord: {
      hanzi: '温暖',
      pinyin: 'wēnnuǎn',
      meaning: 'ấm áp',
      hskLevel: 4,
    },
  },
];

export const GEN_Z_SLANG: ManagedLetterEntry[] = [
  {
    id: 'slang_1',
    kind: 'slang',
    tag: 'Gen Z #01 · Tuyệt Đỉnh',
    isPublished: true,
    tokens: [
      { char: '绝', pinyin: 'jué' },
      { char: '绝', pinyin: 'jué' },
      { char: '子', pinyin: 'zǐ' },
      { char: '！', pinyin: '' },
      { char: '这', pinyin: 'zhè' },
      { char: '波', pinyin: 'bō' },
      { char: '太', pinyin: 'tài' },
      { char: '强', pinyin: 'qiáng' },
      { char: '了', pinyin: 'le' },
      { char: '。', pinyin: '' },
    ],
    translation: 'Tạm dịch: Đỉnh của chóp! Pha này xuất sắc quá trời luôn.',
    saveWord: {
      hanzi: '绝绝子',
      pinyin: 'juéjuézǐ',
      meaning: 'đỉnh của chóp, xuất sắc',
      hskLevel: 3,
    },
  },
  {
    id: 'slang_2',
    kind: 'slang',
    tag: 'Gen Z #02 · Cày Cuốc Siêu Đẳng',
    isPublished: true,
    tokens: [
      { char: '学', pinyin: 'xué' },
      { char: '霸', pinyin: 'bà' },
      { char: '太', pinyin: 'tài' },
      { char: '卷', pinyin: 'juǎn' },
      { char: '了', pinyin: 'le' },
      { char: '吧', pinyin: 'ba' },
      { char: '！', pinyin: '' },
    ],
    translation: 'Tạm dịch: Học bá cày cuốc chăm chỉ dữ vậy trời!',
    saveWord: {
      hanzi: '学霸',
      pinyin: 'xuébà',
      meaning: 'học bá, người học giỏi xuất sắc',
      hskLevel: 4,
    },
  },
];

export const DEFAULT_SITE_HOME_CONFIG: SiteHomeConfig = {
  id: 'home',
  tickerBadge: 'MỚI · THỬ NGAY',
  tickerText:
    'Thử học 60 giây không cần đăng nhập · Truyện phân cấp HSK có Audio · Luyện nói cùng Dê An An · Luyện tập 4 kỹ năng chuẩn HSK 3.0',
  heroSlides: [
    {
      id: 'hero-1',
      badge: 'Đề chuẩn HSK 3.0',
      title: 'THI THỬ HSK 1-9 MIỄN PHÍ',
      subtitle: 'Chuẩn cấu trúc HSK · Audio Bắc Kinh · Chấm điểm tự động & giải thích chi tiết',
      ctaLabel: 'Vào phòng thi ngay →',
      action: 'exam',
      theme: 'green',
    },
    {
      id: 'hero-2',
      badge: '4 kỹ năng chuẩn HSK 3.0',
      title: 'LUYỆN NGHE NÓI ĐỌC VIẾT TOÀN DIỆN',
      subtitle: 'Chép chính tả 听写 · Shadowing thanh điệu · Kho truyện phân cấp có Audio',
      ctaLabel: 'Mở trung tâm luyện tập →',
      action: 'practice',
      theme: 'red',
    },
    {
      id: 'hero-3',
      badge: 'Học vui mỗi ngày',
      title: 'TRÒ CHƠI CHÉM CHỮ & GHÉP CÂU 3D',
      subtitle: 'Thần Bút viết tay · Gõ Pinyin bắn chữ · Luyện phản xạ từ vựng HSK',
      ctaLabel: 'Khám phá Kho Game →',
      action: 'games',
      theme: 'emerald',
    },
  ],
  gameSlides: [
    {
      id: 'game-1',
      badge: 'Luyện Pinyin & Viết tay',
      title: 'CHÉM CHỮ THẦN BÚT',
      subtitle: 'Luyện nét bút thuận và gõ Pinyin tốc độ cao qua mini game tương tác.',
      ctaLabel: 'Chơi ngay →',
      action: 'games',
      theme: 'red',
    },
    {
      id: 'game-2',
      badge: 'Mùa lễ hội học vui',
      title: 'MỞ RỘNG TỪ VỰNG SIÊU TỐC',
      subtitle: 'Ghép cặp chữ Hán – nghĩa tiếng Việt và ôn lại từ đã học mỗi ngày.',
      ctaLabel: 'Mở Kho Game →',
      action: 'games',
      theme: 'green',
    },
  ],
  brandName: 'Hán Ngữ HSK',
  brandSubtitle: 'NỀN TẢNG HỌC TIẾNG TRUNG HIỆN ĐẠI',
  brandDescription:
    'Hệ thống học tiếng Trung & luyện thi HSK 1–9 tích hợp lặp lại ngắt quãng SRS, kho truyện Audio, mini game tương tác và phòng thi thử cùng trợ lý Dê An An.',
  address: 'Tầng 6, Tòa nhà Học Thuật, Quận Cầu Giấy, Hà Nội',
  phone: '1900 6868 (08:00 – 21:30)',
  companyLine: 'Đơn vị vận hành: Học viện Ngôn ngữ Hán Ngữ HSK 3.0',
  email: 'hotro@hannguhsk.vn',
  disclaimer:
    'Miễn trừ trách nhiệm: Các đề thi thử và học liệu trên nền tảng phục vụ mục đích tự ôn luyện, không thay thế văn bằng chính thức của đơn vị tổ chức khảo thí HSK.',
  updatedBy: '',
};

export interface PlacementQuestion {
  id: string;
  level: number;
  prompt: string;
  options: string[];
  answerIndex: number;
}

export const PLACEMENT_QUESTIONS: PlacementQuestion[] = [
  {
    id: 'pq1',
    level: 1,
    prompt: 'Câu "谢谢你的帮助" có nghĩa tiếng Việt là gì?',
    options: ['Xin lỗi đã làm phiền', 'Cảm ơn sự giúp đỡ của bạn', 'Hẹn gặp lại ngày mai', 'Tôi rất vui khi gặp bạn'],
    answerIndex: 1,
  },
  {
    id: 'pq2',
    level: 2,
    prompt: 'Chọn lượng từ đúng: "桌子上有一 ___ 咖啡。"',
    options: ['本', '张', '杯', '件'],
    answerIndex: 2,
  },
  {
    id: 'pq3',
    level: 3,
    prompt: 'Từ nào điền vào chỗ trống phù hợp nhất: "外面下雨了，___ 带一把伞吧。"',
    options: ['还是', '因为', '虽然', '或者'],
    answerIndex: 0,
  },
  {
    id: 'pq4',
    level: 4,
    prompt: 'Cặp liên từ nào hoàn chỉnh câu: "___ 每天坚持练习，汉语水平 ___ 会提高。"?',
    options: ['虽然…但是…', '只要…就…', '不但…而且…', '尽管…还是…'],
    answerIndex: 1,
  },
  {
    id: 'pq5',
    level: 5,
    prompt: 'Nghĩa chính xác của cụm từ "保持联系 (bǎochí liánxì)" là gì?',
    options: ['Giữ liên lạc', 'Thay đổi kế hoạch', 'Giải quyết vấn đề', 'Tham gia hoạt động'],
    answerIndex: 0,
  },
];

export const PINYIN_INITIALS = [
  ['b', 'p', 'm', 'f'],
  ['d', 't', 'n', 'l'],
  ['g', 'k', 'h'],
  ['j', 'q', 'x'],
  ['zh', 'ch', 'sh', 'r'],
  ['z', 'c', 's', 'y', 'w'],
];

export const PINYIN_FINALS = [
  'a', 'o', 'e', 'i', 'u', 'ü',
  'ai', 'ei', 'ui', 'ao', 'ou', 'iu',
  'ie', 'üe', 'er', 'an', 'en', 'in',
  'un', 'ün', 'ang', 'eng', 'ing', 'ong',
];

export interface RadicalItem {
  radical: string;
  strokes: number;
  pinyin: string;
  sinoViet: string;
  meaning: string;
  examples: string;
}

export const COMMON_RADICALS: RadicalItem[] = [
  { radical: '亻', strokes: 2, pinyin: 'rén', sinoViet: 'Nhân đứng', meaning: 'Người', examples: '你, 他, 们, 做' },
  { radical: '口', strokes: 3, pinyin: 'kǒu', sinoViet: 'Khẩu', meaning: 'Miệng, ăn nói', examples: '吃, 喝, 叫, 听' },
  { radical: '女', strokes: 3, pinyin: 'nǚ', sinoViet: 'Nữ', meaning: 'Phụ nữ, tốt đẹp', examples: '好, 妈, 姐, 妹' },
  { radical: '氵', strokes: 3, pinyin: 'shuǐ', sinoViet: 'Thủy', meaning: 'Nước, chất lỏng', examples: '河, 海, 洗, 汉' },
  { radical: '心 / 忄', strokes: 4, pinyin: 'xīn', sinoViet: 'Tâm', meaning: 'Tim, cảm xúc', examples: '想, 忙, 快, 情' },
  { radical: '扌', strokes: 3, pinyin: 'shǒu', sinoViet: 'Thủ gẩy', meaning: 'Tay, hành động', examples: '打, 找, 拿, 报' },
  { radical: '木', strokes: 4, pinyin: 'mù', sinoViet: 'Mộc', meaning: 'Cây cối, gỗ', examples: '树, 桌, 校, 杯' },
  { radical: '讠', strokes: 2, pinyin: 'yán', sinoViet: 'Ngôn', meaning: 'Lời nói, ngôn ngữ', examples: '说, 话, 语, 请' },
  { radical: '日', strokes: 4, pinyin: 'rì', sinoViet: 'Nhật', meaning: 'Mặt trời, thời gian', examples: '明, 时, 早, 星' },
  { radical: '月', strokes: 4, pinyin: 'yuè', sinoViet: 'Nguyệt', meaning: 'Mặt trăng, cơ thể', examples: '期, 朋, 朝, 脸' },
  { radical: '艹', strokes: 3, pinyin: 'cǎo', sinoViet: 'Thảo', meaning: 'Cỏ cây, hoa lá', examples: '茶, 花, 草, 菜' },
  { radical: '辶', strokes: 3, pinyin: 'chuò', sinoViet: 'Sước', meaning: 'Bước đi, đường sá', examples: '这, 远, 近, 送' },
];

export interface QuickLinkItem {
  label: string;
  action: 'vocab' | 'grammar' | 'writing' | 'listening' | 'stories' | 'games' | 'tools' | 'exam' | 'progress' | 'letters';
  level?: number;
  toolId?: string;
}

export interface QuickLinkColumn {
  id: string;
  title: string;
  accentColor: string;
  links: QuickLinkItem[];
}

export const QUICK_LINK_COLUMNS: QuickLinkColumn[] = [
  {
    id: 'ql-vocab',
    title: 'Từ vựng HSK',
    accentColor: '#1E5B3A',
    links: [
      { label: 'Từ vựng HSK 1', action: 'vocab', level: 1 },
      { label: 'Từ vựng HSK 2', action: 'vocab', level: 2 },
      { label: 'Từ vựng HSK 3', action: 'vocab', level: 3 },
      { label: 'Từ vựng HSK 4–6', action: 'vocab', level: 4 },
      { label: 'Từ vựng HSK 7–9', action: 'vocab', level: 7 },
    ],
  },
  {
    id: 'ql-grammar',
    title: 'Ngữ pháp HSK',
    accentColor: '#C8282E',
    links: [
      { label: 'Ngữ pháp HSK 1', action: 'grammar', level: 1 },
      { label: 'Ngữ pháp HSK 2', action: 'grammar', level: 2 },
      { label: 'Ngữ pháp HSK 3', action: 'grammar', level: 3 },
      { label: 'Đục lỗ lượng từ', action: 'games' },
      { label: 'Ghép câu chuẩn HSK', action: 'grammar', level: 1 },
    ],
  },
  {
    id: 'ql-tools',
    title: 'Công cụ học tập',
    accentColor: '#8E5B24',
    links: [
      { label: 'Bảng chữ cái Pinyin', action: 'tools', toolId: 'pinyin' },
      { label: '214 Bộ thủ chữ Hán', action: 'tools', toolId: 'radicals' },
      { label: 'Đổi tên Việt–Trung', action: 'tools', toolId: 'name' },
      { label: 'Từ điển Hán–Việt', action: 'tools', toolId: 'dictionary' },
      { label: 'Tập viết nét Thần Bút', action: 'writing' },
    ],
  },
  {
    id: 'ql-explore',
    title: 'Khám phá',
    accentColor: '#1E5B3A',
    links: [
      { label: 'Truyện HSK có Audio', action: 'stories' },
      { label: 'Kho Trò chơi HSK', action: 'games' },
      { label: 'Phòng thi thử HSK 1–9', action: 'exam' },
      { label: 'Bảng Vinh danh Top 50', action: 'progress' },
      { label: '1001 Bức thư song ngữ', action: 'letters' },
    ],
  },
  {
    id: 'ql-featured',
    title: 'Học liệu nổi bật',
    accentColor: '#C8282E',
    links: [
      { label: 'Kho đề thi thử HSK', action: 'exam' },
      { label: 'Luyện nghe chép (听写)', action: 'listening' },
      { label: 'Luyện nói Shadowing', action: 'tools', toolId: 'ai_talk' },
      { label: 'Test trình độ nhanh', action: 'tools', toolId: 'placement' },
      { label: 'Cẩm nang đạt HSK 4', action: 'stories' },
    ],
  },
];
