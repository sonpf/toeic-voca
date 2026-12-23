import type { AppSettings, PersistedState } from '../types';
import { getTodayKey } from './srs';

const STORAGE_KEY = 'toeic_voca_30_state_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  accent: 'en-US',
  speechRate: 1.0,
  dailyGoalDays: 1,
  targetDate: '2027-02-28',
  quizTimeLimit: 5,
  listenPauseSec: 2,
  listenReadKorean: true,
  listenReadExample: false,
  listenRepeatWord: 1,
  gistToken: '',
  gistId: '',
  lastSyncedAt: null,
};

export function createInitialState(): PersistedState {
  return {
    version: 1,
    progress: {},
    settings: { ...DEFAULT_SETTINGS },
    dailyActivity: {},
    updatedAt: Date.now(),
  };
}

export function loadState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return {
      version: 1,
      progress: parsed.progress ?? {},
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
      dailyActivity: parsed.dailyActivity ?? {},
      updatedAt: parsed.updatedAt ?? Date.now(),
    };
  } catch {
    return createInitialState();
  }
}

export function saveState(state: PersistedState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

export function recordActivity(
  state: PersistedState,
  wordId: string,
  isQuiz = false
): PersistedState['dailyActivity'] {
  const today = getTodayKey();
  const prev = state.dailyActivity[today] ?? {
    date: today,
    reviewedIds: [],
    quizCount: 0,
  };
  const reviewedIds = prev.reviewedIds.includes(wordId)
    ? prev.reviewedIds
    : [...prev.reviewedIds, wordId];
  return {
    ...state.dailyActivity,
    [today]: {
      date: today,
      reviewedIds,
      quizCount: prev.quizCount + (isQuiz ? 1 : 0),
    },
  };
}

export function exportStateJson(state: PersistedState): string {
  // Never export PAT token in plain backup file
  const safe: PersistedState = {
    ...state,
    settings: {
      ...state.settings,
      gistToken: '',
    },
  };
  return JSON.stringify(safe, null, 2);
}

export function mergePersistedStates(local: PersistedState, remote: PersistedState): PersistedState {
  const mergedProgress = { ...local.progress };
  for (const [id, rVal] of Object.entries(remote.progress ?? {})) {
    const lVal = mergedProgress[id];
    if (!lVal || (rVal.updatedAt ?? 0) > (lVal.updatedAt ?? 0)) {
      mergedProgress[id] = rVal;
    }
  }

  const mergedActivity = { ...local.dailyActivity };
  for (const [date, rAct] of Object.entries(remote.dailyActivity ?? {})) {
    const lAct = mergedActivity[date];
    if (!lAct) {
      mergedActivity[date] = rAct;
    } else {
      mergedActivity[date] = {
        date,
        reviewedIds: Array.from(new Set([...lAct.reviewedIds, ...rAct.reviewedIds])),
        quizCount: Math.max(lAct.quizCount, rAct.quizCount),
      };
    }
  }

  return {
    version: 1,
    progress: mergedProgress,
    settings: {
      ...remote.settings,
      ...local.settings,
      gistToken: local.settings.gistToken,
      gistId: local.settings.gistId || remote.settings.gistId,
      lastSyncedAt: Date.now(),
    },
    dailyActivity: mergedActivity,
    updatedAt: Date.now(),
  };
}
