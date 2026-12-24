import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  Download,
  Headphones,
  Home,
  Layers,
  List,
  Moon,
  Settings,
  Sun,
} from 'lucide-react';
import type {
  ActiveTab,
  AppSettings,
  MasteryLevel,
  PersistedState,
  StudyScope,
  VocaDataset,
  WordItem,
} from './types';
import { applyGrade, getDaysUntil, getTodayKey, isDueForReview, sliceBySplit } from './lib/srs';
import { loadState, recordActivity, saveState } from './lib/storage';
import {
  clearUnlockedCache,
  decryptEnvelope,
  getSavedPassphrase,
  loadCachedDataset,
  saveCachedDataset,
  type EncryptedEnvelope,
} from './lib/crypto';
import { HomeView } from './components/HomeView';
import { FlashcardView } from './components/FlashcardView';
import { ListView } from './components/ListView';
import { QuizView } from './components/QuizView';
import { ListenView } from './components/ListenView';
import { ReviewView } from './components/ReviewView';
import { SettingsView } from './components/SettingsView';
import { UnlockScreen } from './components/UnlockScreen';
import { usePwaInstall } from './lib/pwaInstall';

export function App() {
  const pwa = usePwaInstall();
  const [envelope, setEnvelope] = useState<EncryptedEnvelope | null>(null);
  const [dataset, setDataset] = useState<VocaDataset | null>(null);
  const [needsUnlock, setNeedsUnlock] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [persisted, setPersisted] = useState<PersistedState>(() => loadState());
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [scope, setScope] = useState<StudyScope>({
    kind: 'day',
    day: 1,
    split: 'all',
    label: 'DAY 1 · 채용',
  });
  const [toast, setToast] = useState<string | null>(null);

  const applyDataset = useCallback((data: VocaDataset) => {
    setDataset(data);
    setNeedsUnlock(false);
    if (data.days[0]) {
      setScope({
        kind: 'day',
        day: 1,
        split: 'all',
        label: `DAY 1 · ${data.days[0].title}`,
      });
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const dataUrl = `${import.meta.env.BASE_URL}data/voca.enc.json`;
    fetch(dataUrl)
      .then((res) => {
        if (!res.ok) throw new Error(`암호화된 단어 데이터 로드 실패 (${res.status})`);
        return res.json() as Promise<EncryptedEnvelope>;
      })
      .then(async (env) => {
        if (cancelled) return;
        setEnvelope(env);
        const cached = loadCachedDataset(env.salt);
        if (cached) {
          applyDataset(cached);
          return;
        }
        const savedPass = getSavedPassphrase();
        if (savedPass) {
          try {
            const dec = await decryptEnvelope(env, savedPass);
            if (cancelled) return;
            saveCachedDataset(env.salt, dec, savedPass);
            applyDataset(dec);
            return;
          } catch {
            // Password changed on new bundle; prompt user
          }
        }
        setNeedsUnlock(true);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : '알 수 없는 오류');
      });
    return () => {
      cancelled = true;
    };
  }, [applyDataset]);

  const handleUnlock = useCallback(
    async (passphrase: string) => {
      if (!envelope) throw new Error('단어 데이터를 아직 불러오지 못했어요.');
      const dec = await decryptEnvelope(envelope, passphrase);
      saveCachedDataset(envelope.salt, dec, passphrase);
      applyDataset(dec);
    },
    [envelope, applyDataset]
  );

  const handleLockDevice = useCallback(() => {
    clearUnlockedCache();
    setDataset(null);
    setNeedsUnlock(true);
    setActiveTab('home');
  }, []);

  // Apply theme & persist state
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', persisted.settings.theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', persisted.settings.theme === 'dark' ? '#111214' : '#F8F7F3');
    }
    saveState(persisted);
  }, [persisted]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

  const wordIndex = useMemo(() => {
    const map = new Map<string, WordItem>();
    if (!dataset) return map;
    for (const day of dataset.days) {
      for (const w of day.words) map.set(w.id, w);
    }
    return map;
  }, [dataset]);

  const dueCount = useMemo(() => {
    if (!dataset) return 0;
    const today = getTodayKey();
    let count = 0;
    for (const day of dataset.days) {
      for (const w of day.words) {
        if (isDueForReview(persisted.progress[w.id], today)) count++;
      }
    }
    return count;
  }, [dataset, persisted.progress]);

  const scopedWords = useMemo(() => {
    if (!dataset) return [];
    const today = getTodayKey();
    if (scope.kind === 'day') {
      const d = dataset.days.find((x) => x.day === (scope.day ?? 1)) ?? dataset.days[0];
      return sliceBySplit(d.words, scope.split ?? 'all');
    }
    if (scope.kind === 'due') {
      return dataset.days.flatMap((d) => d.words).filter((w) => isDueForReview(persisted.progress[w.id], today));
    }
    if (scope.kind === 'bookmarked') {
      return dataset.days.flatMap((d) => d.words).filter((w) => persisted.progress[w.id]?.bookmarked);
    }
    if (scope.kind === 'wrong') {
      return dataset.days
        .flatMap((d) => d.words)
        .filter((w) => {
          const p = persisted.progress[w.id];
          return p && (p.level === 'unknown' || p.level === 'vague' || p.wrongCount > 0);
        });
    }
    if (scope.wordIds) {
      return scope.wordIds.map((id) => wordIndex.get(id)).filter((w): w is WordItem => !!w);
    }
    return dataset.days[0]?.words ?? [];
  }, [dataset, scope, persisted.progress, wordIndex]);

  const handleGrade = useCallback((wordId: string, level: MasteryLevel) => {
    setPersisted((prev) => ({
      ...prev,
      progress: {
        ...prev.progress,
        [wordId]: applyGrade(prev.progress[wordId], level),
      },
      dailyActivity: recordActivity(prev, wordId, false),
      updatedAt: Date.now(),
    }));
  }, []);

  const handleQuizResult = useCallback((wordId: string, correct: boolean) => {
    setPersisted((prev) => {
      const cur = prev.progress[wordId];
      const nextLevel: MasteryLevel = correct ? (cur?.level === 'known' ? 'known' : 'vague') : 'unknown';
      return {
        ...prev,
        progress: {
          ...prev.progress,
          [wordId]: applyGrade(cur, nextLevel, !correct),
        },
        dailyActivity: recordActivity(prev, wordId, true),
        updatedAt: Date.now(),
      };
    });
  }, []);

  const handleToggleBookmark = useCallback((wordId: string) => {
    setPersisted((prev) => {
      const cur = prev.progress[wordId];
      const next = cur
        ? { ...cur, bookmarked: !cur.bookmarked, updatedAt: Date.now() }
        : {
            level: 'vague' as MasteryLevel,
            intervalDays: 1,
            nextReviewAt: getTodayKey(1),
            wrongCount: 0,
            reviewCount: 0,
            bookmarked: true,
            updatedAt: Date.now(),
          };
      return {
        ...prev,
        progress: { ...prev.progress, [wordId]: next },
        updatedAt: Date.now(),
      };
    });
  }, []);

  const handleUpdateSettings = useCallback((patch: Partial<AppSettings>) => {
    setPersisted((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
      updatedAt: Date.now(),
    }));
  }, []);

  const handleLaunch = useCallback((tab: ActiveTab, nextScope: StudyScope) => {
    setScope(nextScope);
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const dday = getDaysUntil(persisted.settings.targetDate);

  const navItems: { id: ActiveTab; label: string; icon: typeof Home; badge?: number }[] = [
    { id: 'home', label: '홈', icon: Home },
    { id: 'cards', label: '카드', icon: Layers },
    { id: 'list', label: '단어장', icon: List },
    { id: 'quiz', label: '테스트', icon: CheckCircle2 },
    { id: 'listen', label: '듣기', icon: Headphones },
    { id: 'review', label: '오답·복습', icon: Bookmark, badge: dueCount > 0 ? dueCount : undefined },
  ];

  const handleInstallClick = useCallback(async () => {
    const res = await pwa.promptInstall();
    if (res === 'accepted') {
      showToast('앱 설치를 시작했어요.');
    } else if (res === 'manual') {
      showToast(pwa.manualGuide);
    }
  }, [pwa, showToast]);

  if (!dataset) {
    return (
      <div className="app-shell">
        <main className="main-content">
          {loadError && (
            <div className="panel" style={{ color: 'var(--red)', maxWidth: 420, margin: '64px auto 0' }}>
              데이터를 불러오지 못했어요: {loadError}
            </div>
          )}
          {!loadError && !needsUnlock && (
            <div className="panel" style={{ textAlign: 'center', color: 'var(--muted)', padding: 40, maxWidth: 420, margin: '64px auto 0' }}>
              불러오는 중이에요...
            </div>
          )}
          {!loadError && needsUnlock && (
            <UnlockScreen
              onUnlock={handleUnlock}
              canInstall={pwa.canPrompt}
              isInstalled={pwa.isInstalled}
              manualGuide={pwa.manualGuide}
              onInstall={() => void handleInstallClick()}
            />
          )}
        </main>
        {toast && <div className="toast">{toast}</div>}
      </div>
    );
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <button className="brand" onClick={() => setActiveTab('home')}>
          <span className="brand-mark">30</span>
          <span>VOCA 30</span>
        </button>

        <div className="topbar-right">
          {!pwa.isInstalled && (
            <button
              className={`btn btn-sm ${pwa.canPrompt ? 'btn-primary' : ''}`}
              onClick={() => void handleInstallClick()}
            >
              <Download size={13} /> 앱 설치
            </button>
          )}
          <span className="pill">{dday >= 0 ? `D-${dday}` : `D+${Math.abs(dday)}`}</span>
          <button
            className="icon-btn"
            title="다크·라이트 모드 전환"
            onClick={() =>
              handleUpdateSettings({
                theme: persisted.settings.theme === 'dark' ? 'light' : 'dark',
              })
            }
          >
            {persisted.settings.theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <button
            className="icon-btn"
            style={activeTab === 'settings' ? { borderColor: 'var(--accent)', color: 'var(--accent)' } : undefined}
            title="설정 및 Gist 동기화"
            onClick={() => setActiveTab('settings')}
          >
            <Settings size={16} />
          </button>
        </div>
      </header>

      <div className="layout-body">
        <aside className="sidebar">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                className={`side-btn ${activeTab === item.id ? 'active' : ''}`}
                onClick={() => setActiveTab(item.id)}
              >
                <span className="side-btn-left">
                  <Icon size={17} />
                  {item.label}
                </span>
                {item.badge !== undefined && <span className="badge-count">{item.badge}</span>}
              </button>
            );
          })}
          <button
            className={`side-btn ${activeTab === 'settings' ? 'active' : ''}`}
            style={{ marginTop: 'auto' }}
            onClick={() => setActiveTab('settings')}
          >
            <span className="side-btn-left">
              <Settings size={17} />
              설정·동기화
            </span>
          </button>
        </aside>

        <main className="main-content">
          {activeTab === 'home' && (
            <HomeView
              dataset={dataset}
              progress={persisted.progress}
              settings={persisted.settings}
              dailyActivity={persisted.dailyActivity}
              onLaunch={handleLaunch}
            />
          )}

          {dataset && activeTab === 'cards' && (
            <FlashcardView
              words={scopedWords}
              scope={scope}
              progress={persisted.progress}
              settings={persisted.settings}
              onGrade={handleGrade}
              onToggleBookmark={handleToggleBookmark}
              onNavigate={setActiveTab}
            />
          )}

          {dataset && activeTab === 'list' && (
            <ListView
              dataset={dataset}
              scope={scope}
              scopedWords={scopedWords}
              progress={persisted.progress}
              settings={persisted.settings}
              onGrade={handleGrade}
              onToggleBookmark={handleToggleBookmark}
              onLaunch={handleLaunch}
            />
          )}

          {dataset && activeTab === 'quiz' && (
            <QuizView
              dataset={dataset}
              words={scopedWords}
              scope={scope}
              settings={persisted.settings}
              onRecordResult={handleQuizResult}
              onUpdateSettings={handleUpdateSettings}
              onNavigate={setActiveTab}
            />
          )}

          {dataset && activeTab === 'listen' && (
            <ListenView
              words={scopedWords}
              scope={scope}
              settings={persisted.settings}
              onUpdateSettings={handleUpdateSettings}
            />
          )}

          {dataset && activeTab === 'review' && (
            <ReviewView
              dataset={dataset}
              progress={persisted.progress}
              settings={persisted.settings}
              onToggleBookmark={handleToggleBookmark}
              onLaunch={handleLaunch}
            />
          )}

          {dataset && activeTab === 'settings' && (
            <SettingsView
              state={persisted}
              onUpdateSettings={handleUpdateSettings}
              onReplaceState={setPersisted}
              onResetProgress={() =>
                setPersisted((prev) => ({
                  ...prev,
                  progress: {},
                  dailyActivity: {},
                  updatedAt: Date.now(),
                }))
              }
              onLockDevice={handleLockDevice}
              canInstall={pwa.canPrompt}
              isInstalled={pwa.isInstalled}
              manualGuide={pwa.manualGuide}
              onInstall={() => void handleInstallClick()}
              onToast={showToast}
            />
          )}
        </main>
      </div>

      <nav className="bottom-nav">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              className={`bnav-btn ${activeTab === item.id ? 'active' : ''}`}
              onClick={() => setActiveTab(item.id)}
            >
              <Icon size={18} />
              <span>{item.label}</span>
              {item.badge !== undefined && <span className="bnav-dot">{item.badge > 99 ? '99+' : item.badge}</span>}
            </button>
          );
        })}
      </nav>

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

export default App;
