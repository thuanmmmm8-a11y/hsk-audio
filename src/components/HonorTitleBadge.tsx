import React from 'react';
import { type RealmHonorTitle } from '../config/cultivation';
import { getNeutralTitleInfo } from '../utils/dashboard';

interface HonorTitleBadgeProps {
  highestRealmIndex?: number | null;
  currentMajorIndex?: number | null;
  showRealmLabel?: boolean;
  dataTestId?: string;
}

const TONE_STYLES: Record<
  RealmHonorTitle['tone'],
  { stamp: string; text: string }
> = {
  emerald: {
    stamp: 'bg-[#1E5B3A] text-white border-[#C3DFBA]',
    text: 'text-[#1E5B3A]',
  },
  azure: {
    stamp: 'bg-[#1f4e68] text-white border-[#B9D3E0]',
    text: 'text-[#194259]',
  },
  amber: {
    stamp: 'bg-[#8E5B24] text-white border-[#E6C596]',
    text: 'text-[#6b440c]',
  },
  crimson: {
    stamp: 'bg-[#C8282E] text-white border-[#E5B8B8]',
    text: 'text-[#A91E23]',
  },
  imperial: {
    stamp: 'bg-[#C8282E] text-[#FFF3E0] border-[#D4A13B]',
    text: 'text-[#A91E23]',
  },
};

export const HonorTitleBadge: React.FC<HonorTitleBadgeProps> = ({
  highestRealmIndex,
  currentMajorIndex,
  showRealmLabel = false,
  dataTestId,
}) => {
  const info = getNeutralTitleInfo(highestRealmIndex, currentMajorIndex);
  const style = TONE_STYLES[info.tone];

  return (
    <div
      data-testid={dataTestId}
      className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs leading-snug"
    >
      <div className="inline-flex items-center gap-1.5 min-w-0">
        <span
          aria-hidden="true"
          className={`px-1.5 h-5 rounded-md border flex items-center justify-center font-mono-num text-[10px] font-bold shrink-0 ${style.stamp}`}
        >
          {info.badgeCode}
        </span>
        <span className={`font-semibold ${style.text}`}>
          {info.title}
        </span>
      </div>
      {showRealmLabel && (
        <span className="text-[11px] text-[#6E5F51]">
          (Cấp cao nhất: {info.levelLabel})
        </span>
      )}
    </div>
  );
};
