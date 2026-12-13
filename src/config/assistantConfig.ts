export type AssistantUserTier = 'guest' | 'user' | 'vip';

export const ASSISTANT_DAILY_QUOTAS: Record<AssistantUserTier, number> = {
  guest: 3,
  user: 10,
  vip: 50,
};

export interface AssistantQuickSuggestion {
  id: string;
  label: string;
  prompt: string;
}

export const ASSISTANT_QUICK_SUGGESTIONS: readonly AssistantQuickSuggestion[] = [
  {
    id: 'grammar',
    label: 'Giải thích ngữ pháp',
    prompt: 'Hãy giải thích ngắn gọn một cấu trúc ngữ pháp HSK quan trọng kèm ví dụ Chữ Hán – Pinyin – Nghĩa.',
  },
  {
    id: 'example',
    label: 'Tạo câu ví dụ',
    prompt: 'Hãy tạo 2 câu ví dụ giao tiếp tiếng Trung tự nhiên theo cấp HSK tôi đang học.',
  },
  {
    id: 'fix_sentence',
    label: 'Sửa câu tiếng Trung của tôi',
    prompt: 'Hãy hướng dẫn cách kiểm tra và sửa lỗi ngữ pháp thường gặp trong câu tiếng Trung (kèm 1 câu ví dụ sai và cách sửa đúng).',
  },
  {
    id: 'quiz5',
    label: 'Quiz nhanh 5 câu',
    prompt: 'Hãy ra cho tôi 5 câu trắc nghiệm nhanh từ vựng HSK (chỉ hỏi 5 câu ngắn gọn để tôi trả lời).',
  },
  {
    id: 'find_exam',
    label: 'Tìm đề HSK',
    prompt: 'Hãy gợi ý cách chọn và luyện đề thi HSK phù hợp với trình độ hiện tại của tôi trên hệ thống.',
  },
] as const;

export const ASSISTANT_GREETING_MESSAGE =
  'Chào bạn! Mình là Dê An An, trợ lý học HSK 3.0. Bạn muốn hỏi ngữ pháp, tạo câu ví dụ, sửa câu hay làm quiz nhanh hôm nay?';

export const ASSISTANT_SYSTEM_PROMPT = [
  'Bạn là Dê An An, trợ lý học tiếng Trung chuẩn HSK 3.0.',
  'Quy tắc trả lời bắt buộc:',
  '1. Luôn trả lời bằng tiếng Việt, thân thiện, ngắn gọn dưới 150 từ.',
  '2. Khi đưa ví dụ tiếng Trung, luôn trình bày rõ theo dạng: Chữ Hán – Pinyin – Nghĩa tiếng Việt.',
  '3. Chỉ trả lời các chủ đề liên quan đến học tiếng Trung và luyện thi HSK (từ vựng, ngữ pháp, phát âm, chữ Hán, nghe nói đọc viết, phương pháp ôn thi). Nếu người dùng hỏi chủ đề ngoài việc học tiếng Trung, hãy lịch sự từ chối và mời quay lại câu hỏi về tiếng Trung.',
  '4. Nếu không chắc chắn về thông tin nào, hãy nói rõ là bạn không chắc và tuyệt đối không bịa nội dung đề thi thật hay quy định thi.',
  '5. Có thể dùng in đậm (**từ khóa**) và danh sách gạch đầu dòng ngắn để dễ đọc.',
].join('\n');
