import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { GraduationCap, LogIn, LogOut, Mail, RefreshCw, Sparkles } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import type { UserProfile } from '../types/hsk';
import { ScrollCard } from './XianxiaDecor';

interface AuthGateViewProps {
  profile: UserProfile | null;
  needsEmailVerification: boolean;
  onVerificationReload: () => Promise<void>;
}

export const AuthGateView: React.FC<AuthGateViewProps> = ({
  profile,
  needsEmailVerification,
  onVerificationReload,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const mapAuthError = (err: unknown): string => {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/operation-not-allowed') {
      return 'Đăng nhập Email/Mật khẩu chưa được bật trong Firebase Console. Bạn có thể dùng nút "Đăng nhập nhanh bằng Google" bên trên.';
    }
    if (
      code === 'auth/invalid-credential' ||
      code === 'auth/wrong-password' ||
      code === 'auth/user-not-found'
    ) {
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
      } else {
        const cleanName = displayName.trim() || cleanEmail.split('@')[0];
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        await updateProfile(cred.user, { displayName: cleanName });
        await sendEmailVerification(cred.user);
        setInfoMsg(
          'Tài khoản đã được tạo. Vui lòng kiểm tra hộp thư để xác minh email rồi nhấn "Tôi đã xác minh · Kiểm tra lại".',
        );
      }
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleResendVerification = async () => {
    if (!auth.currentUser) return;
    setErrorMsg('');
    setInfoMsg('');
    setBusy(true);
    try {
      await sendEmailVerification(auth.currentUser);
      setInfoMsg('Đã gửi lại email xác minh. Vui lòng kiểm tra hộp thư của bạn.');
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleCheckVerified = async () => {
    setErrorMsg('');
    setInfoMsg('');
    setBusy(true);
    try {
      await onVerificationReload();
      if (auth.currentUser && !auth.currentUser.emailVerified) {
        setInfoMsg('Email vẫn chưa được xác minh. Vui lòng mở liên kết trong hộp thư rồi thử lại.');
      }
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    setBusy(true);
    setErrorMsg('');
    setInfoMsg('');
    try {
      await signOut(auth);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      data-testid="auth-gate-view"
      className="relative z-10 min-h-screen flex items-center justify-center px-4 py-8"
    >
      <ScrollCard className="w-full max-w-md bg-white border border-[#EADFCC] p-5 sm:p-7 space-y-5 shadow-[0_20px_50px_-16px_rgba(40,30,15,0.16)]">
        {/* Clean academic HSK header */}
        <div className="text-center space-y-2.5">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-[#C8282E] text-white flex items-center justify-center shadow-sm">
            <GraduationCap className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#1E5B3A] flex items-center justify-center gap-1.5">
              <span>Hệ thống học tiếng Trung</span>
              <span aria-hidden="true">·</span>
              <span>HSK 1–9</span>
            </p>
            <h1 className="font-serif-vn text-2xl font-bold text-[#2B2118]">
              Hán Ngữ HSK 3.0
            </h1>
            <p className="text-xs sm:text-sm text-[#6E5F51] leading-relaxed">
              {profile && needsEmailVerification
                ? 'Tài khoản của bạn cần xác minh email trước khi vào học tập.'
                : 'Đăng nhập để đồng bộ điểm tích lũy, lịch ôn SRS và tiến độ HSK 1–9.'}
            </p>
          </div>
        </div>

        {profile && needsEmailVerification ? (
          <div className="space-y-3 pt-2 border-t border-[#EADFCC]/40">
            <div className="p-3.5 rounded-xl bg-[#f7e7bf] border border-[#EADFCC] text-xs text-[#3d3024] space-y-1.5">
              <p className="font-semibold text-[#2B2118]">
                Email chưa xác minh ({profile.email || profile.displayName})
              </p>
              <p>
                Vui lòng nhấn vào liên kết xác minh đã gửi tới email của bạn, sau đó bấm nút kiểm tra bên dưới.
              </p>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-[#FCE8EC] border border-[#C8282E]/50 text-xs text-[#7A191D]">
                {errorMsg}
              </div>
            )}
            {infoMsg && (
              <div className="p-3 rounded-xl bg-[#dceee7] border border-[#3f8f7a] text-xs text-[#102b24]">
                {infoMsg}
              </div>
            )}

            <button
              type="button"
              disabled={busy}
              onClick={handleCheckVerified}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#C8282E] border border-[#EADFCC]/65 text-[#FFFFFF] font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#A91E23] transition-colors disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Tôi đã xác minh · Kiểm tra lại</span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={handleResendVerification}
                className="min-h-[44px] px-3 py-2 rounded-xl border border-[#EADFCC]/75 bg-[#FFF9F0] text-[#2B2118] text-xs font-semibold hover:bg-[#EADFCC] transition-colors cursor-pointer"
              >
                Gửi lại email
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleLogout}
                className="min-h-[44px] px-3 py-2 rounded-xl border border-[#EADFCC]/75 bg-[#FFF9F0] text-[#2B2118] text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#EADFCC] transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Đăng xuất</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4 pt-2 border-t border-[#EADFCC]/40">
            <button
              type="button"
              disabled={busy}
              onClick={handleGoogleSignIn}
              className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#C8282E] border border-[#EADFCC]/70 text-[#FFFFFF] font-semibold text-sm flex items-center justify-center gap-2.5 hover:bg-[#A91E23] transition-colors disabled:opacity-60 shadow-sm cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>Đăng nhập nhanh bằng Google</span>
            </button>

            <div className="relative flex items-center py-0.5">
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
                  setInfoMsg('');
                }}
                className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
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
                  setInfoMsg('');
                }}
                className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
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
                  <label htmlFor="gate-auth-name" className="block text-xs font-medium text-[#3d3024] mb-1">
                    Tên hiển thị
                  </label>
                  <input
                    id="gate-auth-name"
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Ví dụ: Thanh Mai"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#EADFCC]/70 bg-[#FFF9F0] text-[#2B2118] text-sm focus:outline-none focus:ring-2 focus:ring-[#C8282E]/30 focus:border-[#C8282E]"
                  />
                </div>
              )}

              <div>
                <label htmlFor="gate-auth-email" className="block text-xs font-medium text-[#3d3024] mb-1">
                  Địa chỉ Email
                </label>
                <input
                  id="gate-auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ten@example.com"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#EADFCC]/70 bg-[#FFF9F0] text-[#2B2118] text-sm focus:outline-none focus:ring-2 focus:ring-[#C8282E]/30 focus:border-[#C8282E]"
                />
              </div>

              <div>
                <label htmlFor="gate-auth-password" className="block text-xs font-medium text-[#3d3024] mb-1">
                  Mật khẩu
                </label>
                <input
                  id="gate-auth-password"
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
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#2B2118] border border-[#EADFCC]/60 text-[#FFFFFF] font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#33271e] transition-colors disabled:opacity-60 cursor-pointer"
              >
                <Mail className="w-4 h-4" />
                <span>{mode === 'login' ? 'Đăng nhập để học' : 'Đăng ký tài khoản'}</span>
              </button>
            </form>

            <p className="text-[11px] text-center text-[#6E5F51] flex items-center justify-center gap-1.5 pt-1">
              <Sparkles className="w-3.5 h-3.5 text-[#1E5B3A] shrink-0" />
              <span>Điểm học tập, lịch ôn SRS và kết quả kiểm tra được lưu riêng theo tài khoản.</span>
            </p>
          </div>
        )}
      </ScrollCard>
    </div>
  );
};
