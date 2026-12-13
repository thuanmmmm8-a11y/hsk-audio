import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Flame, LogOut, Timer, Volume2, VolumeX } from 'lucide-react';
import type { CultivationStage } from '../config/cultivation';
import { getNeutralStageLabel } from '../utils/dashboard';
import { startMeditationSound } from '../utils/xianxiaAudio';

interface SeclusionOverlayProps {
  open: boolean;
  onClose: () => void;
  audioEnabled: boolean;
  onToggleAudio: () => void;
  currentStage: CultivationStage;
  stageLabel?: string;
  tuVi: number;
  streakCount: number;
}

const FOCUS_NOTES = [
  'Tập trung hoàn toàn trong ít phút giúp ghi nhớ mặt chữ và thanh điệu sâu hơn.',
  'Đọc nhẩm theo phát âm chuẩn và hình dung cấu trúc chữ Hán trước khi tiếp tục.',
  'Giữ nhịp thở đều, ôn kỹ từng từ để tối ưu trí nhớ dài hạn.',
];

function formatFocusTimer(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const SeclusionOverlay: React.FC<SeclusionOverlayProps> = ({
  open,
  onClose,
  audioEnabled,
  onToggleAudio,
  currentStage,
  stageLabel,
  tuVi,
  streakCount,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    if (!open) {
      setElapsedSeconds(0);
      return;
    }

    const timerId = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearInterval(timerId);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !audioEnabled) return;
    const stopSound = startMeditationSound(true);
    return () => {
      stopSound();
    };
  }, [open, audioEnabled]);

  const isInhaling = elapsedSeconds % 8 < 4;
  const note = FOCUS_NOTES[Math.floor(elapsedSeconds / 16) % FOCUS_NOTES.length];
  const resolvedStageLabel =
    stageLabel || getNeutralStageLabel(currentStage.majorIndex, currentStage.tierIndex, false);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="focus-mode-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Chế độ tập trung học tập"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReducedMotion ? 0.2 : 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#2B2118]/85 backdrop-blur-sm overflow-y-auto"
        >
          <motion.div
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 12 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: prefersReducedMotion ? 0.2 : 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-[336px] sm:max-w-lg rounded-2xl sm:rounded-3xl border border-[#EADFCC] bg-[#FFF9F0] px-4 py-5 sm:px-8 sm:py-9 max-h-[86dvh] overflow-y-auto text-center text-[#2B2118] shadow-2xl space-y-4 sm:space-y-6"
          >
            <div className="space-y-1 sm:space-y-1.5">
              <p className="font-hanzi text-lg sm:text-xl text-[#1E5B3A] tracking-widest">
                专注学习
              </p>
              <h2 className="font-serif-vn text-2xl sm:text-3xl font-bold text-[#2B2118]">
                Chế độ Tập trung
              </h2>
              <p className="text-xs sm:text-sm text-[#6E5F51]">
                Thư giãn mắt và tập trung ghi nhớ kiến thức tiếng Trung
              </p>
            </div>

            <div className="relative mx-auto w-32 h-32 sm:w-40 sm:h-40 flex items-center justify-center">
              <motion.div
                aria-hidden="true"
                animate={
                  prefersReducedMotion
                    ? undefined
                    : {
                        scale: [1, 1.1, 1],
                        opacity: [0.35, 0.7, 0.35],
                      }
                }
                transition={{
                  duration: 8,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }}
                className="absolute inset-2 rounded-full border border-[#1E5B3A]/40 bg-[#E3F2DC]/70"
              />

              <div className="relative z-10 w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-white border-2 border-[#1E5B3A] flex flex-col items-center justify-center shadow-sm">
                <Timer className="w-5 h-5 text-[#1E5B3A] mb-1" />
                <span className="font-mono-num text-lg sm:text-xl font-bold text-[#2B2118]">
                  {formatFocusTimer(elapsedSeconds)}
                </span>
              </div>
            </div>

            <div className="space-y-1.5 sm:space-y-2">
              <p className="text-[11px] sm:text-xs font-semibold tracking-wider uppercase text-[#1E5B3A]">
                {isInhaling ? 'Hít vào chậm rãi' : 'Thở ra nhẹ nhàng'}
              </p>
              <p className="text-xs sm:text-sm text-[#6E5F51] leading-relaxed px-1 sm:px-2">
                “{note}”
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:gap-2.5 text-left">
              <div className="p-2.5 sm:p-3 rounded-xl bg-white border border-[#EADFCC]">
                <p className="text-[11px] text-[#6E5F51]">Trình độ hiện tại</p>
                <p className="text-xs sm:text-sm font-semibold text-[#2B2118] truncate mt-0.5">
                  {resolvedStageLabel}
                </p>
              </div>
              <div className="p-2.5 sm:p-3 rounded-xl bg-white border border-[#EADFCC]">
                <p className="text-[11px] text-[#6E5F51] flex items-center gap-1">
                  <Flame className="w-3 h-3 text-[#C8282E]" />
                  <span>Chuỗi ngày · Điểm</span>
                </p>
                <p className="font-mono-num text-xs sm:text-sm font-semibold text-[#1E5B3A] mt-0.5">
                  {streakCount} ngày · {tuVi} điểm
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-2.5 pt-1">
              <button
                type="button"
                onClick={onToggleAudio}
                className={`min-h-[40px] sm:min-h-[44px] px-3.5 sm:px-4 py-2 rounded-xl border text-xs sm:text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  audioEnabled
                    ? 'bg-[#E3F2DC] border-[#1E5B3A] text-[#1E5B3A]'
                    : 'bg-white border-[#EADFCC] text-[#6E5F51] hover:text-[#2B2118]'
                }`}
              >
                {audioEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                <span>{audioEnabled ? 'Nhạc nền: Đang bật' : 'Nhạc nền: Đang tắt'}</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="flex-1 min-h-[40px] sm:min-h-[44px] px-4 sm:px-5 py-2 rounded-xl bg-[#C8282E] text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#A91E23] transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Thoát chế độ tập trung</span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
