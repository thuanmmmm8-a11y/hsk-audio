import type { UserProfile, UserRole } from '../types/hsk';

export const ADMIN_ACCOUNT_EMAIL = 'thuanmmmm8@gmail.com';
export const ADMIN_ACCOUNT_EMAILS = [
  'thuanmmmm8@gmail.com',
  'kieugiang11042006@gmail.com',
] as const;
export const LOGIN_WELCOME_MESSAGE = '你好, 祝你学习愉快！';

export function normalizeAccountEmail(email?: string | null): string {
  return (email ?? '').trim().toLowerCase();
}

export function isAdminAccountEmail(email?: string | null): boolean {
  const normalized = normalizeAccountEmail(email);
  return (ADMIN_ACCOUNT_EMAILS as readonly string[]).includes(normalized);
}

export function resolveAccountRole(
  email: string | null | undefined,
  emailVerified: boolean,
): UserRole {
  if (emailVerified && isAdminAccountEmail(email)) {
    return 'admin';
  }
  return 'hocvien';
}

export function canEnterCultivationApp(
  profile: Pick<UserProfile, 'uid'> | null | undefined,
  needsEmailVerification: boolean,
): boolean {
  return Boolean(profile && !needsEmailVerification);
}

export function canAccessAdminStudio(
  profile: Pick<UserProfile, 'email' | 'role'> | null | undefined,
  needsEmailVerification: boolean,
): boolean {
  return Boolean(
    profile &&
      !needsEmailVerification &&
      profile.role === 'admin' &&
      isAdminAccountEmail(profile.email),
  );
}
