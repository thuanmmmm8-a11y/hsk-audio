import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Download,
  Edit3,
  FileSpreadsheet,
  Plus,
  Settings,
  Trash2,
  Upload,
} from 'lucide-react';
import { CULTIVATION_STAGES, getRealmPeakStageIndex } from '../config/cultivation';
import { createDefaultHskLevelConfig } from '../config/hskSettings';
import {
  adminBulkImportLessons,
  adminBulkImportWords,
  adminDeleteLesson,
  adminDeleteWord,
  adminSaveLesson,
  adminSaveWord,
  adminSwapLessonOrder,
} from '../services/firestoreService';
import type { GrammarPoint, HskLevelConfig, Lesson, VocabWord } from '../types/hsk';
import { getNeutralStageLabel } from '../utils/dashboard';
import {
  buildSampleLessonsExcelBuffer,
  buildSampleWordsExcelBuffer,
  parseBulkLessonsCSV,
  parseBulkLessonsExcelBuffer,
  parseBulkWordsCSV,
  parseBulkWordsExcelBuffer,
  type LessonImportParseResult,
} from '../utils/csvImport';
import { AdminCmsPanel, type AdminCmsTab } from './AdminCmsPanel';
import { AdminNotificationsPanel } from './AdminNotificationsPanel';

interface AdminStudioProps {
  adminUid: string;
  lessons: Lesson[];
  words: VocabWord[];
  hskConfigs: Record<number, HskLevelConfig>;
  onSaveHskConfig: (config: HskLevelConfig) => Promise<void>;
  onRefresh: () => Promise<void>;
  onCmsContentChanged?: () => Promise<void> | void;
  onNotificationsChanged?: () => Promise<void> | void;
}

type ConflictChoice = 'unset' | 'overwrite' | 'skip';

type LessonImportPayload =
  | { kind: 'excel'; buffer: ArrayBuffer }
  | { kind: 'csv'; text: string };

type WordImportPayload =
  | { kind: 'excel'; buffer: ArrayBuffer }
  | { kind: 'csv'; text: string };

function downloadExcelFile(filename: string, bytes: Uint8Array): void {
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

export const AdminStudio: React.FC<AdminStudioProps> = ({
  adminUid,
  lessons,
  words,
  hskConfigs,
  onSaveHskConfig,
  onRefresh,
  onCmsContentChanged,
  onNotificationsChanged,
}) => {
  const [adminTab, setAdminTab] = useState<'curriculum' | 'notifications' | AdminCmsTab>(
    'curriculum',
  );
  const [selectedLevel, setSelectedLevel] = useState(1);
  const [selectedLessonId, setSelectedLessonId] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [draftConfig, setDraftConfig] = useState<HskLevelConfig>(
    () => hskConfigs[1] || createDefaultHskLevelConfig(1),
  );

  useEffect(() => {
    const base = hskConfigs[selectedLevel] || createDefaultHskLevelConfig(selectedLevel);
    const minStageIdx = getRealmPeakStageIndex(selectedLevel);
    setDraftConfig({
      ...base,
      requiredStageIndex: Math.max(minStageIdx, base.requiredStageIndex || 0),
    });
  }, [selectedLevel, hskConfigs]);

  // Lesson editor modal/form
  const [editingLesson, setEditingLesson] = useState<Lesson | null>(null);
  const [isNewLesson, setIsNewLesson] = useState(false);

  // Word editor form
  const [editingWord, setEditingWord] = useState<VocabWord | null>(null);
  const [isNewWord, setIsNewWord] = useState(false);
  const [tokenInput, setTokenInput] = useState('');

  // Bulk Lesson import state (.xlsx / .xls / .csv)
  const [showLessonImportModal, setShowLessonImportModal] = useState(false);
  const [lessonFileName, setLessonFileName] = useState('');
  const [lessonFilePayload, setLessonFilePayload] = useState<LessonImportPayload | null>(null);
  const [lessonConflicts, setLessonConflicts] = useState<Record<number, ConflictChoice>>({});

  // Bulk Word import state (.xlsx / .xls / .csv / paste)
  const [showWordImportPanel, setShowWordImportPanel] = useState(false);
  const [wordFileName, setWordFileName] = useState('');
  const [wordTextInput, setWordTextInput] = useState('');
  const [wordImportPayload, setWordImportPayload] = useState<WordImportPayload | null>(null);

  const levelLessons = useMemo(
    () =>
      lessons
        .filter((l) => l.hskLevel === selectedLevel)
        .sort((a, b) => a.order - b.order),
    [lessons, selectedLevel],
  );
  const publishedLevelLessonCount = useMemo(
    () => levelLessons.filter((l) => l.isPublished).length,
    [levelLessons],
  );

  const existingLessonByOrder = useMemo(() => {
    const map = new Map<number, Lesson>();
    for (const l of levelLessons) {
      if (!map.has(l.order)) map.set(l.order, l);
    }
    return map;
  }, [levelLessons]);

  const activeLesson = useMemo(() => {
    const found = levelLessons.find((l) => l.id === selectedLessonId);
    return found || levelLessons[0] || null;
  }, [levelLessons, selectedLessonId]);

  const lessonWords = useMemo(() => {
    if (!activeLesson) return [];
    return words
      .filter((w) => w.lessonId === activeLesson.id)
      .sort((a, b) => a.order - b.order);
  }, [words, activeLesson]);

  const lessonImportPreview = useMemo<LessonImportParseResult>(() => {
    if (!lessonFilePayload) {
      return { lessons: [], errors: [], warnings: [] };
    }
    const prefix = String(Date.now()).slice(-5);
    if (lessonFilePayload.kind === 'excel') {
      return parseBulkLessonsExcelBuffer(lessonFilePayload.buffer, selectedLevel, adminUid, prefix);
    }
    return parseBulkLessonsCSV(lessonFilePayload.text, selectedLevel, adminUid, prefix);
  }, [lessonFilePayload, selectedLevel, adminUid]);

  const conflictingOrders = useMemo(
    () =>
      lessonImportPreview.lessons
        .map((item) => item.lesson.order)
        .filter((order) => existingLessonByOrder.has(order)),
    [lessonImportPreview.lessons, existingLessonByOrder],
  );

  const unresolvedConflictCount = useMemo(
    () =>
      conflictingOrders.filter(
        (order) => !lessonConflicts[order] || lessonConflicts[order] === 'unset',
      ).length,
    [conflictingOrders, lessonConflicts],
  );

  const readyLessonSaveItems = useMemo(() => {
    return lessonImportPreview.lessons
      .map((item) => {
        const existing = existingLessonByOrder.get(item.lesson.order);
        if (!existing) {
          return { lesson: item.lesson, isNew: true };
        }
        const choice = lessonConflicts[item.lesson.order] ?? 'unset';
        if (choice === 'overwrite') {
          return {
            lesson: {
              ...item.lesson,
              id: existing.id,
              createdBy: existing.createdBy || adminUid,
            },
            isNew: false,
          };
        }
        return null;
      })
      .filter((x): x is { lesson: Lesson; isNew: boolean } => x !== null);
  }, [lessonImportPreview.lessons, existingLessonByOrder, lessonConflicts, adminUid]);

  const wordImportPreview = useMemo(() => {
    if (!activeLesson || !wordImportPayload) return { words: [], errors: [] };
    const startOrder = lessonWords.length + 1;
    const prefix = String(Date.now()).slice(-5);
    if (wordImportPayload.kind === 'excel') {
      return parseBulkWordsExcelBuffer(
        wordImportPayload.buffer,
        activeLesson.id,
        activeLesson.hskLevel,
        startOrder,
        prefix,
      );
    }
    if (!wordImportPayload.text.trim()) return { words: [], errors: [] };
    return parseBulkWordsCSV(
      wordImportPayload.text,
      activeLesson.id,
      activeLesson.hskLevel,
      startOrder,
      prefix,
    );
  }, [wordImportPayload, activeLesson, lessonWords.length]);

  const handleOpenLessonImport = () => {
    setShowLessonImportModal(true);
    setLessonFileName('');
    setLessonFilePayload(null);
    setLessonConflicts({});
  };

  const handleLessonFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLessonFileName(file.name);
    const lower = file.name.toLowerCase();

    if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
      const reader = new FileReader();
      reader.onload = () => {
        if (reader.result instanceof ArrayBuffer) {
          setLessonFilePayload({ kind: 'excel', buffer: reader.result });
          setLessonConflicts({});
        }
      };
      reader.readAsArrayBuffer(file);
    } else {
      const reader = new FileReader();
      reader.onload = () => {
        setLessonFilePayload({ kind: 'csv', text: String(reader.result || '') });
        setLessonConflicts({});
      };
      reader.readAsText(file, 'utf-8');
    }
    e.target.value = '';
  };

  const handleConfirmLessonImport = async () => {
    if (
      lessonImportPreview.errors.length > 0 ||
      unresolvedConflictCount > 0 ||
      readyLessonSaveItems.length === 0
    ) {
      return;
    }
    setBusy(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      await adminBulkImportLessons(readyLessonSaveItems, adminUid);
      await onRefresh();
      setShowLessonImportModal(false);
      setLessonFilePayload(null);
      setLessonFileName('');
      setLessonConflicts({});
      setStatusMsg(
        `Đã nhập thành công ${readyLessonSaveItems.length} bài học vào HSK ${selectedLevel}.`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Lỗi khi nhập bài học từ file.');
    } finally {
      setBusy(false);
    }
  };

  const openNewLessonForm = () => {
    const nextOrder =
      levelLessons.length > 0 ? Math.max(...levelLessons.map((l) => l.order)) + 1 : 1;
    const slugId = `hsk${selectedLevel}_bai_${Date.now().toString(36)}`;
    setIsNewLesson(true);
    setEditingLesson({
      id: slugId,
      hskLevel: selectedLevel,
      order: nextOrder,
      title: `Bài ${nextOrder}: `,
      description: '',
      readingTitle: '',
      readingHanzi: '',
      readingPinyin: '',
      readingMeaning: '',
      grammars: [],
      isPublished: true,
      createdBy: adminUid,
    });
  };

  const handleSaveLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLesson || !editingLesson.title.trim()) {
      setErrorMsg('Tên bài học không được để trống.');
      return;
    }
    setBusy(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      await adminSaveLesson(editingLesson, adminUid, isNewLesson);
      await onRefresh();
      setSelectedLessonId(editingLesson.id);
      setEditingLesson(null);
      setStatusMsg('Đã lưu bài học lên Firestore.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Lỗi khi lưu bài học.');
    } finally {
      setBusy(false);
    }
  };

  const handleMoveLesson = async (idx: number, dir: -1 | 1) => {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= levelLessons.length) return;
    setBusy(true);
    try {
      await adminSwapLessonOrder(levelLessons[idx], levelLessons[targetIdx]);
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể đổi thứ tự bài.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteLesson = async (lesson: Lesson) => {
    setBusy(true);
    setErrorMsg('');
    try {
      const childWordIds = words.filter((w) => w.lessonId === lesson.id).map((w) => w.id);
      await adminDeleteLesson(lesson.id, childWordIds);
      if (selectedLessonId === lesson.id) {
        setSelectedLessonId('');
      }
      await onRefresh();
      setStatusMsg(`Đã xóa "${lesson.title}" và ${childWordIds.length} từ liên quan.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể xóa bài học.');
    } finally {
      setBusy(false);
    }
  };

  const openNewWordForm = () => {
    if (!activeLesson) return;
    const nextOrder =
      lessonWords.length > 0 ? Math.max(...lessonWords.map((w) => w.order)) + 1 : 1;
    setIsNewWord(true);
    setTokenInput('');
    setEditingWord({
      id: `${activeLesson.id}_w_${Date.now().toString(36)}`,
      lessonId: activeLesson.id,
      hskLevel: activeLesson.hskLevel,
      order: nextOrder,
      hanzi: '',
      pinyin: '',
      meaning: '',
      exampleHanzi: '',
      examplePinyin: '',
      exampleMeaning: '',
      sentenceTokens: [],
      isPublished: true,
    });
  };

  const openEditWordForm = (word: VocabWord) => {
    setIsNewWord(false);
    setTokenInput(word.sentenceTokens.join('|'));
    setEditingWord({ ...word });
  };

  const handleSaveWord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingWord || !editingWord.hanzi.trim() || !editingWord.pinyin.trim() || !editingWord.meaning.trim()) {
      setErrorMsg('Vui lòng nhập đầy đủ Chữ Hán, Pinyin và Nghĩa tiếng Việt.');
      return;
    }
    const tokens = tokenInput
      .split(/[|/]/)
      .map((t) => t.trim())
      .filter(Boolean);

    setBusy(true);
    setErrorMsg('');
    try {
      await adminSaveWord(
        {
          ...editingWord,
          sentenceTokens: tokens.length > 0 ? tokens : [editingWord.hanzi.trim()],
        },
        isNewWord,
      );
      await onRefresh();
      setEditingWord(null);
      setStatusMsg('Đã lưu từ mới lên Firestore.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Lỗi khi lưu từ mới.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteWord = async (wordId: string) => {
    setBusy(true);
    try {
      await adminDeleteWord(wordId);
      await onRefresh();
      setStatusMsg('Đã xóa từ vựng.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể xóa từ.');
    } finally {
      setBusy(false);
    }
  };

  const handleWordFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setWordFileName(file.name);
    const lower = file.name.toLowerCase();

    if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
      const reader = new FileReader();
      reader.onload = () => {
        if (reader.result instanceof ArrayBuffer) {
          setWordTextInput('');
          setWordImportPayload({ kind: 'excel', buffer: reader.result });
        }
      };
      reader.readAsArrayBuffer(file);
    } else {
      const reader = new FileReader();
      reader.onload = () => {
        const text = String(reader.result || '');
        setWordTextInput(text);
        setWordImportPayload(text.trim() ? { kind: 'csv', text } : null);
      };
      reader.readAsText(file, 'utf-8');
    }
    e.target.value = '';
  };

  const handleConfirmWordImport = async () => {
    if (wordImportPreview.words.length === 0 || wordImportPreview.errors.length > 0) return;
    setBusy(true);
    setErrorMsg('');
    try {
      await adminBulkImportWords(wordImportPreview.words);
      await onRefresh();
      setWordTextInput('');
      setWordFileName('');
      setWordImportPayload(null);
      setShowWordImportPanel(false);
      setStatusMsg(
        `Đã nhập thành công ${wordImportPreview.words.length} từ vào "${activeLesson?.title}".`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Lỗi khi nhập từ mới.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveLevelSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      await onSaveHskConfig({
        ...draftConfig,
        hskLevel: selectedLevel,
      });
      setStatusMsg(`Đã lưu cài đặt cho HSK ${selectedLevel} lên Firestore.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể lưu cài đặt HSK.');
    } finally {
      setSavingConfig(false);
    }
  };

  return (
    <div className="space-y-5" data-testid="admin-studio">
      <div className="bg-white text-[#2B2118] border border-[#EADFCC] rounded-3xl p-5 space-y-4 shadow-[0_10px_28px_-16px_rgba(43,33,24,0.12)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif-vn text-xl font-extrabold text-[#2B2118]">
              Quản trị toàn bộ website (Admin)
            </h2>
            <p className="text-sm text-[#6E5F51] mt-0.5">
              Thêm, sửa, xóa và kiểm soát hiển thị bài học HSK 1–9, đề thi hot, blog, từ vựng nổi bật, kho truyện và cấu hình trang chủ.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {(
            [
              { id: 'curriculum', label: 'Bài học & Từ vựng HSK' },
              { id: 'hotExams', label: 'Đề thi Hot' },
              { id: 'blogPosts', label: 'Blog & Tin tức' },
              { id: 'vocabLetters', label: 'Từ nổi bật & Thư/Lóng' },
              { id: 'stories', label: 'Kho Truyện HSK' },
              { id: 'notifications', label: 'Soạn thông báo' },
              { id: 'homeConfig', label: 'Trang chủ & Footer' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              data-testid={`admin-tab-${tab.id}`}
              onClick={() => {
                setAdminTab(tab.id);
                setErrorMsg('');
                setStatusMsg('');
              }}
              className={`min-h-[40px] px-4 rounded-full text-xs font-extrabold border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                adminTab === tab.id
                  ? 'bg-[#1E5B3A] text-white border-[#1E5B3A]'
                  : 'bg-[#FFF9F0] text-[#2B2118] border-[#EADFCC] hover:border-[#F6C453]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {statusMsg && (
        <div className="p-3.5 rounded-2xl bg-[#E3F2DC] border border-[#1E5B3A]/35 text-xs font-bold text-[#1E5B3A]">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-[#FCE8EC] border border-[#C8282E]/35 text-xs font-bold text-[#C8282E]">
          {errorMsg}
        </div>
      )}

      {adminTab === 'notifications' ? (
        <AdminNotificationsPanel
          adminUid={adminUid}
          onNotificationsChanged={onNotificationsChanged}
          onNotify={(msg, isErr) => {
            if (isErr) {
              setStatusMsg('');
              setErrorMsg(msg);
            } else {
              setErrorMsg('');
              setStatusMsg(msg);
            }
          }}
        />
      ) : adminTab !== 'curriculum' ? (
        <AdminCmsPanel
          activeTab={adminTab}
          adminUid={adminUid}
          words={words}
          onCmsContentChanged={onCmsContentChanged}
          onNotify={(msg, isErr) => {
            if (isErr) {
              setStatusMsg('');
              setErrorMsg(msg);
            } else {
              setErrorMsg('');
              setStatusMsg(msg);
            }
          }}
        />
      ) : (
        <>
          {/* Level Selector HSK 1-9 */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => {
                  setSelectedLevel(lvl);
                  setSelectedLessonId('');
                  setLessonConflicts({});
                }}
                className={`min-h-[44px] px-4 rounded-full text-xs font-extrabold border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  selectedLevel === lvl
                    ? 'bg-[#C8282E] text-white border-[#C8282E]'
                    : 'bg-white text-[#2B2118] border-[#EADFCC] hover:border-[#F6C453] hover:bg-[#FFF9F0]'
                }`}
              >
                HSK {lvl}
              </button>
            ))}
          </div>

          {/* Per-HSK Settings Card: Pinyin toggle & Comprehensive Exam prerequisites */}
          <form
            onSubmit={handleSaveLevelSettings}
            className="bg-white text-[#2B2118] border border-[#EADFCC] rounded-3xl p-4 sm:p-5 space-y-4 shadow-xs"
            data-testid="admin-hsk-settings"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EADFCC]">
              <div className="flex items-center gap-2">
                <Settings className="w-4 h-4 text-[#C8282E]" />
                <h3 className="font-serif-vn text-base font-extrabold text-[#2B2118]">
                  Cài đặt cấp HSK {selectedLevel}
                </h3>
              </div>
              <button
                type="submit"
                disabled={savingConfig}
                className="min-h-[40px] px-4 rounded-full bg-[#C8282E] text-white text-xs font-extrabold hover:bg-[#A91E23] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {savingConfig ? 'Đang lưu...' : `Lưu cài đặt HSK ${selectedLevel}`}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-3.5 rounded-2xl bg-[#FFFDF9] border border-[#EADFCC] flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-[#2B2118]">Hiển thị Pinyin</p>
                  <p className="text-[11px] text-[#6E5F51] mt-0.5">
                    {draftConfig.showPinyin
                      ? `Đang bật Pinyin cho HSK ${selectedLevel}`
                      : `Đang ẩn Pinyin cho HSK ${selectedLevel}`}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={draftConfig.showPinyin}
                  onClick={() =>
                    setDraftConfig((prev) => ({ ...prev, showPinyin: !prev.showPinyin }))
                  }
                  className={`min-h-[38px] px-3.5 rounded-full border text-xs font-extrabold transition-colors shrink-0 cursor-pointer ${
                    draftConfig.showPinyin
                      ? 'bg-[#1E5B3A] border-[#1E5B3A] text-white'
                      : 'bg-[#FFF3E0] border-[#EADFCC] text-[#6E5F51]'
                  }`}
                >
                  {draftConfig.showPinyin ? 'Đang bật' : 'Đang tắt'}
                </button>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#FFFDF9] border border-[#EADFCC] space-y-1.5">
                <label
                  htmlFor="admin-required-stage"
                  className="block text-xs font-bold text-[#2B2118]"
                >
                  Mốc điểm tối thiểu thi tổng hợp
                </label>
                <select
                  id="admin-required-stage"
                  value={Math.max(getRealmPeakStageIndex(selectedLevel), draftConfig.requiredStageIndex)}
                  onChange={(e) =>
                    setDraftConfig((prev) => ({
                      ...prev,
                      requiredStageIndex: Math.max(
                        getRealmPeakStageIndex(selectedLevel),
                        Math.min(80, Number(e.target.value) || 0),
                      ),
                    }))
                  }
                  className="w-full min-h-[38px] px-2.5 rounded-xl border border-[#EADFCC] bg-white text-xs text-[#2B2118]"
                >
                  {CULTIVATION_STAGES.filter(
                    (st) => st.stageIndex >= getRealmPeakStageIndex(selectedLevel),
                  ).map((st) => {
                    const neutralLabel = getNeutralStageLabel(
                      st.majorIndex,
                      st.tierIndex,
                      st.stageIndex === getRealmPeakStageIndex(selectedLevel),
                    );
                    return (
                      <option key={st.stageIndex} value={st.stageIndex}>
                        {st.stageIndex === getRealmPeakStageIndex(selectedLevel)
                          ? `${neutralLabel} (Mặc định HSK ${selectedLevel})`
                          : `${neutralLabel} (Từ ${st.minTuVi} điểm)`}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#FFFDF9] border border-[#EADFCC] space-y-1.5">
                <label
                  htmlFor="admin-min-lessons"
                  className="block text-xs font-bold text-[#2B2118]"
                >
                  Số bài HSK {selectedLevel} tối thiểu phải qua
                </label>
                <input
                  id="admin-min-lessons"
                  type="number"
                  min={0}
                  max={100}
                  value={draftConfig.minCompletedLessons}
                  onChange={(e) =>
                    setDraftConfig((prev) => ({
                      ...prev,
                      minCompletedLessons: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                    }))
                  }
                  className="w-full min-h-[38px] px-3 rounded-xl border border-[#EADFCC] bg-white font-mono-num text-xs text-[#2B2118]"
                />
                <p className="text-[11px] text-[#6E5F51]">
                  Hiện có <strong className="text-[#2B2118]">{publishedLevelLessonCount}</strong> bài đang mở · Nhập 0 để tự động yêu cầu qua hết tất cả bài hiện có.
                </p>
              </div>
            </div>
          </form>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left: Lessons list */}
            <div className="lg:col-span-5 bg-white text-[#2B2118] border border-[#EADFCC] rounded-3xl p-4 space-y-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-serif-vn text-base font-extrabold text-[#2B2118]">
                  Bài học HSK {selectedLevel} ({levelLessons.length})
                </h3>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleOpenLessonImport}
                    className="min-h-[38px] px-3 rounded-full border border-[#EADFCC] bg-[#FFF9F0] text-[#2B2118] text-xs font-bold flex items-center gap-1.5 hover:bg-[#FFF3E0] cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-[#1E5B3A]" />
                    <span>Nhập từ file</span>
                  </button>
                  <button
                    type="button"
                    onClick={openNewLessonForm}
                    className="min-h-[38px] px-3.5 rounded-full bg-[#C8282E] text-white text-xs font-extrabold flex items-center gap-1.5 hover:bg-[#A91E23] cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Thêm bài</span>
                  </button>
                </div>
              </div>

              {levelLessons.length === 0 ? (
                <p className="text-sm text-[#6E5F51] py-6 text-center">
                  Cấp HSK {selectedLevel} chưa có bài học trên Firestore.
                </p>
              ) : (
                <div className="space-y-2">
                  {levelLessons.map((lesson, idx) => {
                    const isSelected = activeLesson?.id === lesson.id;
                    return (
                      <div
                        key={lesson.id}
                        className={`p-3 rounded-2xl border transition-colors ${
                          isSelected
                            ? 'border-[#C8282E] bg-[#FCE8EC]/45'
                            : 'border-[#EADFCC] bg-[#FFFDF9]'
                        }`}
                      >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedLessonId(lesson.id)}
                        className="text-left flex-1 min-w-0"
                      >
                        <p className="text-sm font-semibold text-stone-900 truncate">
                          {lesson.title}
                        </p>
                        <p className="text-xs text-stone-500">
                          Thứ tự {lesson.order} · {lesson.isPublished ? 'Đã xuất bản' : 'Bản nháp'}
                        </p>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0 || busy}
                          aria-label={`Đưa ${lesson.title} lên`}
                          onClick={() => handleMoveLesson(idx, -1)}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-stone-600 hover:bg-stone-100 disabled:opacity-30"
                        >
                          <ArrowUp className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === levelLessons.length - 1 || busy}
                          aria-label={`Đưa ${lesson.title} xuống`}
                          onClick={() => handleMoveLesson(idx, 1)}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-stone-600 hover:bg-stone-100 disabled:opacity-30"
                        >
                          <ArrowDown className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Sửa ${lesson.title}`}
                          onClick={() => {
                            setIsNewLesson(false);
                            setEditingLesson({ ...lesson });
                          }}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-stone-600 hover:bg-stone-100"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          aria-label={`Xóa ${lesson.title}`}
                          onClick={() => handleDeleteLesson(lesson)}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Words & Bulk Import for active lesson */}
        <div className="lg:col-span-7 bg-white text-[#2B2118] border border-[#EADFCC] rounded-3xl p-4 sm:p-5 space-y-4 shadow-xs">
          {!activeLesson ? (
            <p className="text-sm text-[#6E5F51] py-8 text-center">
              Hãy chọn hoặc tạo một bài học ở cột bên trái để quản lý từ mới.
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EADFCC]">
                <div>
                  <h3 className="font-serif-vn text-base font-extrabold text-[#2B2118]">
                    Từ mới · {activeLesson.title} ({lessonWords.length})
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowWordImportPanel((v) => !v)}
                    className="min-h-[38px] px-3 rounded-full border border-[#EADFCC] bg-[#FFF9F0] text-xs font-bold text-[#2B2118] flex items-center gap-1.5 hover:bg-[#FFF3E0] cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-[#1E5B3A]" />
                    <span>Nhập từ mới từ file</span>
                  </button>
                  <button
                    type="button"
                    onClick={openNewWordForm}
                    className="min-h-[38px] px-3.5 rounded-full bg-[#C8282E] hover:bg-[#A91E23] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Thêm từ</span>
                  </button>
                </div>
              </div>

              {showWordImportPanel && (
                <div className="p-4 rounded-2xl bg-[#FFFDF9] border border-[#EADFCC] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-stone-900">
                      Nhập danh sách từ mới từ file (.xlsx, .xls, .csv)
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => downloadExcelFile('mau_tu_vung_hsk.xlsx', buildSampleWordsExcelBuffer())}
                        className="min-h-[36px] px-3 rounded-lg border border-stone-300 bg-white text-xs font-medium text-stone-700 flex items-center gap-1.5 hover:bg-stone-50"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Tải file mẫu</span>
                      </button>
                      <label className="min-h-[36px] px-3 rounded-lg bg-stone-900 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>Chọn file</span>
                        <input
                          type="file"
                          accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
                          onChange={handleWordFileUpload}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl border border-dashed border-stone-300 bg-white text-xs text-stone-600 space-y-1">
                    <p className="font-medium text-stone-800">
                      {wordFileName
                        ? `Đã chọn file: ${wordFileName}`
                        : 'Nhận .xlsx, .xls (sheet "TuMoiHSK") và .csv (UTF-8). Dòng 1 là tên cột:'}
                    </p>
                    <p className="font-mono-num text-[11px] text-stone-500">
                      hanzi, pinyin, meaning, exampleHanzi, examplePinyin, exampleMeaning, sentenceTokens
                    </p>
                  </div>

                  <textarea
                    rows={4}
                    value={wordTextInput}
                    onChange={(e) => {
                      const nextText = e.target.value;
                      setWordTextInput(nextText);
                      setWordFileName('');
                      setWordImportPayload(nextText.trim() ? { kind: 'csv', text: nextText } : null);
                    }}
                    placeholder="Hoặc dán nội dung CSV / từ Excel (tự nhận dấu phẩy, chấm phẩy hoặc tab) vào đây..."
                    className="w-full p-3 rounded-xl border border-stone-300 bg-white font-mono-num text-xs focus:outline-none focus:ring-2 focus:ring-[#C8282E]/30"
                  />

                  {wordImportPreview.words.length > 0 && (
                    <div className="p-3 rounded-xl border border-stone-200 bg-white space-y-1 text-xs">
                      <p className="font-semibold text-stone-800">
                        Xem trước ({wordImportPreview.words.length} từ):
                      </p>
                      {wordImportPreview.words.slice(0, 5).map((w, i) => (
                        <p key={i} className="text-stone-700">
                          {i + 1}. <span className="font-hanzi font-semibold">{w.hanzi}</span> ({w.pinyin}) — {w.meaning}
                        </p>
                      ))}
                      {wordImportPreview.words.length > 5 && (
                        <p className="text-stone-400">
                          ... và {wordImportPreview.words.length - 5} từ khác.
                        </p>
                      )}
                    </div>
                  )}

                  {wordImportPreview.errors.length > 0 && (
                    <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 space-y-0.5">
                      {wordImportPreview.errors.map((err, i) => (
                        <p key={i}>• {err}</p>
                      ))}
                    </div>
                  )}

                  {wordImportPreview.words.length > 0 && wordImportPreview.errors.length === 0 && (
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <p className="text-xs font-semibold text-emerald-800">
                        Hợp lệ: {wordImportPreview.words.length} từ sẵn sàng nhập.
                      </p>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleConfirmWordImport}
                        className="min-h-[40px] px-4 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-50"
                      >
                        Xác nhận nhập {wordImportPreview.words.length} từ
                      </button>
                    </div>
                  )}
                </div>
              )}

                <div className="divide-y divide-[#EADFCC]">
                  {lessonWords.length === 0 ? (
                    <p className="text-sm text-[#6E5F51] py-6 text-center">
                      Bài học này chưa có từ vựng nào.
                    </p>
                  ) : (
                    lessonWords.map((word) => (
                      <div
                        key={word.id}
                        className="py-3 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-baseline gap-2">
                            <span className="font-hanzi text-lg font-bold text-[#2B2118]">
                              {word.hanzi}
                            </span>
                            <span className="font-mono-num text-xs font-bold text-[#C8282E]">
                              {word.pinyin}
                            </span>
                          </div>
                          <p className="text-xs text-[#6E5F51] truncate">{word.meaning}</p>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            aria-label={`Sửa từ ${word.hanzi}`}
                            onClick={() => openEditWordForm(word)}
                            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#6E5F51] hover:bg-[#FFF3E0] cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            aria-label={`Xóa từ ${word.hanzi}`}
                            onClick={() => handleDeleteWord(word.id)}
                            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#C8282E] hover:bg-[#FCE8EC] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </>
            )}
          </div>
        </div>
        </>
      )}

      {/* Lesson Editor Modal */}
      {editingLesson && (
        <div className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <form
            onSubmit={handleSaveLesson}
            className="w-full max-w-[92vw] sm:max-w-xl bg-white rounded-2xl border border-stone-200 p-3.5 sm:p-5 space-y-3 sm:space-y-4 max-h-[82dvh] sm:max-h-[90vh] overflow-y-auto"
          >
            <h3 className="text-base sm:text-lg font-bold text-stone-900">
              {isNewLesson ? `Thêm bài học HSK ${editingLesson.hskLevel}` : 'Chỉnh sửa bài học'}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-stone-700 mb-1">Tiêu đề bài</label>
                <input
                  type="text"
                  required
                  value={editingLesson.title}
                  onChange={(e) => setEditingLesson({ ...editingLesson, title: e.target.value })}
                  className="w-full min-h-[40px] px-3 rounded-xl border border-stone-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">Thứ tự</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={editingLesson.order}
                  onChange={(e) =>
                    setEditingLesson({ ...editingLesson, order: Number(e.target.value) || 1 })
                  }
                  className="w-full min-h-[40px] px-3 rounded-xl border border-stone-300 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">Mô tả ngắn</label>
              <input
                type="text"
                value={editingLesson.description}
                onChange={(e) =>
                  setEditingLesson({ ...editingLesson, description: e.target.value })
                }
                className="w-full min-h-[40px] px-3 rounded-xl border border-stone-300 text-sm"
              />
            </div>

            <div className="space-y-2 pt-2 border-t border-stone-100">
              <p className="text-xs font-bold text-stone-800">Bài đọc</p>
              <input
                type="text"
                placeholder="Tiêu đề bài đọc"
                value={editingLesson.readingTitle}
                onChange={(e) =>
                  setEditingLesson({ ...editingLesson, readingTitle: e.target.value })
                }
                className="w-full min-h-[40px] px-3 rounded-xl border border-stone-300 text-sm"
              />
              <textarea
                rows={3}
                placeholder="Đoạn văn chữ Hán giản thể"
                value={editingLesson.readingHanzi}
                onChange={(e) =>
                  setEditingLesson({ ...editingLesson, readingHanzi: e.target.value })
                }
                className="w-full p-3 rounded-xl border border-stone-300 font-hanzi text-sm"
              />
              <textarea
                rows={2}
                placeholder="Pinyin tương ứng"
                value={editingLesson.readingPinyin}
                onChange={(e) =>
                  setEditingLesson({ ...editingLesson, readingPinyin: e.target.value })
                }
                className="w-full p-3 rounded-xl border border-stone-300 font-mono-num text-xs"
              />
              <textarea
                rows={2}
                placeholder="Bản dịch tiếng Việt"
                value={editingLesson.readingMeaning}
                onChange={(e) =>
                  setEditingLesson({ ...editingLesson, readingMeaning: e.target.value })
                }
                className="w-full p-3 rounded-xl border border-stone-300 text-sm"
              />
            </div>

            <div className="space-y-2 pt-2 border-t border-stone-100">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-stone-800">
                  Ngữ pháp ({editingLesson.grammars.length})
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const next: GrammarPoint = {
                      id: `g_${Date.now().toString(36)}`,
                      title: '',
                      structure: '',
                      explanation: '',
                      exampleHanzi: '',
                      examplePinyin: '',
                      exampleMeaning: '',
                    };
                    setEditingLesson({
                      ...editingLesson,
                      grammars: [...editingLesson.grammars, next],
                    });
                  }}
                  className="text-xs font-semibold text-[#C8282E]"
                >
                  + Thêm điểm ngữ pháp
                </button>
              </div>
              {editingLesson.grammars.map((g, gi) => (
                <div key={g.id || gi} className="p-3 rounded-xl bg-stone-50 border border-stone-200 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      required
                      placeholder="Tên ngữ pháp"
                      value={g.title}
                      onChange={(e) => {
                        const copy = [...editingLesson.grammars];
                        copy[gi] = { ...g, title: e.target.value };
                        setEditingLesson({ ...editingLesson, grammars: copy });
                      }}
                      className="flex-1 min-h-[36px] px-2.5 rounded-lg border border-stone-300 text-xs bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const copy = editingLesson.grammars.filter((_, idx) => idx !== gi);
                        setEditingLesson({ ...editingLesson, grammars: copy });
                      }}
                      className="text-xs text-red-600 font-semibold px-2"
                    >
                      Xóa
                    </button>
                  </div>
                  <input
                    type="text"
                    placeholder="Cấu trúc (ví dụ: Chủ ngữ + 叫 + Tên)"
                    value={g.structure}
                    onChange={(e) => {
                      const copy = [...editingLesson.grammars];
                      copy[gi] = { ...g, structure: e.target.value };
                      setEditingLesson({ ...editingLesson, grammars: copy });
                    }}
                    className="w-full min-h-[36px] px-2.5 rounded-lg border border-stone-300 text-xs bg-white"
                  />
                  <textarea
                    rows={2}
                    placeholder="Giải thích chi tiết"
                    value={g.explanation}
                    onChange={(e) => {
                      const copy = [...editingLesson.grammars];
                      copy[gi] = { ...g, explanation: e.target.value };
                      setEditingLesson({ ...editingLesson, grammars: copy });
                    }}
                    className="w-full p-2 rounded-lg border border-stone-300 text-xs bg-white"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      placeholder="Ví dụ Hanzi"
                      value={g.exampleHanzi}
                      onChange={(e) => {
                        const copy = [...editingLesson.grammars];
                        copy[gi] = { ...g, exampleHanzi: e.target.value };
                        setEditingLesson({ ...editingLesson, grammars: copy });
                      }}
                      className="min-h-[36px] px-2.5 rounded-lg border border-stone-300 text-xs bg-white"
                    />
                    <input
                      type="text"
                      placeholder="Ví dụ Pinyin"
                      value={g.examplePinyin}
                      onChange={(e) => {
                        const copy = [...editingLesson.grammars];
                        copy[gi] = { ...g, examplePinyin: e.target.value };
                        setEditingLesson({ ...editingLesson, grammars: copy });
                      }}
                      className="min-h-[36px] px-2.5 rounded-lg border border-stone-300 text-xs bg-white"
                    />
                    <input
                      type="text"
                      placeholder="Nghĩa ví dụ"
                      value={g.exampleMeaning}
                      onChange={(e) => {
                        const copy = [...editingLesson.grammars];
                        copy[gi] = { ...g, exampleMeaning: e.target.value };
                        setEditingLesson({ ...editingLesson, grammars: copy });
                      }}
                      className="min-h-[36px] px-2.5 rounded-lg border border-stone-300 text-xs bg-white"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-stone-100">
              <label className="flex items-center gap-2 text-xs font-medium text-stone-700">
                <input
                  type="checkbox"
                  checked={editingLesson.isPublished}
                  onChange={(e) =>
                    setEditingLesson({ ...editingLesson, isPublished: e.target.checked })
                  }
                />
                <span>Xuất bản cho học viên</span>
              </label>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingLesson(null)}
                  className="min-h-[40px] px-4 rounded-xl border border-stone-300 text-xs font-semibold text-stone-700"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-[40px] px-4 rounded-xl bg-[#C8282E] text-white text-xs font-semibold"
                >
                  Lưu bài học
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Word Editor Modal */}
      {editingWord && (
        <div className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <form
            onSubmit={handleSaveWord}
            className="w-full max-w-[92vw] sm:max-w-lg bg-white rounded-2xl border border-stone-200 p-3.5 sm:p-5 space-y-3 sm:space-y-3.5 max-h-[82dvh] sm:max-h-[90vh] overflow-y-auto"
          >
            <h3 className="text-base sm:text-lg font-bold text-stone-900">
              {isNewWord ? 'Thêm từ mới' : `Chỉnh sửa từ "${editingWord.hanzi}"`}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Chữ Hán giản thể *
                </label>
                <input
                  type="text"
                  required
                  value={editingWord.hanzi}
                  onChange={(e) => setEditingWord({ ...editingWord, hanzi: e.target.value })}
                  className="w-full min-h-[40px] px-3 rounded-xl border border-stone-300 font-hanzi text-base"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">Pinyin *</label>
                <input
                  type="text"
                  required
                  value={editingWord.pinyin}
                  onChange={(e) => setEditingWord({ ...editingWord, pinyin: e.target.value })}
                  className="w-full min-h-[40px] px-3 rounded-xl border border-stone-300 font-mono-num text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Nghĩa tiếng Việt *
              </label>
              <input
                type="text"
                required
                value={editingWord.meaning}
                onChange={(e) => setEditingWord({ ...editingWord, meaning: e.target.value })}
                className="w-full min-h-[40px] px-3 rounded-xl border border-stone-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Câu ví dụ (Chữ Hán)
              </label>
              <input
                type="text"
                value={editingWord.exampleHanzi}
                onChange={(e) => setEditingWord({ ...editingWord, exampleHanzi: e.target.value })}
                className="w-full min-h-[40px] px-3 rounded-xl border border-stone-300 font-hanzi text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Pinyin câu ví dụ
                </label>
                <input
                  type="text"
                  value={editingWord.examplePinyin}
                  onChange={(e) =>
                    setEditingWord({ ...editingWord, examplePinyin: e.target.value })
                  }
                  className="w-full min-h-[40px] px-3 rounded-xl border border-stone-300 font-mono-num text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Nghĩa câu ví dụ
                </label>
                <input
                  type="text"
                  value={editingWord.exampleMeaning}
                  onChange={(e) =>
                    setEditingWord({ ...editingWord, exampleMeaning: e.target.value })
                  }
                  className="w-full min-h-[40px] px-3 rounded-xl border border-stone-300 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Tách từ cho bài ghép câu (ngăn cách bằng dấu |)
              </label>
              <input
                type="text"
                placeholder="Ví dụ: 我|是|越南人。"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl border border-stone-300 font-hanzi text-sm"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100">
              <button
                type="button"
                onClick={() => setEditingWord(null)}
                className="min-h-[40px] px-4 rounded-xl border border-stone-300 text-xs font-semibold text-stone-700"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={busy}
                className="min-h-[40px] px-4 rounded-xl bg-[#C8282E] text-white text-xs font-semibold"
              >
                Lưu từ mới
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Lesson File Import Modal (.xlsx / .xls / .csv) */}
      {showLessonImportModal && (
        <div className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="w-full max-w-[92vw] sm:max-w-3xl bg-white rounded-2xl border border-stone-200 p-3.5 sm:p-5 space-y-3 sm:space-y-4 max-h-[82dvh] sm:max-h-[90vh] overflow-y-auto">
            <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 pb-2.5 sm:pb-3 border-b border-stone-100">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-stone-900">
                  Nhập bài học từ file — HSK {selectedLevel}
                </h3>
                <p className="text-xs text-stone-500 mt-0.5">
                  Hỗ trợ .xlsx, .xls (sheet &ldquo;BaiHoc&rdquo;) và .csv (UTF-8, tự nhận dấu phẩy hoặc chấm phẩy). Gom các dòng cùng <code className="font-mono-num">lessonOrder</code> thành 1 bài học.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => downloadExcelFile('mau_bai_hoc_hsk.xlsx', buildSampleLessonsExcelBuffer())}
                  className="min-h-[40px] px-3.5 rounded-xl border border-stone-300 bg-white text-xs font-semibold text-stone-700 flex items-center gap-1.5 hover:bg-stone-50"
                >
                  <Download className="w-4 h-4" />
                  <span>Tải file mẫu</span>
                </button>
                <label className="min-h-[40px] px-3.5 rounded-xl bg-stone-900 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer hover:bg-stone-800">
                  <Upload className="w-4 h-4" />
                  <span>Chọn file (.xlsx, .xls, .csv)</span>
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
                    onChange={handleLessonFileUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#FFFDF9] border border-stone-200 text-xs text-stone-600 space-y-1">
              <p className="font-medium text-stone-800">
                {lessonFileName ? `Đã chọn file: ${lessonFileName}` : 'Chưa chọn file (.xlsx, .xls hoặc .csv).'}
              </p>
              <p className="font-mono-num text-[11px] text-stone-500 break-all">
                Cột chuẩn: lessonOrder, lessonTitle, lessonDescription, readingTitle, readingHanzi, readingPinyin, readingMeaning, published, grammarTitle, grammarStructure, grammarExplanation, grammarExampleHanzi, grammarExamplePinyin, grammarExampleMeaning
              </p>
            </div>

            {lessonFilePayload !== null && (
              <>
                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <span className="font-semibold text-stone-900">
                    Số bài hợp lệ: {lessonImportPreview.lessons.length}
                  </span>
                  <span className="font-semibold text-red-700">
                    Lỗi: {lessonImportPreview.errors.length}
                  </span>
                  <span className="font-semibold text-amber-700">
                    Cảnh báo: {lessonImportPreview.warnings.length}
                  </span>
                </div>

                {lessonImportPreview.errors.length > 0 && (
                  <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900 space-y-1">
                    <p className="font-bold">Lỗi cần sửa trong file:</p>
                    {lessonImportPreview.errors.map((err, i) => (
                      <p key={i}>• {err}</p>
                    ))}
                  </div>
                )}

                {lessonImportPreview.warnings.length > 0 && (
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
                    <p className="font-bold flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>Cảnh báo (không chặn nhập):</span>
                    </p>
                    {lessonImportPreview.warnings.map((warn, i) => (
                      <p key={i}>• {warn}</p>
                    ))}
                  </div>
                )}

                {conflictingOrders.length > 0 && (
                  <div className="p-3.5 rounded-xl bg-stone-50 border border-stone-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-stone-800">
                      Có {conflictingOrders.length} bài trùng thứ tự đã tồn tại ở HSK {selectedLevel}. Chọn Ghi đè hoặc Bỏ qua:
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const next: Record<number, ConflictChoice> = {};
                          for (const o of conflictingOrders) next[o] = 'overwrite';
                          setLessonConflicts(next);
                        }}
                        className="min-h-[34px] px-3 rounded-lg border border-stone-300 bg-white font-semibold text-stone-800 hover:bg-stone-100"
                      >
                        Ghi đè tất cả
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const next: Record<number, ConflictChoice> = {};
                          for (const o of conflictingOrders) next[o] = 'skip';
                          setLessonConflicts(next);
                        }}
                        className="min-h-[34px] px-3 rounded-lg border border-stone-300 bg-white font-semibold text-stone-700 hover:bg-stone-100"
                      >
                        Bỏ qua tất cả
                      </button>
                    </div>
                  </div>
                )}

                {lessonImportPreview.lessons.length > 0 && (
                  <div className="overflow-x-auto border border-stone-200 rounded-xl">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-stone-50 border-b border-stone-200 text-stone-600">
                        <tr>
                          <th className="py-2.5 px-3 font-semibold">Thứ tự</th>
                          <th className="py-2.5 px-3 font-semibold">Tiêu đề bài</th>
                          <th className="py-2.5 px-3 font-semibold">Xuất bản</th>
                          <th className="py-2.5 px-3 font-semibold">Ngữ pháp</th>
                          <th className="py-2.5 px-3 font-semibold">Trạng thái / Xử lý</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100">
                        {lessonImportPreview.lessons.map((item) => {
                          const order = item.lesson.order;
                          const existing = existingLessonByOrder.get(order);
                          const choice = lessonConflicts[order] ?? 'unset';

                          return (
                            <tr key={order} className="align-top">
                              <td className="py-2.5 px-3 font-mono-num font-bold text-stone-900">
                                Bài {order}
                              </td>
                              <td className="py-2.5 px-3 space-y-0.5">
                                <p className="font-semibold text-stone-900">{item.lesson.title}</p>
                                {item.lineWarning && (
                                  <p className="text-[11px] text-amber-700">{item.lineWarning}</p>
                                )}
                              </td>
                              <td className="py-2.5 px-3 whitespace-nowrap text-stone-700">
                                {item.lesson.isPublished ? 'Xuất bản' : 'Bản nháp'}
                              </td>
                              <td className="py-2.5 px-3 whitespace-nowrap font-mono-num text-stone-800">
                                {item.lesson.grammars.length} điểm
                              </td>
                              <td className="py-2.5 px-3">
                                {existing ? (
                                  <div className="space-y-1.5">
                                    <p className="text-[11px] text-amber-800 font-medium">
                                      Đã tồn tại: &ldquo;{existing.title}&rdquo;
                                    </p>
                                    <div className="flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setLessonConflicts((prev) => ({
                                            ...prev,
                                            [order]: 'overwrite',
                                          }))
                                        }
                                        className={`min-h-[32px] px-2.5 rounded-lg border text-[11px] font-semibold ${
                                          choice === 'overwrite'
                                            ? 'bg-[#C8282E] text-white border-[#C8282E]'
                                            : 'bg-white text-stone-700 border-stone-300'
                                        }`}
                                      >
                                        Ghi đè
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setLessonConflicts((prev) => ({
                                            ...prev,
                                            [order]: 'skip',
                                          }))
                                        }
                                        className={`min-h-[32px] px-2.5 rounded-lg border text-[11px] font-semibold ${
                                          choice === 'skip'
                                            ? 'bg-stone-800 text-white border-stone-800'
                                            : 'bg-white text-stone-700 border-stone-300'
                                        }`}
                                      >
                                        Bỏ qua
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <span className="text-emerald-700 font-semibold">Thêm mới</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-stone-100">
              <p className="text-xs text-stone-500">
                {unresolvedConflictCount > 0
                  ? `Còn ${unresolvedConflictCount} bài trùng thứ tự chưa chọn Ghi đè hoặc Bỏ qua.`
                  : readyLessonSaveItems.length > 0
                    ? `Sẵn sàng lưu ${readyLessonSaveItems.length} bài học vào HSK ${selectedLevel}.`
                    : 'Chưa có bài học nào được chọn để lưu.'}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowLessonImportModal(false)}
                  className="min-h-[40px] px-4 rounded-xl border border-stone-300 text-xs font-semibold text-stone-700"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={
                    busy ||
                    lessonImportPreview.errors.length > 0 ||
                    unresolvedConflictCount > 0 ||
                    readyLessonSaveItems.length === 0
                  }
                  onClick={handleConfirmLessonImport}
                  className="min-h-[40px] px-4 rounded-xl bg-[#C8282E] text-white text-xs font-semibold disabled:opacity-40"
                >
                  Xác nhận nhập
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
