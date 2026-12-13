import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { LogIn, LogOut, Mail, ShieldCheck, User as UserIcon, X } from 'lucide-react';
import { canAccessAdminStudio } from '../config/auth';
import { getCultivationStatus, resolveHighestRealmIndex } from '../config/cultivation';
import { auth, googleProvider } from '../lib/firebase';
import type { TestResult, UserProfile } from '../types/hsk';
import { HonorTitleBadge } from './HonorTitleBadge';
import { ScrollCard } from './XianxiaDecor';
import { getNeutralStageLabel } from '../utils/dashboard';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfile | null;
  needsEmailVerification: boolean;
  testResults?: TestResult[];
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  profile,
  needsEmailVerification,
  testResults = [],
}) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  if (!isOpen) return null;

  const mapAuthError = (err: unknown): string => {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/operation-not-allowed') {
      return 'Đăng nhập Email/Mật khẩu chưa được bật trong Firebase Console (Authentication → Sign-in method → Email/Password). Bạn có thể dùng nút "Đăng nhập bằng Google" bên trên.';
    }
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      return 'Email hoặc mật khẩu chưa chính xác.';
    }
    if (code === 'auth/email-already-in-use') {
      return 'Email này đã được đăng ký. Vui lòng chuyển sang tab Đăng nhập.';
    }
    if (code === 'auth/weak-password') {
      return 'Mật khẩu cần tối thiểu 6 ký tự.';
    }
    if (code === 'auth/popup-closed-by-user') {
      return 'Bạn đã đóng cửa sổ đăng nhập Google.';
    }
    if (code === 'auth/unauthorized-domain') {
      return 'Tên miền hiện tại chưa được cấp phép trong Firebase Auth Authorized Domains.';
    }
    return err instanceof Error ? err.message : 'Đăng nhập không thành công.';
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    setInfoMsg('');
    setBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
      onClose();
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setErrorMsg('Vui lòng nhập đầy đủ email và mật khẩu.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'login') {
        await signInWithEmailAndPassword(auth, cleanEmail, password);
        onClose();
      } else {
        const cleanName = displayName.trim() || cleanEmail.split('@')[0];
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        await updateProfile(cred.user, { displayName: cleanName });
        await sendEmailVerification(cred.user);
        setInfoMsg('Tài khoản đã được tạo. Vui lòng kiểm tra hộp thư để xác minh email trước khi đồng bộ lên đám mây.');
      }
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    setBusy(true);
    try {
      await signOut(auth);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const realmInfo = profile ? getCultivationStatus(profile.tuVi, testResults) : null;
  const highestRealmIndex = profile
    ? resolveHighestRealmIndex(profile.highestRealmIndex, realmInfo?.currentStage.majorIndex)
    : 1;
  const isStrictAdmin = canAccessAdminStudio(profile, needsEmailVerification);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#070d0d]/58 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Hồ sơ học tập"
    >
      <ScrollCard className="w-full max-w-[336px] sm:max-w-md bg-white text-[#2B2118] rounded-2xl border border-[#EADFCC] p-4 sm:p-6 max-h-[82dvh] sm:max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="flex items-center justify-between gap-3 pb-3 sm:pb-4 border-b border-[#EADFCC]">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#C8282E] text-white flex items-center justify-center shrink-0">
              <UserIcon className="w-4 h-4" />
            </div>
            <h2 className="font-serif-vn text-base sm:text-lg font-bold text-[#2B2118] truncate">
              {profile ? 'Hồ sơ tài khoản' : 'Đăng nhập & Lưu tiến độ'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ tài khoản"
            className="min-h-[40px] min-w-[40px] sm:min-h-[44px] sm:min-w-[44px] flex items-center justify-center rounded-xl text-[#6E5F51] hover:bg-[#EADFCC] hover:text-[#2B2118] transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {profile ? (
          <div className="pt-3.5 sm:pt-5 space-y-3.5 sm:space-y-5">
            <div className="flex items-center gap-3 p-3 sm:p-4 rounded-xl bg-[#FFF9F0] border border-[#EADFCC]/60">
              <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-[#C8282E]/12 text-[#C8282E] flex items-center justify-center shrink-0">
                {isStrictAdmin ? (
                  <ShieldCheck className="w-4 h-4 sm:w-5 sm:h-5" />
                ) : (
                  <UserIcon className="w-4 h-4 sm:w-5 sm:h-5" />
                )}
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <p className="font-serif-vn text-sm sm:text-base font-bold text-[#2B2118] truncate">
                  {profile.displayName}
                </p>
                <HonorTitleBadge
                  highestRealmIndex={highestRealmIndex}
                  showRealmLabel
                  dataTestId="profile-honor-title"
                />
                <p className="text-[11px] sm:text-xs text-[#6E5F51] truncate">
                  {profile.email || 'Tài khoản đã xác thực'} ·{' '}
                  <span className="font-semibold text-[#2B2118]">
                    {isStrictAdmin ? 'Quản trị viên (Admin)' : 'Học viên'}
                  </span>
                </p>
                {realmInfo && (
                  <p className="text-[11px] sm:text-xs font-medium text-[#1E5B3A]">
                    {getNeutralStageLabel(
                      realmInfo.currentStage.majorIndex,
                      realmInfo.currentStage.tierIndex,
                      realmInfo.isAtRealmPeak,
                    )}{' '}
                    · {profile.tuVi} điểm
                  </p>
                )}
              </div>
            </div>

            {needsEmailVerification && (
              <div className="p-3 rounded-xl bg-[#FFF3E0] border border-[#E6C596] text-xs text-[#4a3b2c] space-y-1.5">
                <p className="font-semibold text-[#2B2118]">Email chưa được xác minh</p>
                <p>
                  Để bảo mật dữ liệu trên Firestore, bạn cần xác minh email hoặc đăng nhập bằng Google để đồng bộ điểm và tiến độ.
                </p>
              </div>
            )}

            <button
              type="button"
              disabled={busy}
              onClick={handleLogout}
              className="w-full min-h-[40px] sm:min-h-[44px] px-4 py-2 sm:py-2.5 rounded-xl border border-[#EADFCC] bg-[#FFF9F0] text-[#2B2118] font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 hover:bg-[#F2E9D6] transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Đăng xuất</span>
            </button>
          </div>
        ) : (
          <div className="pt-3.5 sm:pt-5 space-y-3.5 sm:space-y-5">
            <p className="text-xs sm:text-sm text-[#6E5F51] leading-relaxed">
              Đăng nhập để lưu điểm tích lũy, cấp độ HSK, lịch ôn SRS, Sổ từ sai và chuỗi ngày học trên mọi thiết bị.
            </p>

            <button
              type="button"
              disabled={busy}
              onClick={handleGoogleSignIn}
              className="w-full min-h-[42px] sm:min-h-[48px] px-4 py-2.5 sm:py-3 rounded-xl bg-[#C8282E] border border-[#EADFCC]/65 text-[#FFF3E0] font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 hover:bg-[#A91E23] transition-colors disabled:opacity-60"
            >
              <LogIn className="w-4 h-4" />
              <span>Đăng nhập nhanh bằng Google</span>
            </button>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-[#EADFCC]/45" />
              <span className="px-3 text-xs text-[#6b5640]">hoặc dùng Email</span>
              <div className="flex-grow border-t border-[#EADFCC]/45" />
            </div>

            <div className="grid grid-cols-2 gap-1 p-1 bg-[#EADFCC] border border-[#EADFCC]/50 rounded-xl">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setErrorMsg('');
                }}
                className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
                  mode === 'login'
                    ? 'bg-[#FFF9F0] text-[#2B2118] shadow-sm'
                    : 'text-[#6E5F51] hover:text-[#2B2118]'
                }`}
              >
                Đăng nhập Email
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setErrorMsg('');
                }}
                className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
                  mode === 'register'
                    ? 'bg-[#FFF9F0] text-[#2B2118] shadow-sm'
                    : 'text-[#6E5F51] hover:text-[#2B2118]'
                }`}
              >
                Tạo tài khoản mới
              </button>
            </div>

            <form onSubmit={handleEmailSubmit} className="space-y-3">
              {mode === 'register' && (
                <div>
                  <label htmlFor="auth-name" className="block text-xs font-medium text-[#3d3024] mb-1">
                    Tên hiển thị
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Ví dụ: Thanh Mai"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#EADFCC]/70 bg-[#FFF9F0] text-[#2B2118] text-sm focus:outline-none focus:ring-2 focus:ring-[#C8282E]/30 focus:border-[#C8282E]"
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-xs font-medium text-[#3d3024] mb-1">
                  Địa chỉ Email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ten@example.com"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#EADFCC]/70 bg-[#FFF9F0] text-[#2B2118] text-sm focus:outline-none focus:ring-2 focus:ring-[#C8282E]/30 focus:border-[#C8282E]"
                />
              </div>

              <div>
                <label htmlFor="auth-password" className="block text-xs font-medium text-[#3d3024] mb-1">
                  Mật khẩu
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Tối thiểu 6 ký tự"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#EADFCC]/70 bg-[#FFF9F0] text-[#2B2118] text-sm focus:outline-none focus:ring-2 focus:ring-[#C8282E]/30 focus:border-[#C8282E]"
                />
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-[#FCE8EC] border border-[#C8282E]/50 text-xs text-[#7A191D] leading-relaxed">
                  {errorMsg}
                </div>
              )}

              {infoMsg && (
                <div className="p-3 rounded-xl bg-[#dceee7] border border-[#3f8f7a] text-xs text-[#102b24] leading-relaxed">
                  {infoMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#2B2118] border border-[#EADFCC]/60 text-[#FFF3E0] font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#33271e] transition-colors disabled:opacity-60"
              >
                <Mail className="w-4 h-4" />
                <span>{mode === 'login' ? 'Đăng nhập' : 'Đăng ký tài khoản'}</span>
              </button>
            </form>
          </div>
        )}
      </ScrollCard>
    </div>
  );
};
