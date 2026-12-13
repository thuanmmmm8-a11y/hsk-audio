export interface ClozeChallengeItem {
  id: string;
  hskLevel: number;
  category: 'Lượng từ' | 'Phó từ & Liên từ' | 'Ngữ cảnh';
  promptBefore: string;
  promptAfter: string;
  pinyin: string;
  meaning: string;
  answer: string;
  options: string[];
  explanation: string;
}

export const CLOZE_CHALLENGES: ClozeChallengeItem[] = [
  {
    id: 'clz_1',
    hskLevel: 1,
    category: 'Lượng từ',
    promptBefore: '我买了一',
    promptAfter: '书。',
    pinyin: 'Wǒ mǎile yì ___ shū.',
    meaning: 'Tôi đã mua một quyển sách.',
    answer: '本',
    options: ['本', '杯', '个', '只'],
    explanation: 'Lượng từ 本 (běn) dùng cho sách vở, tạp chí, từ điển.',
  },
  {
    id: 'clz_2',
    hskLevel: 1,
    category: 'Lượng từ',
    promptBefore: '请问，我想喝一',
    promptAfter: '热茶。',
    pinyin: 'Qǐngwèn, wǒ xiǎng hē yì ___ rè chá.',
    meaning: 'Xin hỏi, tôi muốn uống một tách trà nóng.',
    answer: '杯',
    options: ['杯', '张', '条', '件'],
    explanation: 'Lượng từ 杯 (bēi) dùng cho đồ uống đựng trong cốc/tách (trà, cà phê, nước).',
  },
  {
    id: 'clz_3',
    hskLevel: 2,
    category: 'Lượng từ',
    promptBefore: '桌子上有一',
    promptAfter: '猫。',
    pinyin: 'Zhuōzi shàng yǒu yì ___ māo.',
    meaning: 'Trên bàn có một chú mèo.',
    answer: '只',
    options: ['只', '本', '位', '双'],
    explanation: 'Lượng từ 只 (zhī) thường dùng cho các loài động vật nhỏ như mèo, chim, chó con.',
  },
  {
    id: 'clz_4',
    hskLevel: 2,
    category: 'Lượng từ',
    promptBefore: '我昨天买了一',
    promptAfter: '新衣服。',
    pinyin: 'Wǒ zuótiān mǎile yí ___ xīn yīfu.',
    meaning: 'Hôm qua tôi đã mua một chiếc áo mới.',
    answer: '件',
    options: ['件', '条', '本', '把'],
    explanation: 'Lượng từ 件 (jiàn) dùng cho quần áo phần thân trên hoặc sự việc.',
  },
  {
    id: 'clz_5',
    hskLevel: 2,
    category: 'Lượng từ',
    promptBefore: '教室里有一',
    promptAfter: '新来的老师。',
    pinyin: 'Jiàoshì lǐ yǒu yí ___ xīn lái de lǎoshī.',
    meaning: 'Trong lớp học có một vị giáo viên mới tới.',
    answer: '位',
    options: ['位', '条', '张', '支'],
    explanation: 'Lượng từ 位 (wèi) dùng để chỉ người với sắc thái lịch sự, tôn trọng.',
  },
  {
    id: 'clz_6',
    hskLevel: 3,
    category: 'Lượng từ',
    promptBefore: '他手里拿着一',
    promptAfter: '雨伞。',
    pinyin: 'Tā shǒulǐ názhe yì ___ yǔsǎn.',
    meaning: 'Trong tay anh ấy đang cầm một chiếc ô.',
    answer: '把',
    options: ['把', '双', '辆', '棵'],
    explanation: 'Lượng từ 把 (bǎ) dùng cho đồ vật có tay cầm như ô, dao, ghế.',
  },
  {
    id: 'clz_7',
    hskLevel: 3,
    category: 'Phó từ & Liên từ',
    promptBefore: '外面下雨了，',
    promptAfter: '我们改天再去吧。',
    pinyin: 'Wàimiàn xiàyǔ le, ___ wǒmen gǎitiān zài qù ba.',
    meaning: 'Ngoài trời mưa rồi, hay là hôm khác chúng ta hãy đi nhé.',
    answer: '还是',
    options: ['还是', '因为', '虽然', '已经'],
    explanation: '还是 trong câu trần thuật có nghĩa là "hay là / tốt hơn là..." để đưa ra gợi ý.',
  },
  {
    id: 'clz_8',
    hskLevel: 4,
    category: 'Lượng từ',
    promptBefore: '这条路旁边种了很多',
    promptAfter: '树。',
    pinyin: 'Zhè tiáo lù pángbiān zhòngle hěn duō ___ shù.',
    meaning: 'Bên cạnh con đường này trồng rất nhiều cây.',
    answer: '棵',
    options: ['棵', '座', '张', '支'],
    explanation: 'Lượng từ 棵 (kē) dùng cho thực vật, cây cối.',
  },
  {
    id: 'clz_9',
    hskLevel: 4,
    category: 'Phó từ & Liên từ',
    promptBefore: '学外语',
    promptAfter: '每天坚持，才会慢慢进步。',
    pinyin: 'Xué wàiyǔ ___ měitiān jiānchí, cái huì mànmàn jìnbù.',
    meaning: 'Học ngoại ngữ chỉ có kiên trì mỗi ngày mới tiến bộ dần được.',
    answer: '只有',
    options: ['只有', '只要', '尽管', '既然'],
    explanation: 'Cấu trúc 只有…才… (chỉ có… mới…) nhấn mạnh điều kiện cần duy nhất.',
  },
  {
    id: 'clz_10',
    hskLevel: 5,
    category: 'Ngữ cảnh',
    promptBefore: '为了按时完成报告，她整个周末都在',
    promptAfter: '资料。',
    pinyin: 'Wèile ànshí wánchéng bàogào, tā zhěnggè zhōumò dōu zài ___ zīliào.',
    meaning: 'Để hoàn thành báo cáo đúng hạn, cả cuối tuần cô ấy đều đang tổng hợp tài liệu.',
    answer: '整理',
    options: ['整理', '取消', '拒绝', '鼓励'],
    explanation: '整理资料 nghĩa là sắp xếp, chỉnh lý, tổng hợp tài liệu.',
  },
];

export interface CompoundBranch {
  word: string;
  pinyin: string;
  meaning: string;
}

export interface CompoundTree {
  id: string;
  rootHanzi: string;
  rootPinyin: string;
  rootMeaning: string;
  hskLevel: number;
  branches: CompoundBranch[];
}

export const COMPOUND_TREES: CompoundTree[] = [
  {
    id: 'tree_xue',
    rootHanzi: '学',
    rootPinyin: 'xué',
    rootMeaning: 'Học, học tập',
    hskLevel: 1,
    branches: [
      { word: '学习', pinyin: 'xuéxí', meaning: 'Học tập' },
      { word: '学生', pinyin: 'xuésheng', meaning: 'Học sinh, sinh viên' },
      { word: '学校', pinyin: 'xuéxiào', meaning: 'Trường học' },
      { word: '同学', pinyin: 'tóngxué', meaning: 'Bạn học' },
      { word: '大学', pinyin: 'dàxué', meaning: 'Đại học' },
      { word: '留学', pinyin: 'liúxué', meaning: 'Du học' },
    ],
  },
  {
    id: 'tree_hao',
    rootHanzi: '好',
    rootPinyin: 'hǎo',
    rootMeaning: 'Tốt, khỏe, hay',
    hskLevel: 1,
    branches: [
      { word: '你好', pinyin: 'nǐ hǎo', meaning: 'Xin chào' },
      { word: '好吃', pinyin: 'hǎochī', meaning: 'Ngon miệng' },
      { word: '好看', pinyin: 'hǎokàn', meaning: 'Đẹp, hay' },
      { word: '好听', pinyin: 'hǎotīng', meaning: 'Hay, êm tai' },
      { word: '好像', pinyin: 'hǎoxiàng', meaning: 'Hình như' },
      { word: '友好', pinyin: 'yǒuhǎo', meaning: 'Thân thiện' },
    ],
  },
  {
    id: 'tree_che',
    rootHanzi: '车',
    rootPinyin: 'chē',
    rootMeaning: 'Xe cộ',
    hskLevel: 2,
    branches: [
      { word: '火车', pinyin: 'huǒchē', meaning: 'Tàu hỏa' },
      { word: '汽车', pinyin: 'qìchē', meaning: 'Ô tô' },
      { word: '高铁', pinyin: 'gāotiě', meaning: 'Tàu cao tốc' },
      { word: '自行车', pinyin: 'zìxíngchē', meaning: 'Xe đạp' },
      { word: '出租车', pinyin: 'chūzūchē', meaning: 'Xe taxi' },
      { word: '车站', pinyin: 'chēzhàn', meaning: 'Bến xe, nhà ga' },
    ],
  },
  {
    id: 'tree_dian',
    rootHanzi: '电',
    rootPinyin: 'diàn',
    rootMeaning: 'Điện, điện tử',
    hskLevel: 2,
    branches: [
      { word: '电话', pinyin: 'diànhuà', meaning: 'Điện thoại' },
      { word: '电脑', pinyin: 'diànnǎo', meaning: 'Máy tính' },
      { word: '电视', pinyin: 'diànshì', meaning: 'Ti vi' },
      { word: '电影', pinyin: 'diànyǐng', meaning: 'Phim ảnh' },
      { word: '电子邮件', pinyin: 'diànzǐ yóujiàn', meaning: 'Email' },
      { word: '电池', pinyin: 'diànchí', meaning: 'Pin' },
    ],
  },
  {
    id: 'tree_xin',
    rootHanzi: '心',
    rootPinyin: 'xīn',
    rootMeaning: 'Tim, tâm trạng, lòng',
    hskLevel: 3,
    branches: [
      { word: '开心', pinyin: 'kāixīn', meaning: 'Vui vẻ' },
      { word: '关心', pinyin: 'guānxīn', meaning: 'Quan tâm' },
      { word: '小心', pinyin: 'xiǎoxīn', meaning: 'Cẩn thận' },
      { word: '放心', pinyin: 'fàngxīn', meaning: 'Yên tâm' },
      { word: '心情', pinyin: 'xīnqíng', meaning: 'Tâm trạng' },
      { word: '耐心', pinyin: 'nàixīn', meaning: 'Kiên nhẫn' },
    ],
  },
];

export interface HskStudyGuide {
  id: string;
  category: 'Nghe' | 'Nói' | 'Đọc' | 'Viết';
  title: string;
  summary: string;
  readTime: string;
  highlights: string[];
  steps: { heading: string; body: string }[];
}

export const HSK_STUDY_GUIDES: HskStudyGuide[] = [
  {
    id: 'guide_listening_5_tips',
    category: 'Nghe',
    title: '5 mẹo làm bài thi Nghe HSK hiệu quả',
    summary: 'Kỹ thuật đọc trước từ khóa, nhận biết bẫy phủ định và bắt nhịp tốc độ audio chuẩn.',
    readTime: '4 phút đọc',
    highlights: [
      'Đọc lướt 4 phương án trước khi băng phát 3–5 giây',
      'Cảnh giác với các từ chuyển ý: 但是, 可是, 不过, 其实',
      'Luyện nghe chép chính tả 10 phút mỗi ngày để quen âm nối',
    ],
    steps: [
      {
        heading: '1. Khoanh vùng từ khóa trước khi nghe',
        body: 'Ngay khi kết thúc phần giới thiệu đề, hãy đọc nhanh các danh từ, động từ hoặc địa điểm khác nhau giữa 4 đáp án để biết cần tập trung nghe thông tin gì.',
      },
      {
        heading: '2. Nghe trọn câu, tránh chọn theo từ trùng âm đầu câu',
        body: 'Trong đề thi HSK, đáp án nhiễu thường lặp lại nguyên văn cụm từ xuất hiện ở nửa đầu đoạn hội thoại, trong khi đáp án đúng nằm sau từ chuyển ý như 但是 hoặc 后来.',
      },
      {
        heading: '3. Kết hợp Nghe & Chép chính tả (听写)',
        body: 'Thực hành nghe một câu ngắn, gõ lại đúng Pinyin hoặc chữ Hán giúp tai phân biệt rõ thanh điệu và các âm bật hơi dễ nhầm (zh/ch, j/q, z/c).',
      },
    ],
  },
  {
    id: 'guide_reading_writing_time',
    category: 'Đọc',
    title: 'Chiến lược phân bổ thời gian phần Đọc & Viết HSK',
    summary: 'Cách chia thời gian hợp lý giữa điền từ, sắp xếp câu và đọc hiểu đoạn dài.',
    readTime: '5 phút đọc',
    highlights: [
      'Không dừng quá 45 giây cho một câu điền từ đơn',
      'Xác định Chủ ngữ – Động từ chính trước khi ghép câu',
      'Dành tối thiểu 5 phút cuối soát lại chữ viết và thanh điệu',
    ],
    steps: [
      {
        heading: '1. Làm chắc phần ngữ pháp và lượng từ quen thuộc',
        body: 'Các câu hỏi về lượng từ, giới từ và liên từ thường có dấu hiệu nhận biết trực tiếp quanh chỗ trống. Đọc ngay cụm trước và sau chỗ trống trước khi đọc cả đoạn.',
      },
      {
        heading: '2. Khung sườn câu tiếng Trung chuẩn',
        body: 'Khi làm bài sắp xếp câu, luôn đặt: Thời gian / Địa điểm + Chủ ngữ + Phó từ / Trạng ngữ + Động từ + Tân ngữ. Nếu có cụm 的, xác định danh từ trung tâm đặt phía sau.',
      },
      {
        heading: '3. Luyện đọc truyện phân cấp mỗi ngày',
        body: 'Đọc các đoạn văn ngắn đúng cấp HSK với tốc độ vừa phải giúp tăng tốc độ nhận diện mặt chữ Hán mà không cần dịch từng chữ sang tiếng Việt.',
      },
    ],
  },
  {
    id: 'guide_speaking_hskk',
    category: 'Nói',
    title: 'Lộ trình luyện phát âm chuẩn thanh điệu & phản xạ nói',
    summary: 'Cách luyện biến điệu thanh 3, luyện nói Shadowing và trả lời câu hỏi HSKK tự nhiên.',
    readTime: '4 phút đọc',
    highlights: [
      'Nắm vững 4 thanh điệu + thanh nhẹ và quy tắc biến điệu 你好 / 不 / 一',
      'Nhại đuổi (Shadowing) ngay sau câu mẫu 0.5 giây',
      'Luôn chuẩn bị cấu trúc trả lời 3 ý: Quan điểm – Lý do – Ví dụ',
    ],
    steps: [
      {
        heading: '1. Làm chủ cao độ thanh 1 và thanh 4 trước',
        body: 'Người mới học thường đọc thanh 1 bị tụt giọng hoặc thanh 4 chưa đủ dứt khoát. Hãy giữ thanh 1 cao đều và thanh 4 rơi nhanh từ cao xuống thấp.',
      },
      {
        heading: '2. Luyện nói đuổi theo đoạn hội thoại ngắn',
        body: 'Nghe từng câu thoại trong Kho Truyện hoặc Bài đọc, bấm đọc lại thành tiếng ngay để cơ miệng quen nhịp ngắt nghỉ tự nhiên của tiếng Trung.',
      },
    ],
  },
  {
    id: 'guide_stroke_order',
    category: 'Viết',
    title: '7 quy tắc bút thuận chuẩn giúp nhớ chữ Hán lâu hơn',
    summary: 'Ghi nhớ chữ Hán theo bộ thủ và thứ tự nét thay vì vẽ lại từng nét rời rạc.',
    readTime: '3 phút đọc',
    highlights: [
      'Ngang trước sổ sau (十, 干), phẩy trước mác sau (人, 八)',
      'Trên trước dưới sau (三), trái trước phải sau (好, 你)',
      'Ngoài trước trong sau, vào nhà rồi đóng cửa (国, 回)',
    ],
    steps: [
      {
        heading: '1. Chia chữ ghép theo kết cấu trái–phải hoặc trên–dưới',
        body: 'Hơn 80% chữ Hán là chữ hình thanh gồm 1 phần gợi nghĩa (bộ thủ) và 1 phần gợi âm đọc. Hãy gọi tên bộ thủ trước khi tập viết.',
      },
      {
        heading: '2. Luyện viết liền cả từ ghép 2 âm tiết',
        body: 'Thực hành viết liền hai ô cạnh nhau (như 谢谢, 学习, 老师) giúp não ghi nhớ mặt chữ theo cụm từ dùng trong thực tế.',
      },
    ],
  },
];
