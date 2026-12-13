export interface SpeakOptions {
  slow?: boolean;
  onStart?: () => void;
  onEnd?: () => void;
}

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function speakChinese(text: string, options: SpeakOptions = {}): boolean {
  const clean = text.trim();
  if (!clean) return false;

  if (!isSpeechSupported()) {
    options.onStart?.();
    setTimeout(() => options.onEnd?.(), 500);
    return false;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = 'zh-CN';
    utterance.rate = options.slow ? 0.58 : 0.95;
    utterance.pitch = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const zhVoice =
      voices.find((v) => v.lang.toLowerCase().startsWith('zh-cn')) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('zh'));
    if (zhVoice) {
      utterance.voice = zhVoice;
    }

    utterance.onstart = () => options.onStart?.();
    utterance.onend = () => options.onEnd?.();
    utterance.onerror = () => options.onEnd?.();

    window.speechSynthesis.speak(utterance);
    // Fallback timer in case headless/mobile engine doesn't fire onend
    setTimeout(() => options.onEnd?.(), options.slow ? 2800 : 1800);
    return true;
  } catch {
    options.onEnd?.();
    return false;
  }
}
