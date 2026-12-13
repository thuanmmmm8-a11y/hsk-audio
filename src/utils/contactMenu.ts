export function isMobileContactDevice(params?: {
  userAgent?: string;
  maxTouchPoints?: number;
  viewportWidth?: number;
}): boolean {
  const ua =
    params?.userAgent ??
    (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  const maxTouchPoints =
    params?.maxTouchPoints ??
    (typeof navigator !== 'undefined' ? navigator.maxTouchPoints ?? 0 : 0);
  const viewportWidth =
    params?.viewportWidth ??
    (typeof window !== 'undefined' ? window.innerWidth : 1024);

  if (/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua)) {
    return true;
  }

  return maxTouchPoints > 0 && viewportWidth <= 768;
}

export async function copyContactPhoneText(
  phoneNumber: string,
  clipboardWrite?: (text: string) => Promise<void>,
): Promise<boolean> {
  if (clipboardWrite) {
    try {
      await clipboardWrite(phoneNumber);
      return true;
    } catch {
      return false;
    }
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(phoneNumber);
      return true;
    } catch {
      // Fall through to execCommand fallback (e.g. iframe Permissions-Policy)
    }
  }

  if (typeof document !== 'undefined') {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = phoneNumber;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      textarea.style.left = '-9999px';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      textarea.setSelectionRange(0, phoneNumber.length);
      const copied = document.execCommand('copy');
      document.body.removeChild(textarea);
      return copied;
    } catch {
      return false;
    }
  }

  return false;
}
