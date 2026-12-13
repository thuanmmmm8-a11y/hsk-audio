import React, { useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Award, Sparkles, Trophy } from 'lucide-react';
import type { ExamCelebrationEvent } from '../config/cultivation';
import { getNeutralStageLabel } from '../utils/dashboard';
import { QiProgressBar, ScrollCard } from './XianxiaDecor';

interface ExamCelebrationOverlayProps {
  event: ExamCelebrationEvent | null;
  onClose: () => void;
}

export const ExamCelebrationOverlay: React.FC<ExamCelebrationOverlayProps> = ({
  event,
  onClose,
}) => {
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (!event) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [event, onClose]);

  const toLabel = event
    ? getNeutralStageLabel(event.toStage.majorIndex, event.toStage.tierIndex, false)
    : '';
  const fromLabel = event
    ? getNeutralStageLabel(
        event.fromStage.majorIndex,
        event.fromStage.tierIndex,
        event.kind === 'major_realm' && event.fromStage.tierIndex === 9,
      )
    : '';
  const nextLabel = event?.nextStatus
    ? getNeutralStageLabel(
        event.nextStatus.currentStage.majorIndex,
        event.nextStatus.currentStage.tierIndex,
        event.nextStatus.isAtRealmPeak,
      )
    : '';

  const copy = event
    ? event.kind === 'major_realm'
      ? {
          eyebrow: `HOÀN THÀNH CẤP ĐỘ · HSK ${event.hskLevel}`,
          title: 'Vượt cấp HSK thành công!',
          subtitle: `Đạt ${event.accuracyPercent}% câu hỏi chính xác — bạn chính thức bước sang ${toLabel}.`,
          ctaLabel: 'Tiếp tục cấp độ mới',
        }
      : event.kind === 'tier_up'
        ? {
            eyebrow: `TĂNG MỐC ĐIỂM · HSK ${event.hskLevel}`,
            title: 'Đạt mốc học tập mới!',
            subtitle: `Hoàn thành xuất sắc ${event.accuracyPercent}% bài kiểm tra và đạt ${toLabel}.`,
            ctaLabel: 'Tiếp tục học',
          }
        : {
            eyebrow: `KẾT QUẢ XUẤT SẮC · HSK ${event.hskLevel}`,
            title: 'Hoàn thành xuất sắc!',
            subtitle: `Trả lời chính xác ${event.accuracyPercent}% số câu hỏi — tiến độ học tập tiếp tục tăng vững vàng.`,
            ctaLabel: 'Tiếp tục học',
          }
    : null;

  return (
    <AnimatePresence>
      {event && copy && (
        <motion.div
          key={`${event.testType}-${event.correctCount}-${event.totalQuestions}-${event.toStage.stageIndex}`}
          role="dialog"
          aria-modal="true"
          aria-labelledby="exam-celebration-title"
          data-testid="exam-celebration-overlay"
          data-celebration-kind={event.kind}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReducedMotion ? 0.2 : 0.25, ease: 'easeOut' }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-[#2B2118]/65 backdrop-blur-sm flex items-center justify-center p-4 overflow-hidden"
        >
          <motion.div
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.9, y: 10 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
            transition={{
              duration: prefersReducedMotion ? 0.2 : 0.35,
              ease: [0.16, 1, 0.3, 1],
            }}
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-[336px] sm:max-w-md"
          >
            <ScrollCard className="p-5 sm:p-7 max-h-[84dvh] overflow-y-auto text-center space-y-4 sm:space-y-5 bg-white border border-[#EADFCC] shadow-2xl">
              <div className="mx-auto w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-[#E3F2DC] border border-[#C3DFBA] flex items-center justify-center text-[#1E5B3A]">
                {event.kind === 'major_realm' ? (
                  <Trophy className="w-7 h-7 sm:w-8 sm:h-8 text-[#C8282E]" />
                ) : (
                  <Award className="w-7 h-7 sm:w-8 sm:h-8" />
                )}
              </div>

              <div className="space-y-1 sm:space-y-1.5">
                <p className="text-[11px] sm:text-xs font-semibold tracking-wide text-[#1E5B3A]">
                  {copy.eyebrow}
                </p>
                <h2
                  id="exam-celebration-title"
                  className="font-serif-vn text-xl sm:text-2xl font-bold text-[#C8282E]"
                >
                  {copy.title}
                </h2>
                <p className="text-xs sm:text-sm text-[#6E5F51] leading-relaxed">
                  {copy.subtitle}
                </p>
              </div>

              <div className="grid grid-cols-2 divide-x divide-[#EADFCC] py-2 sm:py-2.5 border-y border-[#EADFCC]">
                <div className="px-2">
                  <p className="text-[11px] font-medium text-[#6E5F51]">Kết quả bài làm</p>
                  <p
                    data-testid="celebration-accuracy"
                    className="font-mono-num text-base sm:text-xl font-bold text-[#2B2118] mt-0.5"
                  >
                    {event.accuracyPercent}%{' '}
                    <span className="text-[11px] sm:text-xs font-semibold text-[#6E5F51]">
                      ({event.correctCount}/{event.totalQuestions})
                    </span>
                  </p>
                </div>
                <div className="px-2">
                  <p className="text-[11px] font-medium text-[#6E5F51]">Điểm nhận được</p>
                  <p className="font-mono-num text-base sm:text-xl font-bold text-[#1E5B3A] mt-0.5 inline-flex items-center gap-1">
                    <span>+{event.tuViGained}</span>
                    <Sparkles className="w-3.5 h-3.5 text-[#D4A13B]" />
                  </p>
                </div>
              </div>

              <div className="p-3 sm:p-4 rounded-xl bg-[#FFF9F0] border border-[#EADFCC] space-y-1.5 sm:space-y-2">
                {event.kind !== 'tuvi_boost' ? (
                  <>
                    <p className="text-[11px] sm:text-xs text-[#6E5F51]">{fromLabel} →</p>
                    <p className="font-serif-vn text-lg sm:text-xl font-bold text-[#2B2118]">
                      {toLabel}
                    </p>
                  </>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-[#2B2118]">{nextLabel}</span>
                      <span className="font-mono-num font-bold text-[#1E5B3A]">
                        {event.nextStatus.progressPercent}%
                      </span>
                    </div>
                    <QiProgressBar
                      percent={event.nextStatus.progressPercent}
                      heightClass="h-2"
                      nearBreakthrough={event.nextStatus.isNearBreakthrough}
                    />
                    <p className="text-[11px] text-[#6E5F51]">
                      {event.nextStatus.isBreakthroughBlockedByExam
                        ? `Đã đủ điểm · Vượt bài thi tổng hợp HSK ${event.nextStatus.missingExamLevel} để lên cấp mới`
                        : event.nextStatus.isMaxStage
                          ? 'Đã hoàn thành mốc cao nhất HSK 9 · 9/9'
                          : `Cần thêm ${event.nextStatus.tuViNeededForNext} điểm để đạt mốc kế tiếp`}
                    </p>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[42px] sm:min-h-[48px] px-4 sm:px-5 py-2.5 sm:py-3 rounded-xl bg-[#C8282E] text-white text-xs sm:text-sm font-bold hover:bg-[#A91E23] transition-colors cursor-pointer"
              >
                {copy.ctaLabel}
              </button>
            </ScrollCard>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
