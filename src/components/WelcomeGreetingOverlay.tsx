import React, { useEffect } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { GraduationCap } from 'lucide-react';
import { LOGIN_WELCOME_MESSAGE } from '../config/auth';
import { ScrollCard } from './XianxiaDecor';

interface WelcomeGreetingOverlayProps {
  displayName: string;
  sealChar?: string;
  realmLabel: string;
  onContinue: () => void;
}

export const WelcomeGreetingOverlay: React.FC<WelcomeGreetingOverlayProps> = ({
  displayName,
  realmLabel,
  onContinue,
}) => {
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      onContinue();
    }, 2400);
    return () => window.clearTimeout(timer);
  }, [onContinue]);

  return (
    <div
      data-testid="login-welcome-screen"
      role="status"
      aria-live="polite"
      className="relative z-10 min-h-screen flex items-center justify-center px-4 py-8 overflow-hidden"
    >
      <motion.div
        initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 10 }}
        animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: prefersReducedMotion ? 0.2 : 0.4, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-[336px] sm:max-w-md"
      >
        <ScrollCard className="bg-white border border-[#EADFCC] p-5 sm:p-8 text-center space-y-4 sm:space-y-5 shadow-[0_24px_60px_-14px_rgba(40,30,15,0.18)]">
          <div className="mx-auto w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-[#C8282E] text-white flex items-center justify-center shadow-sm">
            <GraduationCap className="w-7 h-7 sm:w-8 sm:h-8" />
          </div>

          <div className="space-y-1.5 sm:space-y-2">
            <p className="text-[11px] sm:text-xs font-semibold text-[#1E5B3A]">
              Hồ sơ học tập · {realmLabel}
            </p>
            <h1
              data-testid="login-welcome-greeting"
              className="font-hanzi text-2xl sm:text-4xl font-bold text-[#C8282E] tracking-wide leading-snug"
            >
              {LOGIN_WELCOME_MESSAGE}
            </h1>
            <p className="text-xs sm:text-sm text-[#6E5F51]">
              Chào mừng <span className="font-semibold text-[#2B2118]">{displayName}</span> — chúc bạn một buổi học hiệu quả!
            </p>
          </div>

          <button
            type="button"
            onClick={onContinue}
            className="w-full min-h-[42px] sm:min-h-[48px] px-4 sm:px-5 py-2.5 sm:py-3 rounded-xl bg-[#C8282E] text-white text-xs sm:text-sm font-bold hover:bg-[#A91E23] transition-colors cursor-pointer"
          >
            Vào bảng điều khiển
          </button>
        </ScrollCard>
      </motion.div>
    </div>
  );
};
