import type {
  DisplayLeaderboardRow,
  LeaderboardEntry as RealLeaderboardEntry,
  ManagedHotExam,
  VocabWord,
} from '../types/hsk';
import type {
  LeaderboardSortMode,
  PlacementQuestion,
  RadicalItem,
} from '../data/homeContent';

export function cycleSpotlightIndex(currentIndex: number, delta: 1 | -1, total: number): number {
  if (total <= 0) return 0;
  return (currentIndex + delta + total) % total;
}

export function filterHotExams(
  exams: ManagedHotExam[],
  levelFilter: number | 'all',
): ManagedHotExam[] {
  if (levelFilter === 'all') return exams;
  return exams.filter((e) => e.hskLevel === levelFilter);
}

export function filterAvailableHotExams(
  exams: ManagedHotExam[],
  words: Pick<VocabWord, 'hskLevel' | 'isPublished'>[],
): ManagedHotExam[] {
  const levelsWithVocab = new Set(
    words.filter((w) => w.isPublished).map((w) => w.hskLevel),
  );
  return exams.filter(
    (exam) =>
      exam.isPublished !== false &&
      (exam.hasQuestions === true || levelsWithVocab.has(exam.hskLevel)),
  );
}

export function filterRadicals(radicals: RadicalItem[], query: string): RadicalItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return radicals;
  return radicals.filter(
    (r) =>
      r.radical.includes(q) ||
      r.pinyin.toLowerCase().includes(q) ||
      r.sinoViet.toLowerCase().includes(q) ||
      r.meaning.toLowerCase().includes(q) ||
      r.examples.includes(q),
  );
}

export interface PlacementResult {
  correctCount: number;
  totalQuestions: number;
  recommendedLevel: number;
  summary: string;
}

export function gradePlacementQuiz(
  selectedAnswers: Record<string, number>,
  questions: PlacementQuestion[],
): PlacementResult {
  let correctCount = 0;
  let maxPassedLevel = 1;
  for (const q of questions) {
    if (selectedAnswers[q.id] === q.answerIndex) {
      correctCount += 1;
      if (q.level > maxPassedLevel) {
        maxPassedLevel = q.level;
      }
    }
  }
  const recommendedLevel =
    correctCount <= 1 ? 1 : correctCount === 2 ? 2 : correctCount === 3 ? 3 : correctCount === 4 ? 4 : Math.max(4, maxPassedLevel);

  const summary =
    recommendedLevel === 1
      ? 'Nền tảng sơ cấp HSK 1 rất phù hợp để bạn bắt đầu học phát âm và 150 từ cốt lõi.'
      : recommendedLevel <= 3
        ? `Bạn đã nắm được các mẫu câu nền tảng, nên bắt đầu lộ trình HSK ${recommendedLevel} kết hợp nghe chép.`
        : `Phản xạ đọc hiểu rất tốt! Bạn sẵn sàng chinh phục HSK ${recommendedLevel} và đề thi thử 100 câu.`;

  return {
    correctCount,
    totalQuestions: questions.length,
    recommendedLevel,
    summary,
  };
}

const VIET_TO_HANZI_MAP: Record<string, { hanzi: string; pinyin: string; meaning: string }> = {
  an: { hanzi: '安', pinyin: 'Ān', meaning: 'bình an, yên ổn' },
  anh: { hanzi: '英', pinyin: 'Yīng', meaning: 'tinh anh, tài giỏi' },
  bao: { hanzi: '宝', pinyin: 'Bǎo', meaning: 'báu vật, quý giá' },
  binh: { hanzi: '平', pinyin: 'Píng', meaning: 'hòa bình, điềm tĩnh' },
  chi: { hanzi: '芝', pinyin: 'Zhī', meaning: 'cỏ linh chi thanh tao' },
  chau: { hanzi: '珠', pinyin: 'Zhū', meaning: 'ngọc châu' },
  cuong: { hanzi: '强', pinyin: 'Qiáng', meaning: 'mạnh mẽ, kiên cường' },
  dung: { hanzi: '勇', pinyin: 'Yǒng', meaning: 'dũng cảm' },
  duong: { hanzi: '阳', pinyin: 'Yáng', meaning: 'ánh dương rực rỡ' },
  duy: { hanzi: '维', pinyin: 'Wéi', meaning: 'tư duy, gìn giữ' },
  giang: { hanzi: '江', pinyin: 'Jiāng', meaning: 'dòng sông rộng lớn' },
  ha: { hanzi: '河', pinyin: 'Hé', meaning: 'hiền hòa, dòng sông' },
  hai: { hanzi: '海', pinyin: 'Hǎi', meaning: 'biển cả bao la' },
  han: { hanzi: '欣', pinyin: 'Xīn', meaning: 'hân hoan, rạng rỡ' },
  hieu: { hanzi: '孝', pinyin: 'Xiào', meaning: 'hiếu thảo, nhân hậu' },
  hoa: { hanzi: '花', pinyin: 'Huā', meaning: 'đóa hoa tươi thắm' },
  hoang: { hanzi: '皇', pinyin: 'Huáng', meaning: 'uy nghi, cao quý' },
  hung: { hanzi: '雄', pinyin: 'Xióng', meaning: 'anh hùng, bản lĩnh' },
  huy: { hanzi: '辉', pinyin: 'Huī', meaning: 'huy hoàng, rực sáng' },
  khanh: { hanzi: '庆', pinyin: 'Qìng', meaning: 'niềm vui, chúc mừng' },
  khoa: { hanzi: '科', pinyin: 'Kē', meaning: 'tri thức, khoa bảng' },
  kiet: { hanzi: '杰', pinyin: 'Jié', meaning: 'tuấn kiệt, xuất sắc' },
  lan: { hanzi: '兰', pinyin: 'Lán', meaning: 'hoa lan thanh nhã' },
  linh: { hanzi: '灵', pinyin: 'Líng', meaning: 'tinh anh, nhanh nhạy' },
  long: { hanzi: '龙', pinyin: 'Lóng', meaning: 'rồng thiêng, chí lớn' },
  mai: { hanzi: '梅', pinyin: 'Méi', meaning: 'hoa mai mùa xuân' },
  manh: { hanzi: '猛', pinyin: 'Měng', meaning: 'mạnh mẽ, quyết đoán' },
  minh: { hanzi: '明', pinyin: 'Míng', meaning: 'sáng suốt, thông minh' },
  my: { hanzi: '美', pinyin: 'Měi', meaning: 'xinh đẹp, hoàn mỹ' },
  nam: { hanzi: '南', pinyin: 'Nán', meaning: 'phương nam ấm áp' },
  ngoc: { hanzi: '玉', pinyin: 'Yù', meaning: 'ngọc quý sáng trong' },
  nguyen: { hanzi: '阮', pinyin: 'Ruǎn', meaning: 'họ Nguyễn' },
  nhan: { hanzi: '仁', pinyin: 'Rén', meaning: 'nhân ái, bao dung' },
  nhu: { hanzi: '如', pinyin: 'Rú', meaning: 'như ý, dịu dàng' },
  nhung: { hanzi: '绒', pinyin: 'Róng', meaning: 'mềm mại, ấm áp' },
  phat: { hanzi: '发', pinyin: 'Fā', meaning: 'phát đạt, vươn lên' },
  phong: { hanzi: '风', pinyin: 'Fēng', meaning: 'tự do như gió' },
  phuc: { hanzi: '福', pinyin: 'Fú', meaning: 'phúc lành, may mắn' },
  phuong: { hanzi: '芳', pinyin: 'Fāng', meaning: 'hương thơm thanh khiết' },
  quang: { hanzi: '光', pinyin: 'Guāng', meaning: 'ánh sáng rạng ngời' },
  quoc: { hanzi: '国', pinyin: 'Guó', meaning: 'trụ cột, rộng lớn' },
  quynh: { hanzi: '琼', pinyin: 'Qióng', meaning: 'ngọc quỳnh quý giá' },
  son: { hanzi: '山', pinyin: 'Shān', meaning: 'vững chãi như núi' },
  tam: { hanzi: '心', pinyin: 'Xīn', meaning: 'tấm lòng chân thành' },
  tan: { hanzi: '新', pinyin: 'Xīn', meaning: 'tươi mới, tiến bộ' },
  thao: { hanzi: '草', pinyin: 'Cǎo', meaning: 'hiền thảo, xanh tươi' },
  thanh: { hanzi: '青', pinyin: 'Qīng', meaning: 'thanh cao, trẻ trung' },
  thien: { hanzi: '天', pinyin: 'Tiān', meaning: 'bầu trời cao rộng' },
  thinh: { hanzi: '盛', pinyin: 'Shèng', meaning: 'hưng thịnh' },
  thu: { hanzi: '秋', pinyin: 'Qiū', meaning: 'mùa thu dịu êm' },
  thuan: { hanzi: '顺', pinyin: 'Shùn', meaning: 'thuận lợi, suôn sẻ' },
  thuy: { hanzi: '水', pinyin: 'Shuǐ', meaning: 'nước trong xanh' },
  tien: { hanzi: '仙', pinyin: 'Xiān', meaning: 'thanh thoát' },
  toan: { hanzi: '全', pinyin: 'Quán', meaning: 'trọn vẹn' },
  tran: { hanzi: '陈', pinyin: 'Chén', meaning: 'họ Trần' },
  trang: { hanzi: '庄', pinyin: 'Zhuāng', meaning: 'trang nhã, đoan trang' },
  tri: { hanzi: '智', pinyin: 'Zhì', meaning: 'trí tuệ' },
  trung: { hanzi: '忠', pinyin: 'Zhōng', meaning: 'trung thực, chính trực' },
  tu: { hanzi: '秀', pinyin: 'Xiù', meaning: 'thanh tú, tinh tế' },
  tuan: { hanzi: '俊', pinyin: 'Jùn', meaning: 'tuấn tú, tài hoa' },
  tung: { hanzi: '松', pinyin: 'Sōng', meaning: 'cây tùng kiên cường' },
  tuyen: { hanzi: '泉', pinyin: 'Quán', meaning: 'suối nguồn trong mát' },
  van: { hanzi: '文', pinyin: 'Wén', meaning: 'văn chương, tri thức' },
  viet: { hanzi: '越', pinyin: 'Yuè', meaning: 'vượt bậc, hào hùng' },
  vinh: { hanzi: '荣', pinyin: 'Róng', meaning: 'vinh quang' },
  vy: { hanzi: '薇', pinyin: 'Wēi', meaning: 'hoa tường vi' },
  le: { hanzi: '黎', pinyin: 'Lí', meaning: 'họ Lê' },
  pham: { hanzi: '范', pinyin: 'Fàn', meaning: 'họ Phạm' },
  ho: { hanzi: '胡', pinyin: 'Hú', meaning: 'họ Hồ' },
  do: { hanzi: '杜', pinyin: 'Dù', meaning: 'họ Đỗ' },
  bui: { hanzi: '裴', pinyin: 'Péi', meaning: 'họ Bùi' },
  dang: { hanzi: '邓', pinyin: 'Dèng', meaning: 'họ Đặng' },
  ngo: { hanzi: '吴', pinyin: 'Wú', meaning: 'họ Ngô' },
  vu: { hanzi: '武', pinyin: 'Wǔ', meaning: 'họ Vũ' },
  ly: { hanzi: '李', pinyin: 'Lǐ', meaning: 'họ Lý' },
};

function stripVietDiacritics(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

export interface ConvertedChineseName {
  hanzi: string;
  pinyin: string;
  notes: string[];
}

export function convertVietnameseNameToChinese(input: string): ConvertedChineseName {
  const words = input
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 0) {
    return {
      hanzi: '安安',
      pinyin: 'Ān Ān',
      notes: ['Nhập họ tên tiếng Việt của bạn để nhận phiên âm Hán – Việt tương ứng.'],
    };
  }

  const hanziParts: string[] = [];
  const pinyinParts: string[] = [];
  const notes: string[] = [];

  for (const w of words) {
    const key = stripVietDiacritics(w);
    const hit = VIET_TO_HANZI_MAP[key];
    if (hit) {
      hanziParts.push(hit.hanzi);
      pinyinParts.push(hit.pinyin);
      notes.push(`${w} → ${hit.hanzi} (${hit.pinyin}): ${hit.meaning}`);
    } else {
      const cap = key.charAt(0).toUpperCase() + key.slice(1);
      hanziParts.push('雅');
      pinyinParts.push(cap || 'Yǎ');
      notes.push(`${w} → 雅 (${cap || 'Yǎ'}): thanh nhã, tốt đẹp`);
    }
  }

  return {
    hanzi: hanziParts.join(''),
    pinyin: pinyinParts.join(' '),
    notes,
  };
}

const AVATAR_BG_PALETTE = [
  '#F6C453',
  '#93C5FD',
  '#A7F3D0',
  '#FDE68A',
  '#FBCFE8',
  '#C7D2FE',
  '#FED7AA',
  '#BBF7D0',
];

function computeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'HV';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase() || 'HV';
}

export function buildRealLeaderboardRows(
  entries: RealLeaderboardEntry[],
  currentUser?: { uid?: string; name: string; points: number; streakDays: number } | null,
  sortMode: LeaderboardSortMode = 'points',
): DisplayLeaderboardRow[] {
  const mergedMap = new Map<string, Omit<DisplayLeaderboardRow, 'rank'>>();

  for (const entry of entries) {
    const cleanName = entry.displayName?.trim();
    if (!cleanName || !entry.uid) continue;
    mergedMap.set(entry.uid, {
      uid: entry.uid,
      name: cleanName,
      points: Math.max(0, Number(entry.tuVi) || 0),
      streakDays: Math.max(0, Number(entry.streakCount) || 0),
      initials: computeInitials(cleanName),
      avatarBg: '#FFF4D6',
      isCurrentUser: Boolean(currentUser?.uid && entry.uid === currentUser.uid),
    });
  }

  if (currentUser && currentUser.name.trim()) {
    const key = currentUser.uid?.trim() || `local:${currentUser.name.trim()}`;
    const existing = mergedMap.get(key);
    mergedMap.set(key, {
      uid: key,
      name: currentUser.name.trim(),
      points: Math.max(existing?.points ?? 0, Math.max(0, Number(currentUser.points) || 0)),
      streakDays: Math.max(existing?.streakDays ?? 0, Math.max(0, Number(currentUser.streakDays) || 0)),
      initials: computeInitials(currentUser.name),
      avatarBg: '#FCE8EC',
      isCurrentUser: true,
    });
  }

  const rows = Array.from(mergedMap.values());
  rows.sort((a, b) => {
    if (sortMode === 'streak') {
      if (b.streakDays !== a.streakDays) return b.streakDays - a.streakDays;
      return b.points - a.points;
    }
    if (b.points !== a.points) return b.points - a.points;
    return b.streakDays - a.streakDays;
  });

  return rows.slice(0, 50).map((item, idx) => ({
    ...item,
    rank: idx + 1,
    avatarBg: item.isCurrentUser ? '#FCE8EC' : AVATAR_BG_PALETTE[idx % AVATAR_BG_PALETTE.length],
  }));
}

