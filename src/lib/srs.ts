import type { MasteryLevel, SplitKind, WordItem, WordProgress } from '../types';

export function getTodayKey(offsetDays = 0): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getDaysUntil(targetDate: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [y, m, d] = targetDate.split('-').map(Number);
  if (!y || !m || !d) return 0;
  const target = new Date(y, m - 1, d);
  target.setHours(0, 0, 0, 0);
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

const KNOWN_STEPS = [3, 7, 14, 30];

export function applyGrade(
  prev: WordProgress | undefined,
  level: MasteryLevel,
  isQuizWrong = false
): WordProgress {
  const now = Date.now();
  const base: WordProgress = prev ?? {
    level: 'unknown',
    intervalDays: 0,
    nextReviewAt: getTodayKey(0),
    wrongCount: 0,
    reviewCount: 0,
    bookmarked: false,
    updatedAt: now,
  };

  if (level === 'unknown') {
    return {
      ...base,
      level: 'unknown',
      intervalDays: 0,
      nextReviewAt: getTodayKey(0),
      wrongCount: base.wrongCount + 1,
      reviewCount: base.reviewCount + 1,
      updatedAt: now,
    };
  }

  if (level === 'vague') {
    return {
      ...base,
      level: 'vague',
      intervalDays: 1,
      nextReviewAt: getTodayKey(1),
      wrongCount: isQuizWrong ? base.wrongCount + 1 : base.wrongCount,
      reviewCount: base.reviewCount + 1,
      updatedAt: now,
    };
  }

  // level === 'known'
  let nextInterval = 3;
  if (base.level === 'known') {
    const idx = KNOWN_STEPS.findIndex((d) => d > base.intervalDays);
    nextInterval = idx >= 0 ? KNOWN_STEPS[idx] : 30;
  }
  return {
    ...base,
    level: 'known',
    intervalDays: nextInterval,
    nextReviewAt: getTodayKey(nextInterval),
    reviewCount: base.reviewCount + 1,
    updatedAt: now,
  };
}

export function isDueForReview(p: WordProgress | undefined, today = getTodayKey()): boolean {
  if (!p) return false;
  if (p.level === 'unknown') return true;
  return p.nextReviewAt <= today;
}

export interface SplitOption {
  kind: SplitKind;
  label: string;
  count: number;
}

export function getSplitOptions(words: WordItem[]): SplitOption[] {
  const n = words.length;
  const mid = Math.ceil(n / 2);
  const opts: SplitOption[] = [
    { kind: 'all', label: `전체 (${n})`, count: n },
    { kind: 'half1', label: `전반 1~${mid}`, count: mid },
    { kind: 'half2', label: `후반 ${mid + 1}~${n}`, count: n - mid },
  ];
  const chunks = Math.ceil(n / 20);
  for (let i = 0; i < Math.min(chunks, 4); i++) {
    const start = i * 20;
    const end = Math.min(n, start + 20);
    if (start < n) {
      opts.push({
        kind: `chunk20-${i}` as SplitKind,
        label: `${start + 1}~${end}`,
        count: end - start,
      });
    }
  }
  return opts;
}

export function sliceBySplit(words: WordItem[], split: SplitKind = 'all'): WordItem[] {
  const n = words.length;
  const mid = Math.ceil(n / 2);
  switch (split) {
    case 'all':
      return words;
    case 'half1':
      return words.slice(0, mid);
    case 'half2':
      return words.slice(mid);
    case 'chunk20-0':
      return words.slice(0, 20);
    case 'chunk20-1':
      return words.slice(20, 40);
    case 'chunk20-2':
      return words.slice(40, 60);
    case 'chunk20-3':
      return words.slice(60, 80);
    default:
      return words;
  }
}

export function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
