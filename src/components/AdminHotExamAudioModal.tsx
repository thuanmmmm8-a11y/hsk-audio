import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileAudio,
  Headphones,
  Loader2,
  ShieldAlert,
  Trash2,
  Upload,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import { isAdminAccountEmail } from '../config/auth';
import { auth } from '../lib/firebase';
import {
  adminUpdateHotExamQuestionAudio,
  fetchHotExamQuestions,
} from '../services/firestoreService';
import {
  checkFirebaseStorageAvailability,
  uploadExamAudioToStorage,
  type StorageAvailabilityResult,
} from '../services/storageService';
import type { HotExamQuestion, ManagedHotExam } from '../types/hsk';
import {
  classifyStorageUploadError,
  formatAudioFileSize,
  matchAudioFilesToExam,
} from '../utils/audioUpload';

interface SelectedAudioFile {
  id: string;
  file: File;
}

type FileUploadPhase =
  | 'idle'
  | 'uploading'
  | 'saving'
  | 'success'
  | 'skipped'
  | 'error';

interface FileUploadStatus {
  phase: FileUploadPhase;
  percent: number;
  message?: string;
  downloadUrl?: string;
}

interface AdminHotExamAudioModalProps {
  open: boolean;
  exam: ManagedHotExam | null;
  isAdmin: boolean;
  onClose: () => void;
  onUpdated: (message: string) => Promise<void> | void;
  onError: (message: string) => void;
}

export const AdminHotExamAudioModal: React.FC<AdminHotExamAudioModalProps> = ({
  open,
  exam,
  isAdmin,
  onClose,
  onUpdated,
  onError,
}) => {
  const [questions, setQuestions] = useState<HotExamQuestion[]>([]);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [storageStatus, setStorageStatus] = useState<StorageAvailabilityResult | null>(null);
  const [checkingStorage, setCheckingStorage] = useState(false);

  const [selectedFiles, setSelectedFiles] = useState<SelectedAudioFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadStatuses, setUploadStatuses] = useState<Record<string, FileUploadStatus>>({});
  const [uploading, setUploading] = useState(false);
  const [overwritePromptOpen, setOverwritePromptOpen] = useState(false);
  const [batchSummaryMsg, setBatchSummaryMsg] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const hasAdminPermission =
    isAdmin &&
    Boolean(auth.currentUser?.emailVerified) &&
    isAdminAccountEmail(auth.currentUser?.email);

  const loadModalData = useCallback(async () => {
    if (!exam) return;
    setLoadingQuestions(true);
    setCheckingStorage(true);
    setLoadError('');
    try {
      const [loadedQuestions, storageAvail] = await Promise.all([
        fetchHotExamQuestions(exam.id),
        checkFirebaseStorageAvailability(),
      ]);
      setQuestions(loadedQuestions);
      setStorageStatus(storageAvail);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Không thể tải danh sách câu hỏi của bộ đề.',
      );
    } finally {
      setLoadingQuestions(false);
      setCheckingStorage(false);
    }
  }, [exam]);

  useEffect(() => {
    if (!open || !exam) return;
    setSelectedFiles([]);
    setUploadStatuses({});
    setOverwritePromptOpen(false);
    setBatchSummaryMsg('');
    void loadModalData();
  }, [open, exam, loadModalData]);

  const expectedExamKey = useMemo(() => {
    const qKey = questions.find((q) => q.examKey.trim())?.examKey.trim();
    return qKey || exam?.code.trim() || '';
  }, [questions, exam]);

  const matchSummary = useMemo(() => {
    return matchAudioFilesToExam({
      files: selectedFiles.map((f) => ({
        id: f.id,
        name: f.file.name,
        size: f.file.size,
      })),
      expectedExamKey,
      questions,
    });
  }, [selectedFiles, expectedExamKey, questions]);

  const fileMap = useMemo(
    () => new Map(selectedFiles.map((f) => [f.id, f.file])),
    [selectedFiles],
  );

  if (!open || !exam) return null;

  const appendFiles = (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    setBatchSummaryMsg('');
    setOverwritePromptOpen(false);

    setSelectedFiles((prev) => {
      const next = [...prev];
      for (const file of incoming) {
        const lowerName = file.name.trim().toLowerCase();
        const existingIdx = next.findIndex(
          (item) => item.file.name.trim().toLowerCase() === lowerName,
        );
        const entry: SelectedAudioFile = {
          id: `${file.name}_${file.size}_${file.lastModified}_${Math.random().toString(36).slice(2, 7)}`,
          file,
        };
        if (existingIdx >= 0) {
          next[existingIdx] = entry;
        } else {
          next.push(entry);
        }
      }
      return next;
    });
  };

  const removeFile = (fileId: string) => {
    if (uploading) return;
    setSelectedFiles((prev) => prev.filter((f) => f.id !== fileId));
    setUploadStatuses((prev) => {
      const copy = { ...prev };
      delete copy[fileId];
      return copy;
    });
    setOverwritePromptOpen(false);
  };

  const clearAllFiles = () => {
    if (uploading) return;
    setSelectedFiles([]);
    setUploadStatuses({});
    setOverwritePromptOpen(false);
    setBatchSummaryMsg('');
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (uploading || !hasAdminPermission) return;
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      appendFiles(e.dataTransfer.files);
    }
  };

  const runUploadBatch = async (includeOverwrites: boolean) => {
    if (!hasAdminPermission) {
      onError('Chỉ tài khoản quản trị mới được phép tải âm thanh hàng loạt.');
      return;
    }

    setOverwritePromptOpen(false);
    setUploading(true);
    setBatchSummaryMsg('');

    const queue = matchSummary.matchedItems;
    const initialStatuses: Record<string, FileUploadStatus> = {};
    for (const item of queue) {
      if (item.alreadyHasAudio && !includeOverwrites) {
        initialStatuses[item.fileId] = {
          phase: 'skipped',
          percent: 0,
          message: 'Đã bỏ qua theo lựa chọn (giữ nguyên audioUrl cũ).',
        };
      } else {
        initialStatuses[item.fileId] = { phase: 'idle', percent: 0 };
      }
    }
    setUploadStatuses(initialStatuses);

    let successCount = 0;
    let errorCount = 0;
    let skippedCount = 0;
    let detectedStorageDisabled = false;

    for (const item of queue) {
      if (item.alreadyHasAudio && !includeOverwrites) {
        skippedCount += 1;
        continue;
      }

      const rawFile = fileMap.get(item.fileId);
      const targetQuestion = item.question;
      if (!rawFile || !targetQuestion) {
        errorCount += 1;
        setUploadStatuses((prev) => ({
          ...prev,
          [item.fileId]: {
            phase: 'error',
            percent: 0,
            message: 'Không tìm thấy dữ liệu file hoặc câu hỏi đích.',
          },
        }));
        continue;
      }

      setUploadStatuses((prev) => ({
        ...prev,
        [item.fileId]: { phase: 'uploading', percent: 0, message: 'Đang tải lên...' },
      }));

      try {
        const downloadUrl = await uploadExamAudioToStorage({
          examId: exam.id,
          questionId: targetQuestion.id,
          file: rawFile,
          onProgress: (percent) => {
            setUploadStatuses((prev) => ({
              ...prev,
              [item.fileId]: {
                phase: 'uploading',
                percent,
                message: `Đang tải lên ${percent}%`,
              },
            }));
          },
        });

        setUploadStatuses((prev) => ({
          ...prev,
          [item.fileId]: {
            phase: 'saving',
            percent: 100,
            message: 'Đang ghi audioUrl vào Firestore...',
          },
        }));

        await adminUpdateHotExamQuestionAudio(exam.id, targetQuestion.id, downloadUrl);

        successCount += 1;
        setUploadStatuses((prev) => ({
          ...prev,
          [item.fileId]: {
            phase: 'success',
            percent: 100,
            message: 'Đã tải lên & cập nhật audioUrl',
            downloadUrl,
          },
        }));

        setQuestions((prev) =>
          prev.map((q) => (q.id === targetQuestion.id ? { ...q, audioUrl: downloadUrl } : q)),
        );
      } catch (err) {
        errorCount += 1;
        const classified = classifyStorageUploadError(err, storageStatus?.bucket);
        if (classified.isStorageNotEnabled) {
          detectedStorageDisabled = true;
        }
        setUploadStatuses((prev) => ({
          ...prev,
          [item.fileId]: {
            phase: 'error',
            percent: 0,
            message: classified.message,
          },
        }));
      }
    }

    if (detectedStorageDisabled) {
      setStorageStatus((prev) => ({
        available: false,
        bucket: prev?.bucket || '',
        reason: 'bucket_not_enabled',
        message:
          'Firebase Storage chưa được bật trên dự án (404 Not Found). Vui lòng bật Firebase Storage trong Firebase Console trước khi tải file lên.',
      }));
    }

    setUploading(false);

    const summaryParts = [
      `Hoàn tất: ${successCount} thành công`,
      errorCount > 0 ? `${errorCount} lỗi` : null,
      skippedCount > 0 ? `${skippedCount} bỏ qua` : null,
    ].filter(Boolean);
    const summaryText = summaryParts.join(' · ');
    setBatchSummaryMsg(summaryText);

    if (successCount > 0) {
      await onUpdated(`Bộ đề ${exam.code}: đã cập nhật ${successCount} file âm thanh.`);
    } else if (errorCount > 0) {
      onError(`Tải âm thanh cho ${exam.code} thất bại (${errorCount} file lỗi).`);
    }
  };

  const handleConfirmClick = () => {
    if (uploading || !hasAdminPermission || matchSummary.matchedItems.length === 0) return;
    if (matchSummary.overwriteItems.length > 0) {
      setOverwritePromptOpen(true);
      return;
    }
    void runUploadBatch(true);
  };

  const listeningCount = questions.filter((q) => q.skill === 'listening').length;
  const nonOverwriteCount =
    matchSummary.matchedItems.length - matchSummary.overwriteItems.length;

  return (
    <div className="fixed inset-0 z-50 bg-[#2B2118]/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Tải âm thanh hàng loạt cho bộ đề ${exam.code}`}
        className="w-full max-w-4xl bg-white rounded-3xl border border-[#EADFCC] shadow-2xl max-h-[92dvh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#EADFCC] flex items-center justify-between gap-3 bg-[#FFFDF9]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-[#FFF3E0] text-[#C8282E] flex items-center justify-center shrink-0">
              <Headphones className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-serif-vn text-base sm:text-lg font-extrabold text-[#2B2118] truncate">
                Tải âm thanh hàng loạt · {exam.code}
              </h3>
              <p className="text-xs text-[#6E5F51] truncate">
                {exam.title ? `${exam.title} · ` : ''}
                {questions.length} câu hỏi ({listeningCount} câu nghe)
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={uploading}
            aria-label="Đóng hộp thoại tải âm thanh"
            onClick={onClose}
            className="w-9 h-9 rounded-full border border-[#EADFCC] bg-white hover:bg-[#FFF3E0] text-[#2B2118] flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {!hasAdminPermission ? (
            <div className="p-4 rounded-2xl bg-[#FCE8EC] border border-[#C8282E]/40 text-xs text-[#8E161B] flex items-start gap-2.5">
              <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <p className="font-extrabold">Chỉ tài khoản quản trị mới được phép dùng chức năng này.</p>
                <p className="mt-0.5">
                  Vui lòng đăng nhập bằng tài khoản quản trị đã xác thực email để tải file âm thanh lên Firebase Storage.
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* Storage status alert if not enabled */}
              {!checkingStorage && storageStatus && !storageStatus.available && (
                <div className="p-3.5 rounded-2xl bg-[#FFF4D6] border border-[#F6C453] text-xs text-[#6B4315] flex items-start gap-2.5">
                  <AlertTriangle className="w-5 h-5 text-[#C8282E] shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-extrabold text-[#8E161B]">
                      Firebase Storage chưa được bật trên dự án này
                    </p>
                    <p>{storageStatus.message}</p>
                    <p className="text-[11px] text-[#6B4315]">
                      Cấu hình hiện tại không bị thay đổi tự động. Sau khi bạn bật Storage trong Firebase Console và mở quyền ghi cho admin trong Storage Rules, hãy bấm tải lại.
                    </p>
                  </div>
                </div>
              )}

              {loadError && (
                <div className="p-3.5 rounded-2xl bg-[#FCE8EC] border border-[#C8282E]/40 text-xs text-[#8E161B] font-bold">
                  {loadError}
                </div>
              )}

              {/* Naming rule guide */}
              <div className="p-3.5 rounded-2xl border border-dashed border-[#EADFCC] bg-[#FFFDF9] space-y-1 text-xs">
                <p className="font-extrabold text-[#2B2118]">
                  Quy tắc đặt tên file âm thanh (.mp3):
                </p>
                <p className="text-[#6E5F51]">
                  Đặt tên theo mẫu{' '}
                  <code className="px-1.5 py-0.5 rounded bg-[#FFF3E0] text-[#C8282E] font-bold">
                    &lt;examKey&gt;_q&lt;số câu&gt;.mp3
                  </code>{' '}
                  (chấp nhận cả <code className="font-bold">q1</code> lẫn{' '}
                  <code className="font-bold">q01</code>). Ví dụ:{' '}
                  <code className="font-bold text-[#1E5B3A]">
                    {expectedExamKey || exam.code}_q01.mp3
                  </code>{' '}
                  hoặc{' '}
                  <code className="font-bold text-[#1E5B3A]">
                    {expectedExamKey || exam.code}_q1.mp3
                  </code>
                  .
                </p>
              </div>

              {/* Dropzone */}
              <div
                onDragEnter={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (!uploading) setIsDragging(true);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (!uploading) setIsDragging(true);
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsDragging(false);
                }}
                onDrop={handleDrop}
                className={`rounded-2xl border-2 border-dashed p-5 text-center transition-colors ${
                  isDragging
                    ? 'border-[#1E5B3A] bg-[#E3F2DC]/40'
                    : 'border-[#EADFCC] bg-[#FFFDF9] hover:border-[#F6C453]'
                }`}
              >
                <div className="flex flex-col items-center gap-2">
                  <div className="w-11 h-11 rounded-2xl bg-[#E3F2DC] text-[#1E5B3A] flex items-center justify-center">
                    <Upload className="w-5 h-5" />
                  </div>
                  <p className="text-sm font-extrabold text-[#2B2118]">
                    Kéo thả nhiều file .mp3 vào đây
                  </p>
                  <p className="text-xs text-[#6E5F51]">
                    Hoặc chọn cùng lúc nhiều file âm thanh từ máy tính để đối chiếu với {questions.length} câu hỏi
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={uploading || loadingQuestions}
                      onClick={() => fileInputRef.current?.click()}
                      className="min-h-[38px] px-4 rounded-full bg-[#1E5B3A] hover:bg-[#17462C] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                    >
                      <FileAudio className="w-3.5 h-3.5" />
                      <span>Chọn nhiều file .mp3</span>
                    </button>
                    {selectedFiles.length > 0 && !uploading && (
                      <button
                        type="button"
                        onClick={clearAllFiles}
                        className="min-h-[38px] px-3.5 rounded-full border border-[#EADFCC] bg-white hover:bg-[#FCE8EC] text-xs font-bold text-[#C8282E] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Xóa danh sách ({selectedFiles.length})</span>
                      </button>
                    )}
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".mp3,audio/mpeg"
                    multiple
                    aria-label="Chọn nhiều file mp3"
                    onChange={(e) => {
                      if (e.target.files) {
                        appendFiles(e.target.files);
                      }
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                </div>
              </div>

              {loadingQuestions ? (
                <div className="p-6 text-center text-xs text-[#6E5F51] flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[#1E5B3A]" />
                  <span>Đang tải danh sách câu hỏi của bộ đề...</span>
                </div>
              ) : questions.length === 0 ? (
                <div className="p-4 rounded-2xl bg-[#FFF4D6] border border-[#F6C453] text-xs text-[#6B4315]">
                  Bộ đề này chưa có câu hỏi chi tiết nào trong Firestore. Hãy dùng &ldquo;Nhập đề thi từ file&rdquo; để nhập câu hỏi trước khi gán file nghe.
                </div>
              ) : (
                <>
                  {/* Stats bar */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    <div className="p-2.5 rounded-2xl bg-[#FFFDF9] border border-[#EADFCC] text-center">
                      <p className="text-[11px] font-bold text-[#6E5F51]">File đã chọn</p>
                      <p className="font-mono-num text-base font-extrabold text-[#2B2118]">
                        {selectedFiles.length}
                      </p>
                    </div>
                    <div className="p-2.5 rounded-2xl bg-[#E3F2DC]/60 border border-[#1E5B3A]/25 text-center">
                      <p className="text-[11px] font-bold text-[#1E5B3A]">Khớp câu hỏi</p>
                      <p className="font-mono-num text-base font-extrabold text-[#1E5B3A]">
                        {matchSummary.matchedItems.length}
                      </p>
                    </div>
                    <div
                      className={`p-2.5 rounded-2xl border text-center ${
                        matchSummary.unmatchedItems.length > 0
                          ? 'bg-[#FCE8EC] border-[#C8282E]/40'
                          : 'bg-[#FFFDF9] border-[#EADFCC]'
                      }`}
                    >
                      <p className="text-[11px] font-bold text-[#C8282E]">Không khớp</p>
                      <p className="font-mono-num text-base font-extrabold text-[#C8282E]">
                        {matchSummary.unmatchedItems.length}
                      </p>
                    </div>
                    <div
                      className={`p-2.5 rounded-2xl border text-center ${
                        matchSummary.overwriteItems.length > 0
                          ? 'bg-[#FFF4D6] border-[#F6C453]'
                          : 'bg-[#FFFDF9] border-[#EADFCC]'
                      }`}
                    >
                      <p className="text-[11px] font-bold text-[#8E5B24]">Đã có audio</p>
                      <p className="font-mono-num text-base font-extrabold text-[#8E5B24]">
                        {matchSummary.overwriteItems.length}
                      </p>
                    </div>
                    <div
                      className={`p-2.5 rounded-2xl border text-center ${
                        matchSummary.uncoveredMissingListeningQuestions.length > 0
                          ? 'bg-[#FFF9F0] border-[#F6C453]'
                          : 'bg-[#E3F2DC]/60 border-[#1E5B3A]/25'
                      }`}
                    >
                      <p className="text-[11px] font-bold text-[#6B4315]">Câu nghe thiếu</p>
                      <p className="font-mono-num text-base font-extrabold text-[#2B2118]">
                        {matchSummary.uncoveredMissingListeningQuestions.length}
                      </p>
                    </div>
                  </div>

                  {/* Missing listening questions list */}
                  <div className="p-3.5 rounded-2xl border border-[#EADFCC] bg-[#FFFDF9] space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-extrabold text-[#2B2118] inline-flex items-center gap-1.5">
                        <Volume2 className="w-4 h-4 text-[#C8282E]" />
                        <span>
                          Các câu nghe còn thiếu file (
                          {matchSummary.uncoveredMissingListeningQuestions.length}/{listeningCount} câu nghe):
                        </span>
                      </span>
                      {matchSummary.uncoveredMissingListeningQuestions.length === 0 && (
                        <span className="px-2.5 py-0.5 rounded-full bg-[#E3F2DC] text-[#1E5B3A] text-[11px] font-extrabold">
                          Đủ file cho toàn bộ câu nghe
                        </span>
                      )}
                    </div>

                    {matchSummary.uncoveredMissingListeningQuestions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pt-0.5">
                        {matchSummary.uncoveredMissingListeningQuestions.map((q) => (
                          <span
                            key={q.id}
                            className="px-2.5 py-1 rounded-full bg-[#FFF4D6] border border-[#F6C453] text-[#6B4315] font-mono-num text-[11px] font-bold"
                          >
                            Câu {q.questionNo} (Phần {q.part}) · cần {expectedExamKey || exam.code}_q
                            {String(q.questionNo).padStart(2, '0')}.mp3
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Overwrite prompt (Requirement 5) */}
                  {overwritePromptOpen && matchSummary.overwriteItems.length > 0 && (
                    <div className="p-4 rounded-2xl bg-[#FFF4D6] border-2 border-[#C8282E]/50 space-y-2.5 text-xs">
                      <p className="font-extrabold text-[#8E161B] flex items-center gap-1.5">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>
                          Xác nhận ghi đè audioUrl ({matchSummary.overwriteItems.length} câu đã có âm thanh)
                        </span>
                      </p>
                      <p className="text-[#6B4315]">
                        Các câu sau hiện đã có link <code>audioUrl</code>:{' '}
                        <strong>
                          {matchSummary.overwriteItems
                            .map((i) => `Câu ${i.questionNo}`)
                            .join(', ')}
                        </strong>
                        . Bạn muốn ghi đè bằng file mới hay bỏ qua những câu này?
                      </p>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => void runUploadBatch(true)}
                          className="min-h-[34px] px-4 rounded-full bg-[#C8282E] hover:bg-[#A91E23] text-white font-extrabold cursor-pointer"
                        >
                          Ghi đè audio cũ &amp; tải lên ({matchSummary.matchedItems.length} file)
                        </button>
                        {nonOverwriteCount > 0 && (
                          <button
                            type="button"
                            onClick={() => void runUploadBatch(false)}
                            className="min-h-[34px] px-4 rounded-full bg-[#1E5B3A] hover:bg-[#17462C] text-white font-extrabold cursor-pointer"
                          >
                            Chỉ tải câu chưa có audio ({nonOverwriteCount} file)
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setOverwritePromptOpen(false)}
                          className="min-h-[34px] px-3.5 rounded-full border border-[#EADFCC] bg-white font-bold text-[#2B2118] cursor-pointer"
                        >
                          Quay lại
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Batch result message */}
                  {batchSummaryMsg && (
                    <div className="p-3 rounded-2xl bg-[#FFFDF9] border border-[#EADFCC] text-xs font-extrabold text-[#2B2118]">
                      {batchSummaryMsg}
                    </div>
                  )}

                  {/* Preview & progress table */}
                  {matchSummary.items.length > 0 && (
                    <div className="overflow-x-auto rounded-2xl border border-[#EADFCC]">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-[#FFF9F0] border-b border-[#EADFCC] text-[#6E5F51]">
                            <th className="py-2.5 px-3 font-extrabold">File .mp3</th>
                            <th className="py-2.5 px-3 font-extrabold">Khớp câu hỏi</th>
                            <th className="py-2.5 px-3 font-extrabold">Audio hiện tại</th>
                            <th className="py-2.5 px-3 font-extrabold min-w-[190px]">Tiến độ / Trạng thái</th>
                            <th className="py-2.5 px-3 font-extrabold text-right">Xóa</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EADFCC]">
                          {matchSummary.items.map((item) => {
                            const status = uploadStatuses[item.fileId];
                            const isUnmatched = item.status === 'unmatched';
                            return (
                              <tr
                                key={item.fileId}
                                className={isUnmatched ? 'bg-[#FCE8EC]/70' : 'bg-white'}
                              >
                                <td className="py-2.5 px-3 align-top">
                                  <p
                                    className={`font-mono-num font-extrabold break-all ${
                                      isUnmatched ? 'text-[#C8282E]' : 'text-[#2B2118]'
                                    }`}
                                  >
                                    {item.fileName}
                                  </p>
                                  <p className="text-[11px] text-[#6E5F51] mt-0.5">
                                    {formatAudioFileSize(item.fileSize)}
                                  </p>
                                </td>

                                <td className="py-2.5 px-3 align-top">
                                  {isUnmatched ? (
                                    <div className="space-y-1">
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#C8282E] text-white text-[10px] font-extrabold">
                                        <XCircle className="w-3 h-3" />
                                        <span>Không khớp</span>
                                      </span>
                                      <p className="text-[11px] font-bold text-[#8E161B]">
                                        {item.errorReason}
                                      </p>
                                    </div>
                                  ) : (
                                    <div className="space-y-0.5">
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E3F2DC] text-[#1E5B3A] text-[10px] font-extrabold">
                                        <CheckCircle2 className="w-3 h-3" />
                                        <span>
                                          Câu {item.question?.questionNo} ·{' '}
                                          {item.question?.skill === 'listening' ? 'Nghe' : 'Đọc'} (Phần{' '}
                                          {item.question?.part})
                                        </span>
                                      </span>
                                      {item.question?.question && (
                                        <p className="text-[11px] text-[#6E5F51] line-clamp-1">
                                          {item.question.question}
                                        </p>
                                      )}
                                    </div>
                                  )}
                                </td>

                                <td className="py-2.5 px-3 align-top whitespace-nowrap">
                                  {isUnmatched ? (
                                    <span className="text-[11px] text-[#6E5F51]">—</span>
                                  ) : item.alreadyHasAudio ? (
                                    <span className="px-2 py-0.5 rounded-full bg-[#FFF4D6] text-[#8E5B24] text-[10px] font-extrabold">
                                      Đã có audioUrl
                                    </span>
                                  ) : (
                                    <span className="px-2 py-0.5 rounded-full bg-[#FFFDF9] border border-[#EADFCC] text-[#6E5F51] text-[10px] font-bold">
                                      Chưa có audio
                                    </span>
                                  )}
                                </td>

                                <td className="py-2.5 px-3 align-top">
                                  {isUnmatched ? (
                                    <span className="text-[11px] font-bold text-[#C8282E]">
                                      Không tải lên
                                    </span>
                                  ) : !status || status.phase === 'idle' ? (
                                    <span className="text-[11px] font-bold text-[#6E5F51]">
                                      Sẵn sàng tải lên
                                    </span>
                                  ) : status.phase === 'uploading' || status.phase === 'saving' ? (
                                    <div className="space-y-1">
                                      <div className="flex items-center justify-between text-[11px] font-bold text-[#1E5B3A]">
                                        <span>{status.message}</span>
                                        <span className="font-mono-num">{status.percent}%</span>
                                      </div>
                                      <div className="h-2 rounded-full bg-[#EADFCC]/60 overflow-hidden">
                                        <div
                                          className="h-full bg-[#1E5B3A] transition-all"
                                          style={{ width: `${status.percent}%` }}
                                        />
                                      </div>
                                    </div>
                                  ) : status.phase === 'success' ? (
                                    <div className="space-y-0.5">
                                      <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#1E5B3A]">
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                        <span>{status.message}</span>
                                      </span>
                                    </div>
                                  ) : status.phase === 'skipped' ? (
                                    <span className="text-[11px] font-bold text-[#8E5B24]">
                                      {status.message}
                                    </span>
                                  ) : (
                                    <div className="space-y-0.5 text-[#C8282E]">
                                      <span className="inline-flex items-center gap-1 text-[11px] font-extrabold">
                                        <XCircle className="w-3.5 h-3.5 shrink-0" />
                                        <span>Tải lỗi</span>
                                      </span>
                                      <p className="text-[11px] leading-snug">{status.message}</p>
                                    </div>
                                  )}
                                </td>

                                <td className="py-2.5 px-3 align-top text-right">
                                  <button
                                    type="button"
                                    disabled={uploading}
                                    aria-label={`Bỏ file ${item.fileName}`}
                                    onClick={() => removeFile(item.fileId)}
                                    className="w-7 h-7 rounded-full border border-[#EADFCC] hover:bg-[#FCE8EC] text-[#6E5F51] hover:text-[#C8282E] inline-flex items-center justify-center cursor-pointer disabled:opacity-40"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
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
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[#EADFCC] bg-[#FFFDF9] flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-[#6E5F51]">
            {uploading
              ? 'Đang tải từng file âm thanh lên Firebase Storage và cập nhật audioUrl...'
              : matchSummary.matchedItems.length > 0
                ? `Sẵn sàng tải lên ${matchSummary.matchedItems.length} file khớp câu hỏi${
                    matchSummary.overwriteItems.length > 0
                      ? ` (có ${matchSummary.overwriteItems.length} câu sẽ hỏi ghi đè)`
                      : ''
                  }.`
                : 'Chọn các file .mp3 theo đúng quy tắc <examKey>_q<số câu>.mp3.'}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={uploading}
              onClick={onClose}
              className="min-h-[38px] px-4 rounded-full border border-[#EADFCC] bg-white text-xs font-bold text-[#2B2118] cursor-pointer disabled:opacity-40"
            >
              Đóng
            </button>
            <button
              type="button"
              disabled={
                !hasAdminPermission ||
                uploading ||
                loadingQuestions ||
                matchSummary.matchedItems.length === 0
              }
              onClick={handleConfirmClick}
              className="min-h-[38px] px-5 rounded-full bg-[#C8282E] hover:bg-[#A91E23] text-white text-xs font-extrabold cursor-pointer disabled:opacity-40 inline-flex items-center gap-1.5"
            >
              {uploading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>
                {uploading
                  ? 'Đang tải lên...'
                  : `Xác nhận tải lên (${matchSummary.matchedItems.length} file)`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
