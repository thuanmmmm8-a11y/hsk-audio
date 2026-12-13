const AUDIO_PREF_KEY = 'xianxia_audio_enabled_v1';

let sharedAudioCtx: AudioContext | null = null;

export function loadAudioEnabled(): boolean {
  try {
    const raw = localStorage.getItem(AUDIO_PREF_KEY);
    if (raw === null) return true;
    return raw === 'true';
  } catch {
    return true;
  }
}

export function saveAudioEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(AUDIO_PREF_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage errors
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  try {
    if (!sharedAudioCtx) {
      sharedAudioCtx = new Ctx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume();
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  peakGain: number,
  type: OscillatorType = 'sine',
) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.018);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.03);
}

/**
 * Âm thanh chuông khánh nhẹ khi trả lời đúng (+1 tu vi).
 */
export function playChimeSuccess(enabled: boolean, comboCount: number = 1): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  // Pentatonic bell harmonic rising gently with combo (capped)
  const pentatonic = [528, 594, 660, 792, 880, 990];
  const baseFreq = pentatonic[Math.min(Math.max(0, comboCount - 1), pentatonic.length - 1)];

  playTone(ctx, baseFreq, 0, 0.55, 0.085, 'sine');
  playTone(ctx, baseFreq * 2, 0.01, 0.35, 0.025, 'triangle');
  if (comboCount >= 3) {
    playTone(ctx, baseFreq * 1.5, 0.07, 0.5, 0.045, 'sine');
  }
}

/**
 * Âm gỗ trầm nhẹ khi trả lời sai (không gắt).
 */
export function playChimeWrong(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  playTone(ctx, 196, 0, 0.22, 0.06, 'triangle');
  playTone(ctx, 165, 0.08, 0.25, 0.045, 'sine');
}

/**
 * Chuỗi chuông khánh ngân vang khi Đột phá cảnh giới.
 */
export function playBreakthroughBell(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  // Ascending Chinese pentatonic chord: Gong - Shang - Jue - Zhi - Yu
  const chord = [528, 660, 792, 1056];
  chord.forEach((freq, idx) => {
    playTone(ctx, freq, idx * 0.09, 1.15 - idx * 0.12, 0.075, 'sine');
    playTone(ctx, freq * 2, idx * 0.09 + 0.02, 0.55, 0.02, 'triangle');
  });
}

/**
 * Âm thanh thiền định nhẹ nhàng cho chế độ "Bế quan · Tĩnh túc":
 * - Tiếng khánh đồng ngân sâu khi nhập tĩnh
 * - Dòng âm trầm êm dịu qua bộ lọc thông thấp
 * - Chuông gió ngũ cung nhẹ vang định kỳ
 * Trả về hàm dừng giúp giảm âm lượng mượt mà trước khi ngắt.
 */
export function startMeditationSound(enabled: boolean): () => void {
  if (!enabled) return () => {};
  const ctx = getAudioContext();
  if (!ctx) return () => {};

  let stopped = false;
  const now = ctx.currentTime;

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, now);
  master.gain.linearRampToValueAtTime(1, now + 0.85);
  master.connect(ctx.destination);

  // Soft lowpass filter so drone stays warm and unobtrusive
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(420, now);
  filter.connect(master);

  // Two gentle pentatonic drone oscillators (132Hz & 198Hz — warm fifth)
  const oscLow = ctx.createOscillator();
  const oscFifth = ctx.createOscillator();
  const droneGain = ctx.createGain();

  oscLow.type = 'sine';
  oscLow.frequency.setValueAtTime(132, now);
  oscFifth.type = 'sine';
  oscFifth.frequency.setValueAtTime(198.4, now);

  droneGain.gain.setValueAtTime(0.024, now);
  oscLow.connect(droneGain);
  oscFifth.connect(droneGain);
  droneGain.connect(filter);

  // Slow LFO modulating drone amplitude gently like breathing (~8s cycle)
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  lfo.type = 'sine';
  lfo.frequency.setValueAtTime(0.125, now);
  lfoGain.gain.setValueAtTime(0.01, now);
  lfo.connect(lfoGain);
  lfoGain.connect(droneGain.gain);

  oscLow.start(now);
  oscFifth.start(now);
  lfo.start(now);

  // Opening singing-bowl strike
  const triggerBowl = (fundamental: number, duration: number, peak: number) => {
    if (stopped) return;
    const t = ctx.currentTime;
    const partials = [
      { mult: 1, gain: peak, dur: duration },
      { mult: 2, gain: peak * 0.36, dur: duration * 0.72 },
      { mult: 2.98, gain: peak * 0.14, dur: duration * 0.45 },
    ];
    for (const p of partials) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(fundamental * p.mult, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(p.gain, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, t + p.dur);
      o.connect(g);
      g.connect(master);
      o.start(t);
      o.stop(t + p.dur + 0.05);
    }
  };

  triggerBowl(198, 3.6, 0.042);

  // Occasional soft pentatonic wind-chime resonance
  const chimeNotes = [396, 440, 528, 594, 660];
  let noteIdx = 0;
  const intervalId = window.setInterval(() => {
    if (stopped) return;
    const freq = chimeNotes[noteIdx % chimeNotes.length];
    noteIdx += 1;
    triggerBowl(freq, 2.8, 0.022);
  }, 5600);

  return () => {
    if (stopped) return;
    stopped = true;
    window.clearInterval(intervalId);
    try {
      const stopAt = ctx.currentTime + 0.55;
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setValueAtTime(Math.max(0.0001, master.gain.value || 1), ctx.currentTime);
      master.gain.linearRampToValueAtTime(0.0001, stopAt);
      oscLow.stop(stopAt + 0.05);
      oscFifth.stop(stopAt + 0.05);
      lfo.stop(stopAt + 0.05);
      window.setTimeout(() => {
        try {
          oscLow.disconnect();
          oscFifth.disconnect();
          lfo.disconnect();
          droneGain.disconnect();
          filter.disconnect();
          master.disconnect();
        } catch {
          // Ignore already disconnected nodes
        }
      }, 650);
    } catch {
      // Ignore cleanup errors on suspended/closed context
    }
  };
}
