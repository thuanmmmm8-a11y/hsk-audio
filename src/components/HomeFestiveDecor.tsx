import React from 'react';
import { ArrowRight } from 'lucide-react';

export const HollySprig: React.FC<{
  className?: string;
  flip?: boolean;
}> = ({ className = '', flip = false }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 64 52"
    className={`pointer-events-none select-none ${flip ? '-scale-x-100' : ''} ${className}`}
  >
    <path
      d="M10 12 C22 4, 34 8, 39 18 C28 23, 17 20, 10 12 Z"
      fill="#1E5B3A"
      stroke="#133D26"
      strokeWidth="1.4"
    />
    <path
      d="M8 29 C13 18, 25 17, 32 25 C25 35, 14 35, 8 29 Z"
      fill="#2C7A50"
      stroke="#133D26"
      strokeWidth="1.4"
    />
    <circle cx="24" cy="18" r="4.5" fill="#C8282E" stroke="#8C1A1E" strokeWidth="1" />
    <circle cx="31" cy="23" r="4" fill="#DF353B" stroke="#8C1A1E" strokeWidth="1" />
    <circle cx="23" cy="26" r="3.6" fill="#C8282E" stroke="#8C1A1E" strokeWidth="1" />
    <circle cx="22.8" cy="16.4" r="1.1" fill="#FFDADA" />
    <circle cx="29.8" cy="21.4" r="1" fill="#FFDADA" />
  </svg>
);

export const CandyCaneGlyph: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg aria-hidden="true" viewBox="0 0 40 40" className={className}>
    <path
      d="M27 33 V15 A7 7 0 0 0 13 15"
      fill="none"
      stroke="#FFFFFF"
      strokeWidth="6.5"
      strokeLinecap="round"
    />
    <path
      d="M27 33 V15 A7 7 0 0 0 13 15"
      fill="none"
      stroke="#C8282E"
      strokeWidth="6.5"
      strokeLinecap="round"
      strokeDasharray="4.5 4.5"
    />
    <path
      d="M27 33 V15 A7 7 0 0 0 13 15"
      fill="none"
      stroke="#8F1A1E"
      strokeWidth="0.9"
      strokeLinecap="round"
      opacity="0.35"
    />
  </svg>
);

export const SnowflakeGlyph: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
    <path d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M19.07 4.93L4.93 19.07" />
  </svg>
);

export const HomeSectionHeader: React.FC<{
  title: string;
  linkLabel?: string;
  onLinkClick?: () => void;
  rightAdornment?: React.ReactNode;
}> = ({ title, linkLabel, onLinkClick, rightAdornment }) => (
  <div className="flex flex-wrap items-center justify-between gap-3">
    <div className="flex items-center gap-2.5 min-w-0">
      <span aria-hidden="true" className="w-1.5 h-6 rounded-full bg-[#1E5B3A] shrink-0" />
      <h2 className="font-serif-vn text-lg sm:text-xl font-extrabold text-[#2B2118] truncate">
        {title}
      </h2>
    </div>
    <div className="flex items-center gap-2.5 shrink-0">
      {rightAdornment}
      {linkLabel && onLinkClick && (
        <button
          type="button"
          onClick={onLinkClick}
          className="text-xs sm:text-sm font-extrabold text-[#C8282E] hover:text-[#A91E23] underline underline-offset-4 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>{linkLabel}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  </div>
);

export const SpotlightVisualSvg: React.FC<{
  kind: 'heart' | 'book' | 'tea' | 'sun';
}> = ({ kind }) => {
  if (kind === 'book') {
    return (
      <svg aria-hidden="true" viewBox="0 0 64 64" className="w-12 h-12">
        <rect x="10" y="14" width="44" height="36" rx="7" fill="#E3F2DC" stroke="#1E5B3A" strokeWidth="2.4" />
        <path d="M32 14v36" stroke="#1E5B3A" strokeWidth="2.4" />
        <path d="M16 24h10M16 32h10M38 24h10M38 32h10" stroke="#C8282E" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === 'tea') {
    return (
      <svg aria-hidden="true" viewBox="0 0 64 64" className="w-12 h-12">
        <path d="M16 28h26v13a11 11 0 0 1-11 11h-4a11 11 0 0 1-11-11V28Z" fill="#FFF4D6" stroke="#1E5B3A" strokeWidth="2.4" />
        <path d="M42 31h4a5 5 0 0 1 0 10h-4" fill="none" stroke="#1E5B3A" strokeWidth="2.4" />
        <path d="M24 18c0-3 3-4 2-7M33 18c0-3 3-4 2-7" fill="none" stroke="#C8282E" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === 'sun') {
    return (
      <svg aria-hidden="true" viewBox="0 0 64 64" className="w-12 h-12">
        <circle cx="32" cy="32" r="13" fill="#F6C453" stroke="#C8282E" strokeWidth="2.2" />
        <path d="M32 9v6M32 49v6M9 32h6M49 32h6M16 16l4 4M44 44l4 4M48 16l-4 4M20 44l-4 4" stroke="#C8282E" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 64 64" className="w-12 h-12 drop-shadow-xs">
      <path
        d="M32 53 C32 53 10 39 10 23.5 C10 16 16 11 22.5 11 C27 11 30.2 13.5 32 16.5 C33.8 13.5 37 11 41.5 11 C48 11 54 16 54 23.5 C54 39 32 53 32 53 Z"
        fill="#C8282E"
        stroke="#8F1A1E"
        strokeWidth="2.2"
      />
      <path d="M18 21 C18 18 20.5 16 23 16" stroke="#FFD6D6" strokeWidth="2.4" strokeLinecap="round" fill="none" />
    </svg>
  );
};
