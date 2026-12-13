import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  Headphones,
  Home,
  Languages,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { isAdminAccountEmail } from '../config/auth';
import { auth } from '../lib/firebase';
import { AdminHotExamAudioModal } from './AdminHotExamAudioModal';
import { AdminHotExamImportModal } from './AdminHotExamImportModal';
import {
  adminDeleteBlogPost,
  adminDeleteHotExam,
  adminDeleteLetterEntry,
  adminDeleteSpotlightVocab,
  adminDeleteStory,
  adminSaveBlogPost,
  adminSaveHotExam,
  adminSaveLetterEntry,
  adminSaveSiteHomeConfig,
  adminSaveSpotlightVocab,
  adminSaveStory,
  fetchAdminCmsContent,
  getDefaultSiteCmsContent,
} from '../services/firestoreService';
import type {
  ManagedBlogPost,
  ManagedHotExam,
  ManagedLetterEntry,
  ManagedSpotlightVocab,
  ManagedStory,
  RubyToken,
  SiteBannerSlide,
  SiteCmsContent,
  SiteHomeConfig,
  SpotlightVisualKind,
  VocabWord,
} from '../types/hsk';

export type AdminCmsTab =
  | 'hotExams'
  | 'blogPosts'
  | 'vocabLetters'
  | 'stories'
  | 'homeConfig';

interface AdminCmsPanelProps {
  activeTab: AdminCmsTab;
  adminUid: string;
  words: VocabWord[];
  onCmsContentChanged?: () => Promise<void> | void;
  onNotify: (msg: string, isError?: boolean) => void;
}

function serializeRubyTokens(tokens: RubyToken[]): string {
  return tokens
    .map((t) => (t.pinyin ? `${t.char}|${t.pinyin}` : t.char))
    .join('\n');
}

function parseRubyTokens(text: string): RubyToken[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [charPart, ...pinyinParts] = line.split('|');
      return {
        char: (charPart || '').trim(),
        pinyin: pinyinParts.join('|').trim(),
      };
    })
    .filter((t) => t.char.length > 0);
}

function serializeTriples(
  items: Array<{ hanzi: string; pinyin: string; meaning: string }>,
): string {
  return items.map((s) => `${s.hanzi} | ${s.pinyin} | ${s.meaning}`).join('\n');
}

function parseTriples(
  text: string,
): Array<{ hanzi: string; pinyin: string; meaning: string }> {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split('|').map((p) => p.trim());
      return {
        hanzi: parts[0] || '',
        pinyin: parts[1] || '',
        meaning: parts.slice(2).join(' | ') || '',
      };
    })
    .filter((item) => item.hanzi.length > 0);
}

export const AdminCmsPanel: React.FC<AdminCmsPanelProps> = ({
  activeTab,
  adminUid,
  words,
  onCmsContentChanged,
  onNotify,
}) => {
  const [cms, setCms] = useState<SiteCmsContent>(() => ({
    hotExams: [],
    blogPosts: [],
    spotlightVocab: [],
    letterEntries: [],
    stories: [],
    siteHomeConfig: getDefaultSiteCmsContent().siteHomeConfig,
  }));
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // Hot Exam Modal & Import Modal & Bulk Audio Modal
  const [editingExam, setEditingExam] = useState<ManagedHotExam | null>(null);
  const [isNewExam, setIsNewExam] = useState(false);
  const [examSkillsText, setExamSkillsText] = useState('');
  const [examImportOpen, setExamImportOpen] = useState(false);
  const [audioUploadExam, setAudioUploadExam] = useState<ManagedHotExam | null>(null);

  const isVerifiedAdmin =
    Boolean(auth.currentUser?.emailVerified) && isAdminAccountEmail(auth.currentUser?.email);

  // Blog Post Modal
  const [editingPost, setEditingPost] = useState<ManagedBlogPost | null>(null);
  const [isNewPost, setIsNewPost] = useState(false);

  // Spotlight Vocab Modal
  const [editingSpot, setEditingSpot] = useState<ManagedSpotlightVocab | null>(null);
  const [isNewSpot, setIsNewSpot] = useState(false);

  // Letter / Slang Modal
  const [editingLetter, setEditingLetter] = useState<ManagedLetterEntry | null>(null);
  const [isNewLetter, setIsNewLetter] = useState(false);
  const [letterTokensText, setLetterTokensText] = useState('');
  const [letterKindFilter, setLetterKindFilter] = useState<'all' | 'letters' | 'slang'>('all');

  // Story Modal
  const [editingStory, setEditingStory] = useState<ManagedStory | null>(null);
  const [isNewStory, setIsNewStory] = useState(false);
  const [storyChapterTexts, setStoryChapterTexts] = useState<string[]>([]);
  const [storyVocabText, setStoryVocabText] = useState('');

  // Home Config Draft
  const [homeDraft, setHomeDraft] = useState<SiteHomeConfig>(
    () => getDefaultSiteCmsContent().siteHomeConfig,
  );

  const publishedVocabCountByLevel = useMemo(() => {
    const map = new Map<number, number>();
    for (const w of words) {
      if (!w.isPublished) continue;
      map.set(w.hskLevel, (map.get(w.hskLevel) || 0) + 1);
    }
    return map;
  }, [words]);

  const loadCms = useCallback(async () => {
    setLoading(true);
    try {
      const next = await fetchAdminCmsContent();
      setCms(next);
      setHomeDraft(next.siteHomeConfig);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Không thể tải dữ liệu CMS từ Firestore.',
        true,
      );
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    void loadCms();
  }, [loadCms]);

  const syncAfterMutation = async (message: string) => {
    await loadCms();
    await onCmsContentChanged?.();
    onNotify(message, false);
  };

  /* -------------------- HOT EXAMS -------------------- */
  const openNewExamModal = () => {
    setIsNewExam(true);
    setExamSkillsText('Nghe · 15 phút · 20 câu\nĐọc · 17 phút · 20 câu');
    setEditingExam({
      id: `exam_${Date.now().toString(36)}`,
      code: 'H10001',
      hskLevel: 1,
      versionTag: '3.0',
      publisher: 'Hán Ngữ HSK',
      durationMinutes: 40,
      questionCount: 40,
      views: 0,
      skills: [],
      isPublished: true,
    });
  };

  const openEditExamModal = (exam: ManagedHotExam) => {
    setIsNewExam(false);
    setExamSkillsText(exam.skills.map((s) => s.label).join('\n'));
    setEditingExam({ ...exam });
  };

  const handleSaveExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingExam) return;
    setBusy(true);
    try {
      const skills = examSkillsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((label) => ({ label }));
      await adminSaveHotExam({ ...editingExam, skills }, isNewExam);
      setEditingExam(null);
      await syncAfterMutation(`Đã lưu bộ đề ${editingExam.code}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Lỗi khi lưu bộ đề.', true);
    } finally {
      setBusy(false);
    }
  };

  /* -------------------- BLOG POSTS -------------------- */
  const openNewPostModal = () => {
    setIsNewPost(true);
    const nextRank = cms.blogPosts.length > 0 ? Math.max(...cms.blogPosts.map((p) => p.rank)) + 1 : 1;
    setEditingPost({
      id: `blog_${Date.now().toString(36)}`,
      rank: nextRank,
      title: '',
      category: 'Lộ trình học',
      readTime: '5 phút đọc',
      excerpt: '',
      sections: [{ heading: 'Nội dung chính', content: '' }],
      isPublished: true,
    });
  };

  const handleSavePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPost) return;
    setBusy(true);
    try {
      await adminSaveBlogPost(editingPost, isNewPost);
      setEditingPost(null);
      await syncAfterMutation(`Đã lưu bài viết "${editingPost.title}".`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Lỗi khi lưu bài viết.', true);
    } finally {
      setBusy(false);
    }
  };

  /* -------------------- SPOTLIGHT VOCAB -------------------- */
  const openNewSpotModal = () => {
    setIsNewSpot(true);
    setEditingSpot({
      id: `spot_${Date.now().toString(36)}`,
      hanzi: '',
      pinyin: '',
      sinoViet: '',
      meaning: '',
      hskLevel: 1,
      exampleHanzi: '',
      examplePinyin: '',
      exampleMeaning: '',
      visualKind: 'book',
      isPublished: true,
    });
  };

  const handleSaveSpot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSpot) return;
    setBusy(true);
    try {
      await adminSaveSpotlightVocab(editingSpot, isNewSpot);
      setEditingSpot(null);
      await syncAfterMutation(`Đã lưu từ nổi bật "${editingSpot.hanzi}".`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Lỗi khi lưu từ nổi bật.', true);
    } finally {
      setBusy(false);
    }
  };

  /* -------------------- LETTERS & SLANG -------------------- */
  const openNewLetterModal = () => {
    setIsNewLetter(true);
    setLetterTokensText('每|měi\n一|yì\n天|tiān\n。');
    setEditingLetter({
      id: `letter_${Date.now().toString(36)}`,
      kind: 'letters',
      tag: 'Thư mới',
      tokens: [],
      translation: '',
      saveWord: {
        hanzi: '学习',
        pinyin: 'xuéxí',
        meaning: 'học tập',
        hskLevel: 1,
      },
      isPublished: true,
    });
  };

  const openEditLetterModal = (entry: ManagedLetterEntry) => {
    setIsNewLetter(false);
    setLetterTokensText(serializeRubyTokens(entry.tokens));
    setEditingLetter({ ...entry, saveWord: { ...entry.saveWord } });
  };

  const handleSaveLetter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLetter) return;
    setBusy(true);
    try {
      const tokens = parseRubyTokens(letterTokensText);
      await adminSaveLetterEntry({ ...editingLetter, tokens }, isNewLetter);
      setEditingLetter(null);
      await syncAfterMutation(`Đã lưu mục "${editingLetter.tag}".`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Lỗi khi lưu mục thư/từ lóng.', true);
    } finally {
      setBusy(false);
    }
  };

  /* -------------------- GRADED STORIES -------------------- */
  const openNewStoryModal = () => {
    setIsNewStory(true);
    setStoryChapterTexts(['你好！ | Nǐ hǎo! | Xin chào!\n我学习汉语。 | Wǒ xuéxí Hànyǔ. | Tôi học tiếng Trung.']);
    setStoryVocabText('汉语 | Hànyǔ | tiếng Trung');
    setEditingStory({
      id: `story_${Date.now().toString(36)}`,
      hskLevel: 1,
      topic: 'Đời sống',
      hanziTitle: '',
      pinyinTitle: '',
      viTitle: '',
      summary: '',
      readMinutes: 5,
      chapters: [{ id: 'ch1', title: 'Chương 1: Mở đầu', sentences: [] }],
      vocabNotes: [],
      isPublished: true,
    });
  };

  const openEditStoryModal = (story: ManagedStory) => {
    setIsNewStory(false);
    setStoryChapterTexts(story.chapters.map((ch) => serializeTriples(ch.sentences)));
    setStoryVocabText(serializeTriples(story.vocabNotes));
    setEditingStory({
      ...story,
      chapters: story.chapters.map((ch) => ({ ...ch })),
      vocabNotes: [...story.vocabNotes],
    });
  };

  const handleSaveStory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStory) return;
    setBusy(true);
    try {
      const chapters = editingStory.chapters.map((ch, idx) => ({
        ...ch,
        sentences: parseTriples(storyChapterTexts[idx] || ''),
      }));
      const vocabNotes = parseTriples(storyVocabText);
      await adminSaveStory({ ...editingStory, chapters, vocabNotes }, isNewStory);
      setEditingStory(null);
      await syncAfterMutation(`Đã lưu truyện "${editingStory.viTitle}".`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Lỗi khi lưu truyện.', true);
    } finally {
      setBusy(false);
    }
  };

  /* -------------------- HOME & FOOTER CONFIG -------------------- */
  const handleSaveHomeConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await adminSaveSiteHomeConfig(homeDraft, adminUid);
      await syncAfterMutation('Đã lưu cấu hình Trang chủ & Chân trang lên Firestore.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Lỗi khi lưu cấu hình trang chủ.', true);
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-3xl bg-white border border-[#EADFCC] p-8 text-center text-sm text-[#6E5F51]">
        Đang tải dữ liệu quản trị nội dung từ Firestore...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* ==================== TAB 1: ĐỀ THI HOT ==================== */}
      {activeTab === 'hotExams' && (
        <div className="rounded-3xl bg-white border border-[#EADFCC] p-5 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EADFCC]">
            <div>
              <h3 className="font-serif-vn text-lg font-extrabold text-[#2B2118]">
                Quản lý Đề thi Hot ({cms.hotExams.length})
              </h3>
              <p className="text-xs text-[#6E5F51] mt-0.5">
                Trang chủ chỉ tự động hiển thị các bộ đề đang xuất bản thuộc cấp HSK đã có ít nhất 1 từ vựng đã xuất bản.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setExamImportOpen(true)}
                className="min-h-[40px] px-4 rounded-full border border-[#EADFCC] bg-[#FFFDF9] hover:bg-[#FFF3E0] text-[#1E5B3A] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                <span>Nhập đề thi từ file</span>
              </button>
              <button
                type="button"
                onClick={openNewExamModal}
                className="min-h-[40px] px-4 rounded-full bg-[#C8282E] hover:bg-[#A91E23] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Thêm bộ đề</span>
              </button>
            </div>
          </div>

          {cms.hotExams.length === 0 ? (
            <div className="p-6 rounded-2xl bg-[#FFFDF9] border border-[#EADFCC] text-center space-y-2">
              <p className="text-sm font-bold text-[#2B2118]">
                Chưa có bộ đề nào lưu trên Firestore
              </p>
              <p className="text-xs text-[#6E5F51]">
                Hãy bấm &ldquo;Thêm bộ đề&rdquo; hoặc &ldquo;Nhập đề thi từ file&rdquo; để tạo bộ đề thi cho các cấp HSK bạn muốn hiển thị.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {cms.hotExams.map((exam) => {
                const vocabCount = publishedVocabCountByLevel.get(exam.hskLevel) || 0;
                const isDisplayEligible = exam.hasQuestions || vocabCount > 0;
                return (
                  <div
                    key={exam.id}
                    className="p-4 rounded-2xl border border-[#EADFCC] bg-[#FFFDF9] flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-serif-vn text-base font-extrabold text-[#2B2118]">
                            {exam.code}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-[#FCE8EC] text-[#C8282E] text-[10px] font-extrabold">
                            HSK {exam.hskLevel}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-[#FFF3E0] text-[#8E5B24] text-[10px] font-extrabold">
                            v{exam.versionTag}
                          </span>
                          {exam.hasQuestions && (
                            <span className="px-2 py-0.5 rounded-full bg-[#E3F2DC] text-[#1E5B3A] text-[10px] font-extrabold">
                              Đã nhập {exam.questionCount} câu
                            </span>
                          )}
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                            exam.isPublished
                              ? 'bg-[#E3F2DC] text-[#1E5B3A]'
                              : 'bg-[#FFF3E0] text-[#6E5F51]'
                          }`}
                        >
                          {exam.isPublished ? 'Đang xuất bản' : 'Đang ẩn'}
                        </span>
                      </div>

                      {exam.title && (
                        <p className="text-xs font-bold text-[#2B2118] line-clamp-1">
                          {exam.title}
                        </p>
                      )}

                      <p className="text-xs text-[#6E5F51]">
                        {exam.publisher} · {exam.durationMinutes} phút · {exam.questionCount} câu ·{' '}
                        {exam.views.toLocaleString('vi-VN')} lượt xem
                      </p>

                      <p
                        className={`text-[11px] font-bold inline-flex items-center gap-1 ${
                          isDisplayEligible ? 'text-[#1E5B3A]' : 'text-[#C8282E]'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {exam.hasQuestions
                            ? exam.isPublished
                              ? 'Có sẵn bộ câu hỏi — Đang hiện trên Trang chủ'
                              : 'Có sẵn bộ câu hỏi — Đang tắt xuất bản'
                            : `HSK ${exam.hskLevel}: ${vocabCount} từ vựng — ${
                                vocabCount > 0
                                  ? exam.isPublished
                                    ? 'Đang hiện trên Trang chủ'
                                    : 'Đang tắt xuất bản'
                                  : 'Tự động ẩn (chưa có từ vựng)'
                              }`}
                        </span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-1.5 pt-2 border-t border-[#EADFCC]/70">
                      <button
                        type="button"
                        disabled={!isVerifiedAdmin}
                        onClick={() => setAudioUploadExam(exam)}
                        className="min-h-[34px] px-3 rounded-full border border-[#EADFCC] bg-[#FFF9F0] hover:bg-[#FFF3E0] text-xs font-extrabold text-[#1E5B3A] inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                      >
                        <Headphones className="w-3.5 h-3.5" />
                        <span>Tải âm thanh</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            await adminSaveHotExam(
                              { ...exam, isPublished: !exam.isPublished },
                              false,
                            );
                            await syncAfterMutation(
                              `Đã ${exam.isPublished ? 'ẩn' : 'hiện'} bộ đề ${exam.code}.`,
                            );
                          } catch (err) {
                            onNotify(err instanceof Error ? err.message : 'Lỗi cập nhật.', true);
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className="min-h-[34px] px-3 rounded-full border border-[#EADFCC] bg-white hover:bg-[#FFF3E0] text-xs font-bold text-[#2B2118] inline-flex items-center gap-1 cursor-pointer"
                      >
                        {exam.isPublished ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        <span>{exam.isPublished ? 'Ẩn' : 'Hiện'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditExamModal(exam)}
                        className="min-h-[34px] px-3 rounded-full border border-[#EADFCC] bg-white hover:bg-[#FFF3E0] text-xs font-bold text-[#2B2118] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Sửa</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            await adminDeleteHotExam(exam.id);
                            await syncAfterMutation(`Đã xóa bộ đề ${exam.code}.`);
                          } catch (err) {
                            onNotify(err instanceof Error ? err.message : 'Không thể xóa.', true);
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className="min-h-[34px] px-3 rounded-full border border-[#C8282E]/30 bg-[#FCE8EC] hover:bg-[#f9d5dc] text-xs font-bold text-[#C8282E] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Xóa</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 2: BLOG & TIN TỨC ==================== */}
      {activeTab === 'blogPosts' && (
        <div className="rounded-3xl bg-white border border-[#EADFCC] p-5 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EADFCC]">
            <div>
              <h3 className="font-serif-vn text-lg font-extrabold text-[#2B2118]">
                Quản lý Bài viết Blog ({cms.blogPosts.length})
              </h3>
              <p className="text-xs text-[#6E5F51] mt-0.5">
                Thêm, sửa, sắp xếp thứ hạng hiển thị hoặc ẩn bài viết ở mục &ldquo;Bài viết blog nổi bật&rdquo;.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={openNewPostModal}
                className="min-h-[40px] px-4 rounded-full bg-[#C8282E] hover:bg-[#A91E23] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Thêm bài viết</span>
              </button>
            </div>
          </div>

          {cms.blogPosts.length === 0 ? (
            <p className="text-xs text-[#6E5F51] py-6 text-center">
              Chưa có bài viết nào trên Firestore. Bấm &ldquo;Thêm bài viết&rdquo; để đăng bài mới.
            </p>
          ) : (
            <div className="space-y-2.5">
              {cms.blogPosts.map((post) => (
                <div
                  key={post.id}
                  className="p-4 rounded-2xl border border-[#EADFCC] bg-[#FFFDF9] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-lg bg-[#C8282E] text-white font-mono-num text-xs font-extrabold flex items-center justify-center shrink-0">
                        {post.rank}
                      </span>
                      <span className="text-sm font-extrabold text-[#2B2118] truncate">
                        {post.title}
                      </span>
                    </div>
                    <p className="text-xs text-[#6E5F51]">
                      {post.category} · {post.readTime} · {post.sections.length} mục nội dung ·{' '}
                      <strong className={post.isPublished ? 'text-[#1E5B3A]' : 'text-[#C8282E]'}>
                        {post.isPublished ? 'Đang xuất bản' : 'Đang ẩn'}
                      </strong>
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await adminSaveBlogPost(
                            { ...post, isPublished: !post.isPublished },
                            false,
                          );
                          await syncAfterMutation(`Đã cập nhật trạng thái bài "${post.title}".`);
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="min-h-[34px] px-3 rounded-full border border-[#EADFCC] bg-white hover:bg-[#FFF3E0] text-xs font-bold text-[#2B2118] cursor-pointer"
                    >
                      {post.isPublished ? 'Ẩn' : 'Hiện'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsNewPost(false);
                        setEditingPost({
                          ...post,
                          sections: post.sections.map((s) => ({ ...s })),
                        });
                      }}
                      className="min-h-[34px] px-3 rounded-full border border-[#EADFCC] bg-white hover:bg-[#FFF3E0] text-xs font-bold text-[#2B2118] cursor-pointer"
                    >
                      Sửa
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await adminDeleteBlogPost(post.id);
                          await syncAfterMutation('Đã xóa bài viết.');
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="min-h-[34px] px-3 rounded-full border border-[#C8282E]/30 bg-[#FCE8EC] text-xs font-bold text-[#C8282E] cursor-pointer"
                    >
                      Xóa
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 3: TỪ VỰNG NỔI BẬT & 1001 THƯ / GEN Z ==================== */}
      {activeTab === 'vocabLetters' && (
        <div className="space-y-5">
          {/* Card 1: Spotlight Vocab */}
          <div className="rounded-3xl bg-white border border-[#EADFCC] p-5 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EADFCC]">
              <div>
                <h3 className="font-serif-vn text-lg font-extrabold text-[#2B2118] flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#C8282E]" />
                  <span>Từ vựng ngẫu nhiên trên Trang chủ ({cms.spotlightVocab.length})</span>
                </h3>
                <p className="text-xs text-[#6E5F51] mt-0.5">
                  Quản lý danh sách thẻ từ vựng nổi bật hiển thị ở cột phải Trang chủ.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={openNewSpotModal}
                  className="min-h-[38px] px-4 rounded-full bg-[#1E5B3A] hover:bg-[#17462C] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Thêm từ nổi bật</span>
                </button>
              </div>
            </div>

            {cms.spotlightVocab.length === 0 ? (
              <p className="text-xs text-[#6E5F51] py-4 text-center">
                Chưa có từ nổi bật nào trên Firestore.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {cms.spotlightVocab.map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-2xl border border-[#EADFCC] bg-[#FFFDF9] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-hanzi text-xl font-bold text-[#2B2118]">
                          {item.hanzi}
                        </span>
                        <span className="text-xs font-bold text-[#C8282E]">{item.pinyin}</span>
                        <span className="px-2 py-0.5 rounded-full bg-[#E3F2DC] text-[#1E5B3A] text-[10px] font-extrabold">
                          HSK {item.hskLevel}
                        </span>
                      </div>
                      <p className="text-xs text-[#6E5F51] truncate">{item.meaning}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setIsNewSpot(false);
                          setEditingSpot({ ...item });
                        }}
                        className="min-h-[32px] px-2.5 rounded-full border border-[#EADFCC] bg-white text-xs font-bold cursor-pointer"
                      >
                        Sửa
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            await adminDeleteSpotlightVocab(item.id);
                            await syncAfterMutation(`Đã xóa từ "${item.hanzi}".`);
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className="min-h-[32px] px-2.5 rounded-full bg-[#FCE8EC] text-xs font-bold text-[#C8282E] cursor-pointer"
                      >
                        Xóa
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Card 2: 1001 Bức thư & Từ lóng Gen Z */}
          <div className="rounded-3xl bg-white border border-[#EADFCC] p-5 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EADFCC]">
              <div>
                <h3 className="font-serif-vn text-lg font-extrabold text-[#2B2118] flex items-center gap-2">
                  <Languages className="w-4 h-4 text-[#1E5B3A]" />
                  <span>1001 Bức thư &amp; Từ lóng Gen Z ({cms.letterEntries.length})</span>
                </h3>
                <p className="text-xs text-[#6E5F51] mt-0.5">
                  Quản lý câu trích dẫn có phiên âm Pinyin từng chữ và từ vựng lưu nhanh vào SRS.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={openNewLetterModal}
                  className="min-h-[38px] px-4 rounded-full bg-[#C8282E] hover:bg-[#A91E23] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Thêm thư / từ lóng</span>
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'Tất cả' },
                  { id: 'letters', label: '1001 Bức thư' },
                  { id: 'slang', label: 'Từ lóng Gen Z' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setLetterKindFilter(f.id)}
                  className={`min-h-[32px] px-3 rounded-full text-xs font-bold border cursor-pointer ${
                    letterKindFilter === f.id
                      ? 'bg-[#1E5B3A] text-white border-[#1E5B3A]'
                      : 'bg-[#FFF9F0] text-[#2B2118] border-[#EADFCC]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {cms.letterEntries.length === 0 ? (
              <p className="text-xs text-[#6E5F51] py-4 text-center">
                Chưa có mục thư/từ lóng nào trên Firestore.
              </p>
            ) : (
              <div className="space-y-2.5">
                {cms.letterEntries
                  .filter((e) => letterKindFilter === 'all' || e.kind === letterKindFilter)
                  .map((entry) => (
                    <div
                      key={entry.id}
                      className="p-3.5 rounded-2xl border border-[#EADFCC] bg-[#FFFDF9] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded-full bg-[#E3F2DC] text-[#1E5B3A] text-[10px] font-extrabold">
                            {entry.kind === 'slang' ? 'Từ lóng Gen Z' : '1001 Bức thư'}
                          </span>
                          <span className="text-xs font-extrabold text-[#2B2118]">
                            {entry.tag}
                          </span>
                        </div>
                        <p className="font-hanzi text-sm text-[#2B2118]">
                          {entry.tokens.map((t) => t.char).join('')}
                        </p>
                        <p className="text-xs text-[#6E5F51] truncate">{entry.translation}</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditLetterModal(entry)}
                          className="min-h-[32px] px-3 rounded-full border border-[#EADFCC] bg-white text-xs font-bold cursor-pointer"
                        >
                          Sửa
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            setBusy(true);
                            try {
                              await adminDeleteLetterEntry(entry.id);
                              await syncAfterMutation(`Đã xóa "${entry.tag}".`);
                            } finally {
                              setBusy(false);
                            }
                          }}
                          className="min-h-[32px] px-3 rounded-full bg-[#FCE8EC] text-xs font-bold text-[#C8282E] cursor-pointer"
                        >
                          Xóa
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== TAB 4: KHO TRUYỆN HSK ==================== */}
      {activeTab === 'stories' && (
        <div className="rounded-3xl bg-white border border-[#EADFCC] p-5 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EADFCC]">
            <div>
              <h3 className="font-serif-vn text-lg font-extrabold text-[#2B2118] flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#1E5B3A]" />
                <span>Quản lý Kho Truyện Phân Cấp ({cms.stories.length})</span>
              </h3>
              <p className="text-xs text-[#6E5F51] mt-0.5">
                Quản lý truyện chia chương, Pinyin, bản dịch từng câu và từ vựng lưu nhanh SRS.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={openNewStoryModal}
                className="min-h-[40px] px-4 rounded-full bg-[#C8282E] hover:bg-[#A91E23] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Thêm truyện mới</span>
              </button>
            </div>
          </div>

          {cms.stories.length === 0 ? (
            <p className="text-xs text-[#6E5F51] py-6 text-center">
              Chưa có truyện nào lưu trên Firestore. Hãy bấm &ldquo;Thêm truyện mới&rdquo; để tạo truyện HSK.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {cms.stories.map((story) => (
                <div
                  key={story.id}
                  className="p-4 rounded-2xl border border-[#EADFCC] bg-[#FFFDF9] flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-full bg-[#C8282E] text-white text-[10px] font-extrabold">
                          HSK {story.hskLevel}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[#FFF3E0] text-[#8E5B24] text-[10px] font-extrabold">
                          {story.topic}
                        </span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                          story.isPublished
                            ? 'bg-[#E3F2DC] text-[#1E5B3A]'
                            : 'bg-[#FFF3E0] text-[#6E5F51]'
                        }`}
                      >
                        {story.isPublished ? 'Đang hiện' : 'Đang ẩn'}
                      </span>
                    </div>
                    <p className="font-hanzi text-lg font-bold text-[#2B2118]">
                      {story.hanziTitle}
                    </p>
                    <p className="text-sm font-extrabold text-[#2B2118]">{story.viTitle}</p>
                    <p className="text-xs text-[#6E5F51]">
                      {story.chapters.length} chương · {story.readMinutes} phút ·{' '}
                      {story.vocabNotes.length} từ ghi chú
                    </p>
                  </div>

                  <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-[#EADFCC]/70">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await adminSaveStory(
                            { ...story, isPublished: !story.isPublished },
                            false,
                          );
                          await syncAfterMutation(
                            `Đã ${story.isPublished ? 'ẩn' : 'hiện'} truyện "${story.viTitle}".`,
                          );
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="min-h-[34px] px-3 rounded-full border border-[#EADFCC] bg-white text-xs font-bold cursor-pointer"
                    >
                      {story.isPublished ? 'Ẩn' : 'Hiện'}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditStoryModal(story)}
                      className="min-h-[34px] px-3 rounded-full border border-[#EADFCC] bg-white text-xs font-bold cursor-pointer"
                    >
                      Sửa
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await adminDeleteStory(story.id);
                          await syncAfterMutation(`Đã xóa truyện "${story.viTitle}".`);
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="min-h-[34px] px-3 rounded-full bg-[#FCE8EC] text-xs font-bold text-[#C8282E] cursor-pointer"
                    >
                      Xóa
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 5: CẤU HÌNH TRANG CHỦ & FOOTER ==================== */}
      {activeTab === 'homeConfig' && (
        <form
          onSubmit={handleSaveHomeConfig}
          className="rounded-3xl bg-white border border-[#EADFCC] p-5 space-y-5 shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EADFCC]">
            <div>
              <h3 className="font-serif-vn text-lg font-extrabold text-[#2B2118] flex items-center gap-2">
                <Home className="w-4 h-4 text-[#1E5B3A]" />
                <span>Cấu hình Trang chủ, Banner &amp; Chân trang</span>
              </h3>
              <p className="text-xs text-[#6E5F51] mt-0.5">
                Thay đổi thanh thông báo chạy chữ, các slide banner chính và thông tin liên hệ dưới chân trang.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={busy}
                className="min-h-[40px] px-5 rounded-full bg-[#C8282E] hover:bg-[#A91E23] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {busy ? 'Đang lưu...' : 'Lưu cấu hình Trang chủ'}
              </button>
            </div>
          </div>

          {/* Ticker */}
          <div className="p-4 rounded-2xl bg-[#FFFDF9] border border-[#EADFCC] space-y-3">
            <h4 className="text-sm font-extrabold text-[#2B2118]">Thanh thông báo chạy ngang</h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#6E5F51] mb-1">Nhãn tag</label>
                <input
                  type="text"
                  value={homeDraft.tickerBadge}
                  onChange={(e) => setHomeDraft({ ...homeDraft, tickerBadge: e.target.value })}
                  className="w-full min-h-[38px] px-3 rounded-xl border border-[#EADFCC] bg-white text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-[#6E5F51] mb-1">Nội dung chạy chữ</label>
                <input
                  type="text"
                  value={homeDraft.tickerText}
                  onChange={(e) => setHomeDraft({ ...homeDraft, tickerText: e.target.value })}
                  className="w-full min-h-[38px] px-3 rounded-xl border border-[#EADFCC] bg-white text-xs"
                />
              </div>
            </div>
          </div>

          {/* Hero Slides */}
          <div className="p-4 rounded-2xl bg-[#FFFDF9] border border-[#EADFCC] space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-extrabold text-[#2B2118]">
                Slide Banner Chính ({homeDraft.heroSlides.length})
              </h4>
              <button
                type="button"
                onClick={() => {
                  const nextSlide: SiteBannerSlide = {
                    id: `hero_${Date.now().toString(36)}`,
                    badge: 'Mới cập nhật',
                    title: 'TIÊU ĐỀ BANNER MỚI',
                    subtitle: 'Mô tả ngắn gọn về tính năng hoặc lộ trình.',
                    ctaLabel: 'Khám phá ngay →',
                    action: 'exam',
                    theme: 'green',
                  };
                  setHomeDraft({
                    ...homeDraft,
                    heroSlides: [...homeDraft.heroSlides, nextSlide],
                  });
                }}
                className="text-xs font-extrabold text-[#1E5B3A] cursor-pointer"
              >
                + Thêm slide
              </button>
            </div>
            <div className="space-y-3">
              {homeDraft.heroSlides.map((slide, idx) => (
                <div key={slide.id} className="p-3 rounded-xl bg-white border border-[#EADFCC] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-[#C8282E]">Slide #{idx + 1}</span>
                    {homeDraft.heroSlides.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setHomeDraft({
                            ...homeDraft,
                            heroSlides: homeDraft.heroSlides.filter((_, i) => i !== idx),
                          })
                        }
                        className="text-xs font-bold text-[#C8282E] cursor-pointer"
                      >
                        Xóa slide
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      placeholder="Badge"
                      value={slide.badge}
                      onChange={(e) => {
                        const copy = [...homeDraft.heroSlides];
                        copy[idx] = { ...slide, badge: e.target.value };
                        setHomeDraft({ ...homeDraft, heroSlides: copy });
                      }}
                      className="min-h-[36px] px-2.5 rounded-lg border border-[#EADFCC] text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Tiêu đề lớn"
                      value={slide.title}
                      onChange={(e) => {
                        const copy = [...homeDraft.heroSlides];
                        copy[idx] = { ...slide, title: e.target.value };
                        setHomeDraft({ ...homeDraft, heroSlides: copy });
                      }}
                      className="sm:col-span-2 min-h-[36px] px-2.5 rounded-lg border border-[#EADFCC] text-xs font-bold"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder="Mô tả phụ"
                    value={slide.subtitle}
                    onChange={(e) => {
                      const copy = [...homeDraft.heroSlides];
                      copy[idx] = { ...slide, subtitle: e.target.value };
                      setHomeDraft({ ...homeDraft, heroSlides: copy });
                    }}
                    className="w-full min-h-[36px] px-2.5 rounded-lg border border-[#EADFCC] text-xs"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      placeholder="Nút CTA"
                      value={slide.ctaLabel}
                      onChange={(e) => {
                        const copy = [...homeDraft.heroSlides];
                        copy[idx] = { ...slide, ctaLabel: e.target.value };
                        setHomeDraft({ ...homeDraft, heroSlides: copy });
                      }}
                      className="min-h-[36px] px-2.5 rounded-lg border border-[#EADFCC] text-xs"
                    />
                    <select
                      value={slide.action}
                      onChange={(e) => {
                        const copy = [...homeDraft.heroSlides];
                        copy[idx] = {
                          ...slide,
                          action: e.target.value as SiteBannerSlide['action'],
                        };
                        setHomeDraft({ ...homeDraft, heroSlides: copy });
                      }}
                      className="min-h-[36px] px-2.5 rounded-lg border border-[#EADFCC] text-xs bg-white"
                    >
                      <option value="exam">Mở Thi thử</option>
                      <option value="practice">Mở Luyện 4 kỹ năng</option>
                      <option value="games">Mở Kho Game</option>
                      <option value="stories">Mở Kho Truyện</option>
                    </select>
                    <select
                      value={slide.theme}
                      onChange={(e) => {
                        const copy = [...homeDraft.heroSlides];
                        copy[idx] = {
                          ...slide,
                          theme: e.target.value as SiteBannerSlide['theme'],
                        };
                        setHomeDraft({ ...homeDraft, heroSlides: copy });
                      }}
                      className="min-h-[36px] px-2.5 rounded-lg border border-[#EADFCC] text-xs bg-white"
                    >
                      <option value="green">Nền Xanh Lá</option>
                      <option value="red">Nền Đỏ Lễ Hội</option>
                      <option value="emerald">Nền Ngọc Lục Bảo</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Brand & Footer */}
          <div className="p-4 rounded-2xl bg-[#FFFDF9] border border-[#EADFCC] space-y-3">
            <h4 className="text-sm font-extrabold text-[#2B2118]">
              Thương hiệu &amp; Thông tin Chân trang (Footer)
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#6E5F51] mb-1">Tên thương hiệu</label>
                <input
                  type="text"
                  value={homeDraft.brandName}
                  onChange={(e) => setHomeDraft({ ...homeDraft, brandName: e.target.value })}
                  className="w-full min-h-[38px] px-3 rounded-xl border border-[#EADFCC] bg-white text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#6E5F51] mb-1">Khẩu hiệu dưới logo</label>
                <input
                  type="text"
                  value={homeDraft.brandSubtitle}
                  onChange={(e) => setHomeDraft({ ...homeDraft, brandSubtitle: e.target.value })}
                  className="w-full min-h-[38px] px-3 rounded-xl border border-[#EADFCC] bg-white text-xs"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#6E5F51] mb-1">Mô tả giới thiệu ở Footer</label>
              <textarea
                rows={2}
                value={homeDraft.brandDescription}
                onChange={(e) => setHomeDraft({ ...homeDraft, brandDescription: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-[#EADFCC] bg-white text-xs"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="Đơn vị vận hành"
                value={homeDraft.companyLine}
                onChange={(e) => setHomeDraft({ ...homeDraft, companyLine: e.target.value })}
                className="min-h-[38px] px-3 rounded-xl border border-[#EADFCC] bg-white text-xs"
              />
              <input
                type="text"
                placeholder="Email hỗ trợ"
                value={homeDraft.email}
                onChange={(e) => setHomeDraft({ ...homeDraft, email: e.target.value })}
                className="min-h-[38px] px-3 rounded-xl border border-[#EADFCC] bg-white text-xs"
              />
              <input
                type="text"
                placeholder="Địa chỉ"
                value={homeDraft.address}
                onChange={(e) => setHomeDraft({ ...homeDraft, address: e.target.value })}
                className="min-h-[38px] px-3 rounded-xl border border-[#EADFCC] bg-white text-xs"
              />
              <input
                type="text"
                placeholder="Hotline"
                value={homeDraft.phone}
                onChange={(e) => setHomeDraft({ ...homeDraft, phone: e.target.value })}
                className="min-h-[38px] px-3 rounded-xl border border-[#EADFCC] bg-white text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#6E5F51] mb-1">Ghi chú miễn trừ trách nhiệm</label>
              <textarea
                rows={2}
                value={homeDraft.disclaimer}
                onChange={(e) => setHomeDraft({ ...homeDraft, disclaimer: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-[#EADFCC] bg-white text-xs"
              />
            </div>
          </div>
        </form>
      )}

      {/* ==================== MODAL: HOT EXAM ==================== */}
      {editingExam && (
        <div className="fixed inset-0 z-50 bg-[#2B2118]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveExam}
            className="w-full max-w-lg bg-white rounded-3xl border border-[#EADFCC] p-5 space-y-3.5 shadow-2xl max-h-[88dvh] overflow-y-auto"
          >
            <h3 className="font-serif-vn text-lg font-extrabold text-[#2B2118]">
              {isNewExam ? 'Thêm bộ đề thi Hot' : `Chỉnh sửa đề ${editingExam.code}`}
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#6E5F51] mb-1">Mã đề *</label>
                <input
                  type="text"
                  required
                  value={editingExam.code}
                  onChange={(e) => setEditingExam({ ...editingExam, code: e.target.value })}
                  className="w-full min-h-[38px] px-3 rounded-xl border border-[#EADFCC] text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#6E5F51] mb-1">Cấp HSK (1–9)</label>
                <select
                  value={editingExam.hskLevel}
                  onChange={(e) =>
                    setEditingExam({ ...editingExam, hskLevel: Number(e.target.value) || 1 })
                  }
                  className="w-full min-h-[38px] px-3 rounded-xl border border-[#EADFCC] text-xs bg-white"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((lvl) => (
                    <option key={lvl} value={lvl}>
                      HSK {lvl}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#6E5F51] mb-1">Phiên bản</label>
                <input
                  type="text"
                  value={editingExam.versionTag}
                  onChange={(e) => setEditingExam({ ...editingExam, versionTag: e.target.value })}
                  className="w-full min-h-[38px] px-3 rounded-xl border border-[#EADFCC] text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#6E5F51] mb-1">Đơn vị phát hành</label>
                <input
                  type="text"
                  value={editingExam.publisher}
                  onChange={(e) => setEditingExam({ ...editingExam, publisher: e.target.value })}
                  className="w-full min-h-[38px] px-3 rounded-xl border border-[#EADFCC] text-xs"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#6E5F51] mb-1">Thời gian (phút)</label>
                <input
                  type="number"
                  min={1}
                  value={editingExam.durationMinutes}
                  onChange={(e) =>
                    setEditingExam({
                      ...editingExam,
                      durationMinutes: Number(e.target.value) || 40,
                    })
                  }
                  className="w-full min-h-[38px] px-3 rounded-xl border border-[#EADFCC] text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#6E5F51] mb-1">Số câu</label>
                <input
                  type="number"
                  min={1}
                  value={editingExam.questionCount}
                  onChange={(e) =>
                    setEditingExam({
                      ...editingExam,
                      questionCount: Number(e.target.value) || 40,
                    })
                  }
                  className="w-full min-h-[38px] px-3 rounded-xl border border-[#EADFCC] text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#6E5F51] mb-1">Lượt xem</label>
                <input
                  type="number"
                  min={0}
                  value={editingExam.views}
                  onChange={(e) =>
                    setEditingExam({ ...editingExam, views: Number(e.target.value) || 0 })
                  }
                  className="w-full min-h-[38px] px-3 rounded-xl border border-[#EADFCC] text-xs"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#6E5F51] mb-1">
                Kỹ năng (mỗi dòng 1 chip)
              </label>
              <textarea
                rows={3}
                value={examSkillsText}
                onChange={(e) => setExamSkillsText(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-[#EADFCC] text-xs"
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-bold text-[#2B2118]">
              <input
                type="checkbox"
                checked={editingExam.isPublished}
                onChange={(e) =>
                  setEditingExam({ ...editingExam, isPublished: e.target.checked })
                }
              />
              <span>Xuất bản trên Trang chủ (khi cấp HSK đã có từ vựng)</span>
            </label>
            <div className="flex justify-end gap-2 pt-2 border-t border-[#EADFCC]">
              <button
                type="button"
                onClick={() => setEditingExam(null)}
                className="min-h-[38px] px-4 rounded-full border border-[#EADFCC] text-xs font-bold cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={busy}
                className="min-h-[38px] px-5 rounded-full bg-[#C8282E] text-white text-xs font-extrabold cursor-pointer"
              >
                Lưu bộ đề
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: BLOG POST ==================== */}
      {editingPost && (
        <div className="fixed inset-0 z-50 bg-[#2B2118]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSavePost}
            className="w-full max-w-xl bg-white rounded-3xl border border-[#EADFCC] p-5 space-y-3.5 shadow-2xl max-h-[88dvh] overflow-y-auto"
          >
            <h3 className="font-serif-vn text-lg font-extrabold text-[#2B2118]">
              {isNewPost ? 'Thêm bài viết Blog' : 'Chỉnh sửa bài viết Blog'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-[#6E5F51] mb-1">Tiêu đề *</label>
                <input
                  type="text"
                  required
                  value={editingPost.title}
                  onChange={(e) => setEditingPost({ ...editingPost, title: e.target.value })}
                  className="w-full min-h-[38px] px-3 rounded-xl border border-[#EADFCC] text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#6E5F51] mb-1">Thứ hạng</label>
                <input
                  type="number"
                  min={1}
                  value={editingPost.rank}
                  onChange={(e) =>
                    setEditingPost({ ...editingPost, rank: Number(e.target.value) || 1 })
                  }
                  className="w-full min-h-[38px] px-3 rounded-xl border border-[#EADFCC] text-xs"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="Chuyên mục"
                value={editingPost.category}
                onChange={(e) => setEditingPost({ ...editingPost, category: e.target.value })}
                className="min-h-[38px] px-3 rounded-xl border border-[#EADFCC] text-xs"
              />
              <input
                type="text"
                placeholder="Thời gian đọc"
                value={editingPost.readTime}
                onChange={(e) => setEditingPost({ ...editingPost, readTime: e.target.value })}
                className="min-h-[38px] px-3 rounded-xl border border-[#EADFCC] text-xs"
              />
            </div>
            <textarea
              rows={2}
              placeholder="Tóm tắt ngắn"
              value={editingPost.excerpt}
              onChange={(e) => setEditingPost({ ...editingPost, excerpt: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-[#EADFCC] text-xs"
            />
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#2B2118]">Các phần nội dung</span>
                <button
                  type="button"
                  onClick={() =>
                    setEditingPost({
                      ...editingPost,
                      sections: [...editingPost.sections, { heading: '', content: '' }],
                    })
                  }
                  className="text-xs font-bold text-[#1E5B3A] cursor-pointer"
                >
                  + Thêm mục
                </button>
              </div>
              {editingPost.sections.map((sec, idx) => (
                <div key={idx} className="p-3 rounded-xl bg-[#FFFDF9] border border-[#EADFCC] space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Tiêu đề mục"
                      value={sec.heading}
                      onChange={(e) => {
                        const copy = [...editingPost.sections];
                        copy[idx] = { ...sec, heading: e.target.value };
                        setEditingPost({ ...editingPost, sections: copy });
                      }}
                      className="flex-1 min-h-[34px] px-2.5 rounded-lg border border-[#EADFCC] text-xs bg-white"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setEditingPost({
                          ...editingPost,
                          sections: editingPost.sections.filter((_, i) => i !== idx),
                        })
                      }
                      className="text-xs font-bold text-[#C8282E] cursor-pointer"
                    >
                      Xóa
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    placeholder="Nội dung chi tiết"
                    value={sec.content}
                    onChange={(e) => {
                      const copy = [...editingPost.sections];
                      copy[idx] = { ...sec, content: e.target.value };
                      setEditingPost({ ...editingPost, sections: copy });
                    }}
                    className="w-full p-2 rounded-lg border border-[#EADFCC] text-xs bg-white"
                  />
                </div>
              ))}
            </div>
            <label className="flex items-center gap-2 text-xs font-bold text-[#2B2118]">
              <input
                type="checkbox"
                checked={editingPost.isPublished}
                onChange={(e) =>
                  setEditingPost({ ...editingPost, isPublished: e.target.checked })
                }
              />
              <span>Xuất bản bài viết</span>
            </label>
            <div className="flex justify-end gap-2 pt-2 border-t border-[#EADFCC]">
              <button
                type="button"
                onClick={() => setEditingPost(null)}
                className="min-h-[38px] px-4 rounded-full border border-[#EADFCC] text-xs font-bold cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={busy}
                className="min-h-[38px] px-5 rounded-full bg-[#C8282E] text-white text-xs font-extrabold cursor-pointer"
              >
                Lưu bài viết
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: SPOTLIGHT VOCAB ==================== */}
      {editingSpot && (
        <div className="fixed inset-0 z-50 bg-[#2B2118]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveSpot}
            className="w-full max-w-lg bg-white rounded-3xl border border-[#EADFCC] p-5 space-y-3 shadow-2xl max-h-[88dvh] overflow-y-auto"
          >
            <h3 className="font-serif-vn text-lg font-extrabold text-[#2B2118]">
              {isNewSpot ? 'Thêm từ vựng nổi bật' : `Sửa từ "${editingSpot.hanzi}"`}
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                required
                placeholder="Chữ Hán *"
                value={editingSpot.hanzi}
                onChange={(e) => setEditingSpot({ ...editingSpot, hanzi: e.target.value })}
                className="min-h-[38px] px-3 rounded-xl border border-[#EADFCC] font-hanzi text-base"
              />
              <input
                type="text"
                required
                placeholder="Pinyin *"
                value={editingSpot.pinyin}
                onChange={(e) => setEditingSpot({ ...editingSpot, pinyin: e.target.value })}
                className="min-h-[38px] px-3 rounded-xl border border-[#EADFCC] text-xs"
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <input
                type="text"
                placeholder="Âm Hán Việt"
                value={editingSpot.sinoViet}
                onChange={(e) => setEditingSpot({ ...editingSpot, sinoViet: e.target.value })}
                className="min-h-[38px] px-3 rounded-xl border border-[#EADFCC] text-xs"
              />
              <select
                value={editingSpot.hskLevel}
                onChange={(e) =>
                  setEditingSpot({ ...editingSpot, hskLevel: Number(e.target.value) || 1 })
                }
                className="min-h-[38px] px-3 rounded-xl border border-[#EADFCC] text-xs bg-white"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((lvl) => (
                  <option key={lvl} value={lvl}>
                    HSK {lvl}
                  </option>
                ))}
              </select>
              <select
                value={editingSpot.visualKind}
                onChange={(e) =>
                  setEditingSpot({
                    ...editingSpot,
                    visualKind: e.target.value as SpotlightVisualKind,
                  })
                }
                className="min-h-[38px] px-3 rounded-xl border border-[#EADFCC] text-xs bg-white"
              >
                <option value="book">Biểu tượng Sách</option>
                <option value="heart">Biểu tượng Tim</option>
                <option value="tea">Biểu tượng Trà</option>
                <option value="sun">Biểu tượng Mặt trời</option>
              </select>
            </div>
            <input
              type="text"
              required
              placeholder="Nghĩa tiếng Việt *"
              value={editingSpot.meaning}
              onChange={(e) => setEditingSpot({ ...editingSpot, meaning: e.target.value })}
              className="w-full min-h-[38px] px-3 rounded-xl border border-[#EADFCC] text-xs"
            />
            <input
              type="text"
              placeholder="Ví dụ Hanzi"
              value={editingSpot.exampleHanzi}
              onChange={(e) => setEditingSpot({ ...editingSpot, exampleHanzi: e.target.value })}
              className="w-full min-h-[38px] px-3 rounded-xl border border-[#EADFCC] text-xs"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="Pinyin ví dụ"
                value={editingSpot.examplePinyin}
                onChange={(e) =>
                  setEditingSpot({ ...editingSpot, examplePinyin: e.target.value })
                }
                className="min-h-[38px] px-3 rounded-xl border border-[#EADFCC] text-xs"
              />
              <input
                type="text"
                placeholder="Nghĩa ví dụ"
                value={editingSpot.exampleMeaning}
                onChange={(e) =>
                  setEditingSpot({ ...editingSpot, exampleMeaning: e.target.value })
                }
                className="min-h-[38px] px-3 rounded-xl border border-[#EADFCC] text-xs"
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-bold text-[#2B2118]">
              <input
                type="checkbox"
                checked={editingSpot.isPublished}
                onChange={(e) =>
                  setEditingSpot({ ...editingSpot, isPublished: e.target.checked })
                }
              />
              <span>Hiển thị trên Trang chủ</span>
            </label>
            <div className="flex justify-end gap-2 pt-2 border-t border-[#EADFCC]">
              <button
                type="button"
                onClick={() => setEditingSpot(null)}
                className="min-h-[38px] px-4 rounded-full border border-[#EADFCC] text-xs font-bold cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={busy}
                className="min-h-[38px] px-5 rounded-full bg-[#1E5B3A] text-white text-xs font-extrabold cursor-pointer"
              >
                Lưu từ
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: LETTER / SLANG ==================== */}
      {editingLetter && (
        <div className="fixed inset-0 z-50 bg-[#2B2118]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveLetter}
            className="w-full max-w-lg bg-white rounded-3xl border border-[#EADFCC] p-5 space-y-3 shadow-2xl max-h-[88dvh] overflow-y-auto"
          >
            <h3 className="font-serif-vn text-lg font-extrabold text-[#2B2118]">
              {isNewLetter ? 'Thêm 1001 Bức thư / Từ lóng' : `Chỉnh sửa "${editingLetter.tag}"`}
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <select
                value={editingLetter.kind}
                onChange={(e) =>
                  setEditingLetter({
                    ...editingLetter,
                    kind: e.target.value as 'letters' | 'slang',
                  })
                }
                className="min-h-[38px] px-3 rounded-xl border border-[#EADFCC] text-xs bg-white"
              >
                <option value="letters">1001 Bức thư</option>
                <option value="slang">Từ lóng Gen Z</option>
              </select>
              <input
                type="text"
                required
                placeholder="Nhãn hiển thị *"
                value={editingLetter.tag}
                onChange={(e) => setEditingLetter({ ...editingLetter, tag: e.target.value })}
                className="min-h-[38px] px-3 rounded-xl border border-[#EADFCC] text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#6E5F51] mb-1">
                Từng chữ &amp; Pinyin (mỗi dòng 1 ký tự dạng <code>chữ|pinyin</code>)
              </label>
              <textarea
                rows={4}
                value={letterTokensText}
                onChange={(e) => setLetterTokensText(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-[#EADFCC] font-mono-num text-xs"
              />
            </div>
            <input
              type="text"
              required
              placeholder="Bản dịch tiếng Việt *"
              value={editingLetter.translation}
              onChange={(e) =>
                setEditingLetter({ ...editingLetter, translation: e.target.value })
              }
              className="w-full min-h-[38px] px-3 rounded-xl border border-[#EADFCC] text-xs"
            />
            <div className="p-3 rounded-2xl bg-[#FFFDF9] border border-[#EADFCC] space-y-2">
              <p className="text-xs font-extrabold text-[#2B2118]">Từ lưu nhanh vào SRS</p>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Từ Hanzi"
                  value={editingLetter.saveWord.hanzi}
                  onChange={(e) =>
                    setEditingLetter({
                      ...editingLetter,
                      saveWord: { ...editingLetter.saveWord, hanzi: e.target.value },
                    })
                  }
                  className="min-h-[34px] px-2.5 rounded-lg border border-[#EADFCC] text-xs bg-white"
                />
                <input
                  type="text"
                  placeholder="Pinyin"
                  value={editingLetter.saveWord.pinyin}
                  onChange={(e) =>
                    setEditingLetter({
                      ...editingLetter,
                      saveWord: { ...editingLetter.saveWord, pinyin: e.target.value },
                    })
                  }
                  className="min-h-[34px] px-2.5 rounded-lg border border-[#EADFCC] text-xs bg-white"
                />
                <input
                  type="text"
                  placeholder="Nghĩa"
                  value={editingLetter.saveWord.meaning}
                  onChange={(e) =>
                    setEditingLetter({
                      ...editingLetter,
                      saveWord: { ...editingLetter.saveWord, meaning: e.target.value },
                    })
                  }
                  className="min-h-[34px] px-2.5 rounded-lg border border-[#EADFCC] text-xs bg-white"
                />
                <select
                  value={editingLetter.saveWord.hskLevel}
                  onChange={(e) =>
                    setEditingLetter({
                      ...editingLetter,
                      saveWord: {
                        ...editingLetter.saveWord,
                        hskLevel: Number(e.target.value) || 1,
                      },
                    })
                  }
                  className="min-h-[34px] px-2.5 rounded-lg border border-[#EADFCC] text-xs bg-white"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((lvl) => (
                    <option key={lvl} value={lvl}>
                      HSK {lvl}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs font-bold text-[#2B2118]">
              <input
                type="checkbox"
                checked={editingLetter.isPublished}
                onChange={(e) =>
                  setEditingLetter({ ...editingLetter, isPublished: e.target.checked })
                }
              />
              <span>Hiển thị trên Trang chủ</span>
            </label>
            <div className="flex justify-end gap-2 pt-2 border-t border-[#EADFCC]">
              <button
                type="button"
                onClick={() => setEditingLetter(null)}
                className="min-h-[38px] px-4 rounded-full border border-[#EADFCC] text-xs font-bold cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={busy}
                className="min-h-[38px] px-5 rounded-full bg-[#C8282E] text-white text-xs font-extrabold cursor-pointer"
              >
                Lưu mục
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: STORY ==================== */}
      {editingStory && (
        <div className="fixed inset-0 z-50 bg-[#2B2118]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveStory}
            className="w-full max-w-2xl bg-white rounded-3xl border border-[#EADFCC] p-5 space-y-3.5 shadow-2xl max-h-[88dvh] overflow-y-auto"
          >
            <h3 className="font-serif-vn text-lg font-extrabold text-[#2B2118]">
              {isNewStory ? 'Thêm truyện phân cấp HSK' : `Chỉnh sửa truyện "${editingStory.viTitle}"`}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                value={editingStory.hskLevel}
                onChange={(e) =>
                  setEditingStory({ ...editingStory, hskLevel: Number(e.target.value) || 1 })
                }
                className="min-h-[38px] px-3 rounded-xl border border-[#EADFCC] text-xs bg-white"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((lvl) => (
                  <option key={lvl} value={lvl}>
                    HSK {lvl}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="Chủ đề (ví dụ: Đời sống)"
                value={editingStory.topic}
                onChange={(e) => setEditingStory({ ...editingStory, topic: e.target.value })}
                className="min-h-[38px] px-3 rounded-xl border border-[#EADFCC] text-xs"
              />
              <input
                type="number"
                min={1}
                placeholder="Phút đọc"
                value={editingStory.readMinutes}
                onChange={(e) =>
                  setEditingStory({
                    ...editingStory,
                    readMinutes: Number(e.target.value) || 5,
                  })
                }
                className="min-h-[38px] px-3 rounded-xl border border-[#EADFCC] text-xs"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                placeholder="Tên tiếng Trung *"
                value={editingStory.hanziTitle}
                onChange={(e) => setEditingStory({ ...editingStory, hanziTitle: e.target.value })}
                className="min-h-[38px] px-3 rounded-xl border border-[#EADFCC] font-hanzi text-sm"
              />
              <input
                type="text"
                placeholder="Pinyin tiêu đề"
                value={editingStory.pinyinTitle}
                onChange={(e) =>
                  setEditingStory({ ...editingStory, pinyinTitle: e.target.value })
                }
                className="min-h-[38px] px-3 rounded-xl border border-[#EADFCC] text-xs"
              />
              <input
                type="text"
                required
                placeholder="Tên tiếng Việt *"
                value={editingStory.viTitle}
                onChange={(e) => setEditingStory({ ...editingStory, viTitle: e.target.value })}
                className="min-h-[38px] px-3 rounded-xl border border-[#EADFCC] text-xs font-bold"
              />
            </div>
            <textarea
              rows={2}
              placeholder="Tóm tắt truyện"
              value={editingStory.summary}
              onChange={(e) => setEditingStory({ ...editingStory, summary: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-[#EADFCC] text-xs"
            />

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#2B2118]">
                  Các chương ({editingStory.chapters.length})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const nextIdx = editingStory.chapters.length + 1;
                    setEditingStory({
                      ...editingStory,
                      chapters: [
                        ...editingStory.chapters,
                        { id: `ch_${nextIdx}`, title: `Chương ${nextIdx}`, sentences: [] },
                      ],
                    });
                    setStoryChapterTexts([...storyChapterTexts, '']);
                  }}
                  className="text-xs font-bold text-[#1E5B3A] cursor-pointer"
                >
                  + Thêm chương
                </button>
              </div>
              {editingStory.chapters.map((ch, idx) => (
                <div key={ch.id} className="p-3 rounded-2xl bg-[#FFFDF9] border border-[#EADFCC] space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={ch.title}
                      onChange={(e) => {
                        const copy = [...editingStory.chapters];
                        copy[idx] = { ...ch, title: e.target.value };
                        setEditingStory({ ...editingStory, chapters: copy });
                      }}
                      className="flex-1 min-h-[34px] px-2.5 rounded-lg border border-[#EADFCC] text-xs font-bold bg-white"
                    />
                    {editingStory.chapters.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingStory({
                            ...editingStory,
                            chapters: editingStory.chapters.filter((_, i) => i !== idx),
                          });
                          setStoryChapterTexts(storyChapterTexts.filter((_, i) => i !== idx));
                        }}
                        className="text-xs font-bold text-[#C8282E] cursor-pointer"
                      >
                        Xóa chương
                      </button>
                    )}
                  </div>
                  <textarea
                    rows={4}
                    placeholder="Mỗi dòng 1 câu theo mẫu: Chữ Hán | Pinyin | Nghĩa tiếng Việt"
                    value={storyChapterTexts[idx] || ''}
                    onChange={(e) => {
                      const copy = [...storyChapterTexts];
                      copy[idx] = e.target.value;
                      setStoryChapterTexts(copy);
                    }}
                    className="w-full p-2.5 rounded-xl border border-[#EADFCC] font-mono-num text-xs bg-white"
                  />
                </div>
              ))}
            </div>

            <div>
              <label className="block text-xs font-bold text-[#6E5F51] mb-1">
                Từ vựng ghi chú trong truyện (mỗi dòng 1 từ: <code>Hanzi | Pinyin | Nghĩa</code>)
              </label>
              <textarea
                rows={3}
                value={storyVocabText}
                onChange={(e) => setStoryVocabText(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-[#EADFCC] font-mono-num text-xs"
              />
            </div>

            <label className="flex items-center gap-2 text-xs font-bold text-[#2B2118]">
              <input
                type="checkbox"
                checked={editingStory.isPublished}
                onChange={(e) =>
                  setEditingStory({ ...editingStory, isPublished: e.target.checked })
                }
              />
              <span>Xuất bản truyện</span>
            </label>
            <div className="flex justify-end gap-2 pt-2 border-t border-[#EADFCC]">
              <button
                type="button"
                onClick={() => setEditingStory(null)}
                className="min-h-[38px] px-4 rounded-full border border-[#EADFCC] text-xs font-bold cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={busy}
                className="min-h-[38px] px-5 rounded-full bg-[#C8282E] text-white text-xs font-extrabold cursor-pointer"
              >
                Lưu truyện
              </button>
            </div>
          </form>
        </div>
      )}

      <AdminHotExamImportModal
        open={examImportOpen}
        existingExams={cms.hotExams}
        onClose={() => setExamImportOpen(false)}
        onSuccess={async (msg) => {
          await syncAfterMutation(msg);
        }}
        onError={(msg) => onNotify(msg, true)}
      />

      <AdminHotExamAudioModal
        open={Boolean(audioUploadExam)}
        exam={audioUploadExam}
        isAdmin={isVerifiedAdmin}
        onClose={() => setAudioUploadExam(null)}
        onUpdated={async (msg) => {
          await syncAfterMutation(msg);
        }}
        onError={(msg) => onNotify(msg, true)}
      />
    </div>
  );
};
