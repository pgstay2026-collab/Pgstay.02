const STRENGTH_LABELS = ["Too short", "Weak", "Fair", "Good", "Strong"];

/**
 * Rates a password from 0 (too short) to 4 (strong) using length and
 * character variety.
 */
export function scorePassword(value: string): number {
  if (!value) return 0;
  let score = 0;
  if (value.length >= 8) score += 1;
  if (value.length >= 12) score += 1;
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score += 1;
  if (/\d/.test(value) || /[^A-Za-z0-9]/.test(value)) score += 1;
  return Math.min(score, 4);
}

export function strengthLabel(score: number): string {
  return STRENGTH_LABELS[score] ?? STRENGTH_LABELS[0];
}
