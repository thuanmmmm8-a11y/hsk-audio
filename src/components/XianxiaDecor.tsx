import React from 'react';
import { Award, Sparkles } from 'lucide-react';
import type { BreakthroughEvent } from '../config/cultivation';
import { getNeutralStageLabel } from '../utils/dashboard';

/**
 * Phông nền kem ấm sáng (#FFF9F0) dịu mắt, dễ đọc lâu dài.
 */
const SNOWFLAKE_SPECS = [
  { left: '4%', size: 6, duration: '13s', delay: '0s', opacity: 0.75 },
  { left: '11%', size: 8, duration: '17s', delay: '-4s', opacity: 0.65 },
  { left: '18%', size: 5, duration: '14s', delay: '-9s', opacity: 0.7 },
  { left: '26%', size: 9, duration: '19s', delay: '-2s', opacity: 0.6 },
  { left: '34%', size: 6, duration: '15s', delay: '-7s', opacity: 0.8 },
  { left: '42%', size: 7, duration: '16s', delay: '-11s', opacity: 0.65 },
  { left: '51%', size: 5, duration: '12s', delay: '-3s', opacity: 0.75 },
  { left: '59%', size: 8, duration: '18s', delay: '-8s', opacity: 0.6 },
  { left: '67%', size: 6, duration: '14s', delay: '-5s', opacity: 0.78 },
  { left: '75%', size: 9, duration: '20s', delay: '-12s', opacity: 0.62 },
  { left: '83%', size: 6, duration: '15s', delay: '-1s', opacity: 0.72 },
  { left: '91%', size: 7, duration: '16s', delay: '-6s', opacity: 0.68 },
  { left: '96%', size: 5, duration: '13s', delay: '-10s', opacity: 0.7 },
];

export const XianxiaBackdrop: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-[#FFF9F0]"
    >
      <div className="absolute -top-40 -left-40 w-[520px] h-[520px] rounded-full bg-[#FFF0D6]/65 blur-3xl" />
      <div className="absolute top-1/3 -right-32 w-[460px] h-[460px] rounded-full bg-[#E3F2DC]/55 blur-3xl" />
      {SNOWFLAKE_SPECS.map((flake, idx) => (
        <span
          key={idx}
          className="snow-flake"
          style={{
            left: flake.left,
            width: `${flake.size}px`,
            height: `${flake.size}px`,
            opacity: flake.opacity,
            animationDuration: flake.duration,
            animationDelay: flake.delay,
          }}
        />
      ))}
    </div>
  );
};

/**
 * Huy hiệu vuông đỏ gọn gàng gắn cạnh tiêu đề.
 */
export const VermilionSeal: React.FC<{
  char?: string;
  size?: 'sm' | 'md' | 'lg';
}> = ({ char = '中', size = 'md' }) => {
  const sizeClass =
    size === 'sm'
      ? 'w-7 h-7 text-sm rounded-lg'
      : size === 'lg'
        ? 'w-11 h-11 text-xl rounded-xl'
        : 'w-8 h-8 text-base rounded-lg';

  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center shrink-0 bg-[#C8282E] text-white font-semibold select-none shadow-xs ${sizeClass}`}
    >
      {char}
    </span>
  );
};

/**
 * Thẻ nội dung sáng sạch (#FFFFFF) viền mảnh ấm (#EADFCC).
 */
const OUTER_CLASS_RE =
  /^(?:bg-|border|ring|shadow|rounded|max-w-|w-|min-w-|mx-|my-|mt-|mb-|ml-|mr-|m-|col-|row-|self-|justify-self-|overflow|xianxia-|animate-|transition|card-)/;

export const ScrollCard: React.FC<
  React.HTMLAttributes<HTMLDivElement> & {
    children: React.ReactNode;
    className?: string;
    ornament?: boolean;
  }
> = ({ children, className = '', ...rest }) => {
  const tokens = className.split(/\s+/).filter(Boolean);
  const outerTokens: string[] = [];
  const innerTokens: string[] = [];

  for (const token of tokens) {
    const bare = token.replace(/^(?:[a-z0-9-]+:)+/, '');
    if (OUTER_CLASS_RE.test(bare)) {
      outerTokens.push(token);
    } else {
      innerTokens.push(token);
    }
  }

  const hasCustomBg = outerTokens.some((t) =>
    t.replace(/^(?:[a-z0-9-]+:)+/, '').startsWith('bg-'),
  );
  const baseBg = hasCustomBg ? '' : 'bg-white';

  return (
    <div
      {...rest}
      className={`relative ${baseBg} text-[#2B2118] border border-[#EADFCC] rounded-3xl shadow-[0_8px_28px_-12px_rgba(43,33,24,0.08)] ${outerTokens.join(' ')}`}
    >
      <div className={`relative z-10 ${innerTokens.join(' ')}`}>{children}</div>
    </div>
  );
};

/**
 * Thanh tiến độ học tập (Pine green #1E5B3A / Festive red #C8282E).
 */
export const QiProgressBar: React.FC<{
  percent: number;
  heightClass?: string;
  variant?: 'jade' | 'crimson';
  nearBreakthrough?: boolean;
}> = ({ percent, heightClass = 'h-2', variant = 'jade', nearBreakthrough = false }) => {
  const clamped = Math.min(100, Math.max(0, percent));
  const fillClass = nearBreakthrough
    ? 'bg-gradient-to-r from-[#1E5B3A] to-[#F6C453]'
    : variant === 'crimson'
      ? 'bg-[#C8282E]'
      : 'bg-[#1E5B3A]';

  return (
    <div
      data-near-breakthrough={nearBreakthrough ? 'true' : 'false'}
      className="relative flex items-center"
    >
      <div
        className={`relative z-10 w-full flex-1 ${heightClass} bg-[#F5ECDC] rounded-full overflow-hidden border ${
          nearBreakthrough
            ? 'border-[#F6C453]'
            : 'border-[#EADFCC]'
        }`}
      >
        <div
          className={`h-full rounded-full transition-all duration-500 ${fillClass}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
};

export interface TuViBurstItem {
  id: number;
  amount: number;
  label?: string;
}

/**
 * Hiệu ứng "+X điểm" bay lên kèm banner chuỗi trả lời đúng.
 */
export const TuViBurstOverlay: React.FC<{
  bursts: TuViBurstItem[];
  comboCount: number;
}> = ({ bursts, comboCount }) => {
  if (bursts.length === 0 && comboCount < 3) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-16 z-40 flex flex-col items-center gap-2 px-4"
    >
      {comboCount >= 3 && (
        <div className="px-4 py-1.5 rounded-full bg-[#2B2118]/95 border border-[#F6C453] text-[#FFF9F0] shadow-lg flex items-center gap-2 text-xs sm:text-sm font-bold">
          <Sparkles className="w-4 h-4 text-[#F6C453]" />
          <span>Chuỗi trả lời đúng x{comboCount}!</span>
        </div>
      )}

      {bursts.map((b) => (
        <div
          key={b.id}
          className="xianxia-float-tuvi relative flex items-center justify-center px-4 py-1.5 rounded-full bg-white border border-[#C3DFBA] text-[#2B2118] shadow-lg"
        >
          <span className="font-mono-num font-bold text-sm text-[#1E5B3A]">
            +{b.amount} điểm
          </span>
          {b.label && (
            <span className="ml-1.5 text-xs font-medium text-[#6E5F51]">{b.label}</span>
          )}
        </div>
      ))}
    </div>
  );
};

/**
 * Popup thông báo thăng bậc HSK khi đạt mốc điểm hoặc vượt cấp mới.
 */
export const BreakthroughModal: React.FC<{
  event: BreakthroughEvent | null;
  onClose: () => void;
}> = ({ event, onClose }) => {
  if (!event) return null;

  const fromLabel = getNeutralStageLabel(
    event.fromStage.majorIndex,
    event.fromStage.tierIndex,
    event.isMajorBreakthrough && event.fromStage.tierIndex === 9,
  );
  const toLabel = getNeutralStageLabel(event.toStage.majorIndex, event.toStage.tierIndex, false);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Thăng bậc HSK"
      className="fixed inset-0 z-50 bg-[#2B2118]/55 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="relative w-full max-w-[336px] sm:max-w-md bg-white text-[#2B2118] border border-[#EADFCC] rounded-3xl p-5 sm:p-7 text-center space-y-4 sm:space-y-5 max-h-[84dvh] sm:max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="mx-auto w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-[#E3F2DC] border border-[#C3DFBA] flex items-center justify-center text-[#1E5B3A]">
          <Award className="w-7 h-7 sm:w-8 sm:h-8" />
        </div>

        <div className="space-y-1.5 sm:space-y-2">
          <p className="text-[11px] sm:text-xs font-semibold tracking-wider text-[#1E5B3A] uppercase">
            {event.isMajorBreakthrough ? 'HOÀN THÀNH CẤP ĐỘ MỚI' : 'ĐẠT MỐC HỌC TẬP MỚI'}
          </p>
          <h2 className="font-serif-vn text-2xl sm:text-3xl font-bold text-[#C8282E]">
            Thăng bậc HSK!
          </h2>
          <p className="text-xs sm:text-sm text-[#6E5F51]">
            Chúc mừng bạn đã tích lũy đủ điểm và đạt mốc tiến độ mới:
          </p>
        </div>

        <div className="p-3 sm:p-4 rounded-2xl bg-[#FFF9F0] border border-[#EADFCC] space-y-1">
          <p className="text-[11px] sm:text-xs text-[#6E5F51]">{fromLabel} →</p>
          <p className="font-serif-vn text-lg sm:text-xl font-bold text-[#2B2118]">{toLabel}</p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[42px] sm:min-h-[48px] px-4 sm:px-5 py-2.5 sm:py-3 rounded-full bg-[#C8282E] text-white text-xs sm:text-sm font-bold hover:bg-[#A91E23] transition-colors cursor-pointer"
        >
          Tiếp tục học
        </button>
      </div>
    </div>
  );
};
