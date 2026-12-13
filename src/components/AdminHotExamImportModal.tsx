import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { adminBulkImportHotExams } from '../services/firestoreService';
import type { HotExamQuestion, ManagedHotExam } from '../types/hsk';
import {
  HOT_EXAM_IMPORT_HEADERS,
  buildSampleHotExamsExcelBuffer,
  buildUniqueHotExamCopy,
  downloadExcelFile,
  parseBulkHotExamsCSV,
  parseBulkHotExamsExcelBuffer,
  type HotExamImportParseResult,
} from '../utils/csvImport';

export type HotExamConflictAction = 'overwrite' | 'skip' | 'create_new';

type ExamImportPayload =
  | { kind: 'csv'; text: string }
  | { kind: 'excel'; buffer: ArrayBuffer };

interface AdminHotExamImportModalProps {
  open: boolean;
  existingExams: ManagedHotExam[];
  onClose: () => void;
  onSuccess: (message: string) => Promise<void> | void;
  onError: (message: string) => void;
}

const EMPTY_PARSE_RESULT: HotExamImportParseResult = {
  exams: [],
  totalQuestions: 0,
  totalListening: 0,
  totalReading: 0,
  missingAudioCount: 0,
  errors: [],
  warnings: [],
};

export const AdminHotExamImportModal: React.FC<AdminHotExamImportModalProps> = ({
  open,
  existingExams,
  onClose,
  onSuccess,
  onError,
}) => {
  const [fileName, setFileName] = useState('');
  const [textInput, setTextInput] = useState('');
  const [payload, setPayload] = useState<ExamImportPayload | null>(null);
  const [conflictActions, setConflictActions] = useState<Record<string, HotExamConflictAction>>({});
  const [submitting, setSubmitting] = useState(false);

  const parsed = useMemo<HotExamImportParseResult>(() => {
    if (!payload) return EMPTY_PARSE_RESULT;
    if (payload.kind === 'excel') {
      return parseBulkHotExamsExcelBuffer(payload.buffer);
    }
    return parseBulkHotExamsCSV(payload.text);
  }, [payload]);

  const existingById = useMemo(
    () => new Map(existingExams.map((e) => [e.id.toLowerCase(), e])),
    [existingExams],
  );
  const existingByCode = useMemo(
    () => new Map(existingExams.map((e) => [e.code.trim().toLowerCase(), e])),
    [existingExams],
  );

  const conflictsMap = useMemo(() => {
    const map = new Map<string, ManagedHotExam>();
    for (const item of parsed.exams) {
      const match =
        existingByCode.get(item.exam.code.trim().toLowerCase()) ||
        existingById.get(item.exam.id.toLowerCase());
      if (match) {
        map.set(item.examKey, match);
      }
    }
    return map;
  }, [parsed.exams, existingByCode, existingById]);

  const conflictKeys = useMemo(
    () => parsed.exams.filter((item) => conflictsMap.has(item.examKey)).map((item) => item.examKey),
    [parsed.exams, conflictsMap],
  );

  const allConflictsResolved = useMemo(
    () =>
      conflictKeys.every((key) => {
        const act = conflictActions[key];
        return act === 'overwrite' || act === 'skip' || act === 'create_new';
      }),
    [conflictKeys, conflictActions],
  );

  const importPlan = useMemo(() => {
    const usedRegistry = existingExams.map((e) => ({ id: e.id, code: e.code }));
    const resolved: Array<{
      exam: ManagedHotExam;
      questions: HotExamQuestion[];
      isNew: boolean;
    }> = [];

    for (const item of parsed.exams) {
      const matched = conflictsMap.get(item.examKey);
      if (!matched) {
        resolved.push({
          exam: item.exam,
          questions: item.questions,
          isNew: true,
        });
        usedRegistry.push({ id: item.exam.id, code: item.exam.code });
        continue;
      }

      const action = conflictActions[item.examKey];
      if (!action || action === 'skip') continue;

      if (action === 'overwrite') {
        const updatedQuestions = item.questions.map((q) => ({
          ...q,
          examId: matched.id,
        }));
        resolved.push({
          exam: {
            ...item.exam,
            id: matched.id,
            code: matched.code,
            views: matched.views,
            hasQuestions: true,
          },
          questions: updatedQuestions,
          isNew: false,
        });
      } else {
        const copyMeta = buildUniqueHotExamCopy(item.exam, usedRegistry);
        usedRegistry.push(copyMeta);
        const copiedQuestions = item.questions.map((q) => ({
          ...q,
          examId: copyMeta.id,
          examKey: copyMeta.code,
        }));
        resolved.push({
          exam: {
            ...item.exam,
            id: copyMeta.id,
            code: copyMeta.code,
            hasQuestions: true,
          },
          questions: copiedQuestions,
          isNew: true,
        });
      }
    }

    return resolved;
  }, [parsed.exams, conflictsMap, conflictActions, existingExams]);

  if (!open) return null;

  const resetForm = () => {
    setFileName('');
    setTextInput('');
    setPayload(null);
    setConflictActions({});
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setConflictActions({});

    const lower = file.name.toLowerCase();
    if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
      const buffer = await file.arrayBuffer();
      setTextInput('');
      setPayload({ kind: 'excel', buffer });
    } else {
      const text = await file.text();
      setTextInput(text);
      setPayload({ kind: 'csv', text });
    }
    e.target.value = '';
  };

  const handleSetAllConflicts = (action: HotExamConflictAction) => {
    const next: Record<string, HotExamConflictAction> = { ...conflictActions };
    for (const key of conflictKeys) {
      next[key] = action;
    }
    setConflictActions(next);
  };

  const handleConfirmImport = async () => {
    if (parsed.errors.length > 0 || importPlan.length === 0 || !allConflictsResolved) return;
    setSubmitting(true);
    try {
      await adminBulkImportHotExams(importPlan);
      const totalImportedQuestions = importPlan.reduce((sum, x) => sum + x.questions.length, 0);
      resetForm();
      await onSuccess(
        `Đã nhập thành công ${importPlan.length} bộ đề (${totalImportedQuestions} câu hỏi).`,
      );
      onClose();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Lỗi khi nhập đề thi vào Firestore.');
    } finally {
      setSubmitting(false);
    }
  };

  const canSubmit =
    !submitting &&
    parsed.exams.length > 0 &&
    parsed.errors.length === 0 &&
    allConflictsResolved &&
    importPlan.length > 0;

  return (
    <div className="fixed inset-0 z-50 bg-[#2B2118]/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-4xl bg-white rounded-3xl border border-[#EADFCC] shadow-2xl max-h-[90dvh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#EADFCC] flex items-center justify-between gap-3 bg-[#FFFDF9]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-[#E3F2DC] text-[#1E5B3A] flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-serif-vn text-base sm:text-lg font-extrabold text-[#2B2118] truncate">
                Nhập đề thi từ file (.xlsx, .xls, .csv)
              </h3>
              <p className="text-xs text-[#6E5F51] truncate">
                Đọc sheet &ldquo;DeThi&rdquo; (hoặc sheet đầu tiên) gồm 27 cột, gom tự động theo examKey.
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Đóng hộp thoại nhập đề thi"
            onClick={() => {
              resetForm();
              onClose();
            }}
            className="w-9 h-9 rounded-full border border-[#EADFCC] bg-white hover:bg-[#FFF3E0] text-[#2B2118] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {/* Action bar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  downloadExcelFile('mau_de_thi_hsk.xlsx', buildSampleHotExamsExcelBuffer())
                }
                className="min-h-[38px] px-3.5 rounded-full border border-[#EADFCC] bg-white hover:bg-[#FFF3E0] text-xs font-bold text-[#2B2118] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#1E5B3A]" />
                <span>Tải file mẫu (.xlsx)</span>
              </button>

              <label className="min-h-[38px] px-4 rounded-full bg-[#1E5B3A] hover:bg-[#17462C] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>Chọn file (.xlsx, .xls, .csv)</span>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv,.txt,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>

            {fileName && (
              <span className="text-xs font-bold text-[#1E5B3A] bg-[#E3F2DC] px-3 py-1 rounded-full">
                Đã chọn: {fileName}
              </span>
            )}
          </div>

          {/* Template reference */}
          <div className="p-3 rounded-2xl border border-dashed border-[#EADFCC] bg-[#FFFDF9] space-y-1.5 text-xs">
            <p className="font-bold text-[#2B2118]">
              Cấu trúc chuẩn sheet <span className="text-[#C8282E]">DeThi</span> ({HOT_EXAM_IMPORT_HEADERS.length} cột):
            </p>
            <p className="font-mono-num text-[11px] text-[#6E5F51] break-words leading-relaxed">
              {HOT_EXAM_IMPORT_HEADERS.join(', ')}
            </p>
          </div>

          {/* Quick paste box */}
          <textarea
            rows={3}
            value={textInput}
            onChange={(e) => {
              const nextText = e.target.value;
              setTextInput(nextText);
              setFileName('');
              setConflictActions({});
              setPayload(nextText.trim() ? { kind: 'csv', text: nextText } : null);
            }}
            placeholder="Hoặc dán trực tiếp dữ liệu CSV / bảng từ Excel (tự nhận dấu phẩy, chấm phẩy hoặc tab)..."
            className="w-full p-3 rounded-2xl border border-[#EADFCC] bg-white font-mono-num text-xs focus:outline-none focus:ring-2 focus:ring-[#1E5B3A]/25"
          />

          {/* Parse Stats */}
          {(parsed.exams.length > 0 || parsed.errors.length > 0) && (
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
              <div className="p-2.5 rounded-2xl bg-[#FFFDF9] border border-[#EADFCC] text-center">
                <p className="text-[11px] font-bold text-[#6E5F51]">Số bộ đề</p>
                <p className="font-mono-num text-base font-extrabold text-[#2B2118]">
                  {parsed.exams.length}
                </p>
              </div>
              <div className="p-2.5 rounded-2xl bg-[#FFFDF9] border border-[#EADFCC] text-center">
                <p className="text-[11px] font-bold text-[#6E5F51]">Tổng câu hỏi</p>
                <p className="font-mono-num text-base font-extrabold text-[#2B2118]">
                  {parsed.totalQuestions}
                </p>
              </div>
              <div className="p-2.5 rounded-2xl bg-[#FFFDF9] border border-[#EADFCC] text-center">
                <p className="text-[11px] font-bold text-[#6E5F51]">Nghe</p>
                <p className="font-mono-num text-base font-extrabold text-[#1E5B3A]">
                  {parsed.totalListening}
                </p>
              </div>
              <div className="p-2.5 rounded-2xl bg-[#FFFDF9] border border-[#EADFCC] text-center">
                <p className="text-[11px] font-bold text-[#6E5F51]">Đọc</p>
                <p className="font-mono-num text-base font-extrabold text-[#1E5B3A]">
                  {parsed.totalReading}
                </p>
              </div>
              <div className="p-2.5 rounded-2xl bg-[#FFF9F0] border border-[#F6C453] text-center">
                <p className="text-[11px] font-bold text-[#8E5B24]">Thiếu file nghe</p>
                <p className="font-mono-num text-base font-extrabold text-[#8E5B24]">
                  {parsed.missingAudioCount}
                </p>
              </div>
              <div
                className={`p-2.5 rounded-2xl border text-center ${
                  parsed.errors.length > 0
                    ? 'bg-[#FCE8EC] border-[#C8282E]/40'
                    : 'bg-[#E3F2DC] border-[#1E5B3A]/30'
                }`}
              >
                <p className="text-[11px] font-bold text-[#2B2118]">Lỗi dòng</p>
                <p
                  className={`font-mono-num text-base font-extrabold ${
                    parsed.errors.length > 0 ? 'text-[#C8282E]' : 'text-[#1E5B3A]'
                  }`}
                >
                  {parsed.errors.length}
                </p>
              </div>
            </div>
          )}

          {/* Errors (Blocking) */}
          {parsed.errors.length > 0 && (
            <div className="p-3.5 rounded-2xl bg-[#FCE8EC] border border-[#C8282E]/40 space-y-1.5 text-xs text-[#8E161B]">
              <p className="font-extrabold flex items-center gap-1.5">
                <XCircle className="w-4 h-4 shrink-0" />
                <span>Cần sửa {parsed.errors.length} lỗi sau trước khi nhập:</span>
              </p>
              <div className="max-h-36 overflow-y-auto space-y-1 pl-1">
                {parsed.errors.map((err, i) => (
                  <p key={i}>• {err}</p>
                ))}
              </div>
            </div>
          )}

          {/* Warnings (Non-blocking) */}
          {parsed.warnings.length > 0 && (
            <div className="p-3.5 rounded-2xl bg-[#FFF4D6] border border-[#F6C453] space-y-1.5 text-xs text-[#6B4315]">
              <p className="font-extrabold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Cảnh báo ({parsed.warnings.length} — vẫn cho phép nhập bình thường):</span>
              </p>
              <div className="max-h-28 overflow-y-auto space-y-1 pl-1">
                {parsed.warnings.map((w, i) => (
                  <p key={i}>• {w}</p>
                ))}
              </div>
            </div>
          )}

          {/* Conflict batch bar */}
          {conflictKeys.length > 0 && (
            <div className="p-3.5 rounded-2xl bg-[#FFFDF9] border border-[#F6C453] flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-[#8E5B24]">
                Có {conflictKeys.length} mã đề trùng với dữ liệu hiện có. Hãy chọn cách xử lý cho từng mã:
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleSetAllConflicts('overwrite')}
                  className="px-2.5 py-1 rounded-full bg-white border border-[#EADFCC] font-bold hover:bg-[#FFF3E0] cursor-pointer"
                >
                  Ghi đè tất cả
                </button>
                <button
                  type="button"
                  onClick={() => handleSetAllConflicts('skip')}
                  className="px-2.5 py-1 rounded-full bg-white border border-[#EADFCC] font-bold hover:bg-[#FFF3E0] cursor-pointer"
                >
                  Bỏ qua tất cả
                </button>
                <button
                  type="button"
                  onClick={() => handleSetAllConflicts('create_new')}
                  className="px-2.5 py-1 rounded-full bg-white border border-[#EADFCC] font-bold hover:bg-[#FFF3E0] cursor-pointer"
                >
                  Tạo mới tất cả
                </button>
              </div>
            </div>
          )}

          {/* Preview Table */}
          {parsed.exams.length > 0 && (
            <div className="overflow-x-auto rounded-2xl border border-[#EADFCC]">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#FFF9F0] border-b border-[#EADFCC] text-[#6E5F51]">
                    <th className="py-2.5 px-3 font-extrabold">Mã đề / Tên đề</th>
                    <th className="py-2.5 px-3 font-extrabold">Cấp &amp; Thời lượng</th>
                    <th className="py-2.5 px-3 font-extrabold">Số câu</th>
                    <th className="py-2.5 px-3 font-extrabold">Trạng thái</th>
                    <th className="py-2.5 px-3 font-extrabold">Xử lý trùng mã</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EADFCC]">
                  {parsed.exams.map((item) => {
                    const matched = conflictsMap.get(item.examKey);
                    const action = conflictActions[item.examKey] || '';
                    return (
                      <tr key={item.examKey} className="bg-white">
                        <td className="py-2.5 px-3 align-top">
                          <p className="font-mono-num font-extrabold text-[#2B2118]">
                            {item.exam.code}
                          </p>
                          {item.exam.title && (
                            <p className="text-[11px] text-[#6E5F51] mt-0.5">{item.exam.title}</p>
                          )}
                          {item.missingAudioCount > 0 && (
                            <span className="mt-1 inline-block px-2 py-0.5 rounded-full bg-[#FFF4D6] text-[#8E5B24] text-[10px] font-extrabold">
                              Thiếu {item.missingAudioCount} file nghe
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 align-top whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-full bg-[#FCE8EC] text-[#C8282E] text-[10px] font-extrabold mr-1.5">
                            HSK {item.exam.hskLevel}
                          </span>
                          <span className="text-[#6E5F51]">{item.exam.durationMinutes} phút</span>
                        </td>
                        <td className="py-2.5 px-3 align-top whitespace-nowrap">
                          <p className="font-bold text-[#2B2118]">{item.questions.length} câu</p>
                          <p className="text-[11px] text-[#6E5F51]">
                            Nghe: {item.listeningCount} · Đọc: {item.readingCount}
                          </p>
                        </td>
                        <td className="py-2.5 px-3 align-top whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                              item.exam.isPublished
                                ? 'bg-[#E3F2DC] text-[#1E5B3A]'
                                : 'bg-[#FFF3E0] text-[#6E5F51]'
                            }`}
                          >
                            {item.exam.isPublished ? 'Xuất bản' : 'Bản nháp'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 align-top min-w-[160px]">
                          {matched ? (
                            <select
                              aria-label={`Xử lý trùng mã ${item.exam.code}`}
                              value={action}
                              onChange={(e) =>
                                setConflictActions((prev) => ({
                                  ...prev,
                                  [item.examKey]: e.target.value as HotExamConflictAction,
                                }))
                              }
                              className={`w-full min-h-[34px] px-2.5 rounded-xl border text-xs font-bold bg-white ${
                                action
                                  ? 'border-[#1E5B3A] text-[#1E5B3A]'
                                  : 'border-[#C8282E] text-[#C8282E]'
                              }`}
                            >
                              <option value="">-- Chọn cách xử lý --</option>
                              <option value="overwrite">Ghi đè đề cũ ({matched.code})</option>
                              <option value="skip">Bỏ qua bộ đề này</option>
                              <option value="create_new">Tạo mới (tự sinh mã mới)</option>
                            </select>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1E5B3A]">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Tạo mới</span>
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[#EADFCC] bg-[#FFFDF9] flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-[#6E5F51]">
            {conflictKeys.length > 0 && !allConflictsResolved
              ? 'Vui lòng chọn Ghi đè, Bỏ qua hoặc Tạo mới cho tất cả bộ đề bị trùng mã.'
              : importPlan.length > 0
                ? `Sẵn sàng lưu ${importPlan.length} bộ đề (${importPlan.reduce((s, x) => s + x.questions.length, 0)} câu hỏi).`
                : 'Chọn file mẫu .xlsx hoặc file CSV đề thi để xem trước.'}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                resetForm();
                onClose();
              }}
              className="min-h-[38px] px-4 rounded-full border border-[#EADFCC] bg-white text-xs font-bold text-[#2B2118] cursor-pointer"
            >
              Đóng
            </button>
            <button
              type="button"
              disabled={!canSubmit}
              onClick={handleConfirmImport}
              className="min-h-[38px] px-5 rounded-full bg-[#C8282E] hover:bg-[#A91E23] text-white text-xs font-extrabold cursor-pointer disabled:opacity-40"
            >
              {submitting
                ? 'Đang lưu...'
                : `Xác nhận nhập (${importPlan.length} bộ đề)`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
