export interface WordItem {
  id: string;
  day: number;
  num: number;
  word: string;
  meaning: string;
  pos?: string;
  exampleEn?: string;
  exampleKo?: string;
}

export interface DayData {
  day: number;
  title: string;
  count: number;
  enrichedCount?: number;
  words: WordItem[];
}

export interface VocaDataset {
  source: string;
  totalDays: number;
  totalWords: number;
  enrichedWords?: number;
  days: DayData[];
}

export type MasteryLevel = 'unknown' | 'vague' | 'known';

export interface WordProgress {
  level: MasteryLevel;
  intervalDays: number;
  nextReviewAt: string; // YYYY-MM-DD
  wrongCount: number;
  reviewCount: number;
  bookmarked: boolean;
  updatedAt: number; // epoch ms
}

export type AccentCode = 'en-US' | 'en-GB' | 'en-AU';
export type ListenAccentOption = AccentCode | 'random';
export type QuizMode = 'en-to-ko' | 'ko-to-en' | 'listen-to-ko';
export type SplitKind = 'all' | 'half1' | 'half2' | 'chunk20-0' | 'chunk20-1' | 'chunk20-2' | 'chunk20-3';

export interface AppSettings {
  theme: 'dark' | 'light';
  accent: AccentCode;
  speechRate: number;
  dailyGoalDays: number;
  targetDate: string; // YYYY-MM-DD
  quizTimeLimit: number; // 5 | 10 | 0 (unlimited)
  listenPauseSec: number; // 1 | 2 | 3
  listenReadKorean: boolean;
  listenReadExample: boolean;
  listenRepeatWord: number; // 1 | 2
  gistToken: string;
  gistId: string;
  lastSyncedAt: number | null;
}

export interface DailyActivity {
  date: string; // YYYY-MM-DD
  reviewedIds: string[];
  quizCount: number;
}

export interface PersistedState {
  version: number;
  progress: Record<string, WordProgress>;
  settings: AppSettings;
  dailyActivity: Record<string, DailyActivity>;
  updatedAt: number;
}

export type ActiveTab = 'home' | 'cards' | 'list' | 'quiz' | 'listen' | 'review' | 'settings';

export interface StudyScope {
  kind: 'day' | 'due' | 'wrong' | 'bookmarked' | 'custom';
  day?: number;
  split?: SplitKind;
  wordIds?: string[];
  label: string;
}
