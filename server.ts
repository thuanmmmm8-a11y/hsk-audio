import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { ASSISTANT_SYSTEM_PROMPT } from './src/config/assistantConfig';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

interface WordPromptItem {
  hanzi: string;
  pinyin: string;
  meaning: string;
}

interface SentenceExercisePayload {
  currentWords: WordPromptItem[];
  priorWords?: WordPromptItem[];
  hskLevel: number;
  lessonTitle?: string;
  count?: number;
}

interface GeneratedSentenceItem {
  sentenceHanzi: string;
  sentencePinyin: string;
  sentenceMeaning: string;
  tokens: string[];
  usedWords: string[];
}

interface AssistantChatPayload {
  messages?: Array<{
    role?: string;
    text?: string;
  }>;
  hskLevel?: number;
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/gemini/assistant-chat', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({
          error: 'Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng kiểm tra mục Settings > Secrets.',
        });
      }

      const body = req.body as AssistantChatPayload;
      const rawMessages = Array.isArray(body?.messages) ? body.messages : [];
      const sanitizedMessages = rawMessages
        .slice(-10)
        .map((m) => ({
          role: m?.role === 'assistant' ? 'model' : 'user',
          text: String(m?.text || '').trim().slice(0, 1000),
        }))
        .filter((m) => Boolean(m.text));

      if (
        sanitizedMessages.length === 0 ||
        sanitizedMessages[sanitizedMessages.length - 1].role !== 'user'
      ) {
        return res.status(400).json({
          error: 'Vui lòng nhập câu hỏi tiếng Trung hợp lệ cho Dê An An.',
        });
      }

      const hskLevelNum = Number(body?.hskLevel);
      const levelContext =
        Number.isFinite(hskLevelNum) && hskLevelNum >= 1 && hskLevelNum <= 9
          ? `\nNgữ cảnh hiện tại: Học viên đang chọn trình độ HSK ${Math.round(hskLevelNum)}.`
          : '';

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: sanitizedMessages.map((m) => ({
          role: m.role,
          parts: [{ text: m.text }],
        })),
        config: {
          systemInstruction: `${ASSISTANT_SYSTEM_PROMPT}${levelContext}`,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const reply = (response.text ?? '').trim();
      if (!reply) {
        return res.status(502).json({
          error: 'Dê An An chưa nhận được phản hồi từ Gemini AI. Vui lòng thử lại.',
        });
      }

      return res.json({ reply });
    } catch (error) {
      console.error('Gemini assistant chat error:', error);
      const message =
        error instanceof Error ? error.message : 'Không thể kết nối Dê An An AI lúc này.';
      return res.status(500).json({
        error: `Lỗi Dê An An AI: ${message}`,
      });
    }
  });

  app.post('/api/gemini/sentence-exercises', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({
          error: 'Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng kiểm tra mục Settings > Secrets.',
        });
      }

      const body = req.body as SentenceExercisePayload;
      const currentWords = Array.isArray(body?.currentWords) ? body.currentWords.slice(0, 25) : [];
      const priorWords = Array.isArray(body?.priorWords) ? body.priorWords.slice(0, 80) : [];
      const hskLevel = Math.min(9, Math.max(1, Number(body?.hskLevel || 1)));
      const lessonTitle = String(body?.lessonTitle || `HSK ${hskLevel}`).slice(0, 160);
      const count = Math.min(8, Math.max(3, Number(body?.count || 5)));

      if (currentWords.length === 0) {
        return res.status(400).json({
          error: 'Bài học hiện tại chưa có từ vựng để tạo câu ghép.',
        });
      }

      const formatList = (list: WordPromptItem[]) =>
        list
          .map((w) => `${String(w.hanzi).trim()} (${String(w.pinyin).trim()} - ${String(w.meaning).trim()})`)
          .join('; ');

      const prompt = [
        `Hãy tạo đúng ${count} câu tiếng Trung giản thể tự nhiên, đúng ngữ pháp ở trình độ HSK ${hskLevel} cho bài "${lessonTitle}".`,
        `Từ mới trọng tâm của bài hiện tại (mỗi câu BẮT BUỘC dùng ít nhất 1-2 từ trong nhóm này): ${formatList(currentWords)}.`,
        priorWords.length > 0
          ? `Từ vựng đã học ở các bài trước / cấp HSK thấp hơn (ưu tiên kết hợp cùng để ôn tập): ${formatList(priorWords)}.`
          : 'Hãy kết hợp linh hoạt các từ trong bài hiện tại cùng các hư từ/đại từ cơ bản nhất của HSK 1 (như 我, 你, 他, 是, 吗, 很, 的, 不, 了) nếu cần thiết.',
        'Yêu cầu cho mỗi câu:',
        '1. sentenceHanzi: Câu tiếng Trung giản thể hoàn chỉnh có dấu câu cuối.',
        '2. sentencePinyin: Pinyin chuẩn có thanh điệu.',
        '3. sentenceMeaning: Nghĩa tiếng Việt tự nhiên, sát nghĩa.',
        '4. tokens: Mảng gồm 3 đến 8 mảnh từ/cụm từ tiếng Trung để học viên ghép lại thành câu. Khi ghép nối tất cả phần tử trong tokens (không thêm khoảng trắng) phải khớp chính xác sentenceHanzi.',
        '5. usedWords: Danh sách chữ Hán các từ vựng bài học/bài trước đã dùng trong câu.',
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'Bạn là giảng viên tiếng Trung chuẩn HSK 3.0 cho người Việt. Luôn trả về JSON hợp lệ theo schema, câu văn tự nhiên, chuẩn xác và phù hợp với trình độ HSK của học viên.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                sentenceHanzi: { type: Type.STRING },
                sentencePinyin: { type: Type.STRING },
                sentenceMeaning: { type: Type.STRING },
                tokens: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                usedWords: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: [
                'sentenceHanzi',
                'sentencePinyin',
                'sentenceMeaning',
                'tokens',
                'usedWords',
              ],
            },
          },
        },
      });

      const rawText = (response.text ?? '[]').trim();
      const parsed = JSON.parse(rawText) as GeneratedSentenceItem[];
      if (!Array.isArray(parsed)) {
        return res.status(502).json({ error: 'Phản hồi từ Gemini AI không đúng định dạng mảng.' });
      }

      const items = parsed
        .map((item) => {
          const sentenceHanzi = String(item.sentenceHanzi || '').trim();
          const sentencePinyin = String(item.sentencePinyin || '').trim();
          const sentenceMeaning = String(item.sentenceMeaning || '').trim();
          const tokens = Array.isArray(item.tokens)
            ? item.tokens.map((t) => String(t).trim()).filter(Boolean)
            : [];
          const usedWords = Array.isArray(item.usedWords)
            ? item.usedWords.map((w) => String(w).trim()).filter(Boolean)
            : [];

          return {
            sentenceHanzi,
            sentencePinyin,
            sentenceMeaning,
            tokens,
            usedWords,
          };
        })
        .filter((item) => item.sentenceHanzi && item.sentenceMeaning && item.tokens.length >= 2);

      return res.json({ items });
    } catch (error) {
      console.error('Gemini sentence generation error:', error);
      const message =
        error instanceof Error ? error.message : 'Không thể tạo câu ghép từ Gemini AI.';
      return res.status(500).json({
        error: `Lỗi Gemini AI: ${message}`,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void createApp();
