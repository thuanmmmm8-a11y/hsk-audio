export function extractHanziChars(hanzi: string): string[] {
  const trimmed = hanzi.trim();
  if (!trimmed) return ['好'];
  const matched = Array.from(trimmed).filter((ch) => /[\u4e00-\u9fff]/.test(ch));
  if (matched.length > 0) return matched;
  const nonSpace = Array.from(trimmed).filter((ch) => !/\s/.test(ch));
  return nonSpace.length > 0 ? nonSpace.slice(0, 1) : ['好'];
}

export function getPadBoxSize(charCount: number, isDesktop: boolean): number {
  if (charCount <= 1) {
    return isDesktop ? 240 : 220;
  }
  if (charCount === 2) {
    return isDesktop ? 200 : 148;
  }
  return isDesktop ? 168 : 136;
}

export function getPadBoxSizeClass(charCount: number): string {
  if (charCount <= 1) {
    return 'w-[220px] h-[220px] sm:w-[240px] sm:h-[240px]';
  }
  if (charCount === 2) {
    return 'w-[148px] h-[148px] sm:w-[200px] sm:h-[200px]';
  }
  return 'w-[136px] h-[136px] sm:w-[168px] sm:h-[168px]';
}

export function getPadPadding(boxSize: number): number {
  return Math.max(8, Math.round(boxSize * 0.065));
}

export function getPadStrokeWidth(boxSize: number): number {
  return Math.max(10, Math.round(boxSize * 0.068));
}

export function areAllCharsCompleted(
  completedMap: Record<number, boolean>,
  totalChars: number,
): boolean {
  if (totalChars <= 0) return false;
  for (let i = 0; i < totalChars; i += 1) {
    if (!completedMap[i]) return false;
  }
  return true;
}
