import { useRef, useState } from 'react';
import { CloudDownload, CloudUpload, Download, Lock, Moon, Sun, Trash2, Upload } from 'lucide-react';
import type { AccentCode, AppSettings, PersistedState } from '../types';
import { exportStateJson } from '../lib/storage';
import { pullAndMergeFromGist, pushToGist } from '../lib/gistSync';

interface SettingsViewProps {
  state: PersistedState;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onReplaceState: (next: PersistedState) => void;
  onResetProgress: () => void;
  onLockDevice: () => void;
  canInstall: boolean;
  isInstalled: boolean;
  manualGuide: string;
  onInstall: () => void;
  onToast: (msg: string) => void;
}

export function SettingsView({
  state,
  onUpdateSettings,
  onReplaceState,
  onResetProgress,
  onLockDevice,
  canInstall,
  isInstalled,
  manualGuide,
  onInstall,
  onToast,
}: SettingsViewProps) {
  const { settings } = state;
  const [syncing, setSyncing] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handlePushGist = async () => {
    setSyncing(true);
    try {
      const { gistId } = await pushToGist(state);
      onUpdateSettings({ gistId, lastSyncedAt: Date.now() });
      onToast('비공개 Gist에 학습 기록을 저장했어요.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gist 업로드 중 오류가 났어요.');
    } finally {
      setSyncing(false);
    }
  };

  const handlePullGist = async () => {
    setSyncing(true);
    try {
      const merged = await pullAndMergeFromGist(state);
      onReplaceState(merged);
      onToast('비공개 Gist 기록을 불러와 병합했어요.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gist 불러오기 중 오류가 났어요.');
    } finally {
      setSyncing(false);
    }
  };

  const handleDownloadJson = () => {
    const blob = new Blob([exportStateJson(state)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `toeic-voca-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onToast('학습 기록 JSON 백업을 저장했어요.');
  };

  const handleImportJson = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as PersistedState;
      if (!parsed.progress) throw new Error('올바른 백업 JSON이 아니에요.');
      onReplaceState({
        ...parsed,
        settings: {
          ...settings,
          ...(parsed.settings ?? {}),
          gistToken: settings.gistToken,
        },
        updatedAt: Date.now(),
      });
      onToast('백업 파일에서 학습 기록을 복원했어요.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : '파일 읽기에 실패했어요.');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 680 }}>
      <section className="panel">
        <h2 className="section-title" style={{ marginBottom: 6 }}>앱 설치 (오프라인 사용)</h2>
        {isInstalled ? (
          <p className="section-sub">이미 앱 모드로 설치되어 실행 중이에요.</p>
        ) : (
          <>
            <p className="section-sub" style={{ marginBottom: 12 }}>{manualGuide}</p>
            {canInstall && (
              <button className="btn btn-primary" onClick={onInstall}>
                <Download size={15} /> 지금 이 기기에 앱 설치하기
              </button>
            )}
          </>
        )}
      </section>

      <section className="panel">
        <h2 className="section-title" style={{ marginBottom: 12 }}>화면과 학습 기본값</h2>

        <div className="setting-row">
          <div>
            <div style={{ fontSize: 14, fontWeight: 700 }}>화면 테마</div>
            <div className="section-sub">노랭이 시그니처 다크 · 라이트 전환</div>
          </div>
          <div className="seg-group">
            <button
              className={`seg-btn ${settings.theme === 'dark' ? 'active' : ''}`}
              onClick={() => onUpdateSettings({ theme: 'dark' })}
            >
              <Moon size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} /> 다크
            </button>
            <button
              className={`seg-btn ${settings.theme === 'light' ? 'active' : ''}`}
              onClick={() => onUpdateSettings({ theme: 'light' })}
            >
              <Sun size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} /> 라이트
            </button>
          </div>
        </div>

        <div className="setting-row">
          <div>
            <div style={{ fontSize: 14, fontWeight: 700 }}>기본 발음 억양</div>
            <div className="section-sub">카드와 퀴즈에서 기본으로 재생할 발음</div>
          </div>
          <div className="seg-group">
            {(['en-US', 'en-GB', 'en-AU'] as AccentCode[]).map((acc) => (
              <button
                key={acc}
                className={`seg-btn ${settings.accent === acc ? 'active' : ''}`}
                onClick={() => onUpdateSettings({ accent: acc })}
              >
                {acc.split('-')[1]}
              </button>
            ))}
          </div>
        </div>

        <div className="setting-row">
          <div>
            <div style={{ fontSize: 14, fontWeight: 700 }}>하루 목표 Day 수</div>
            <div className="section-sub">1 Day = 약 68단어 (30일 1회독 기준)</div>
          </div>
          <div className="seg-group">
            {[0.5, 1, 1.5, 2].map((d) => (
              <button
                key={d}
                className={`seg-btn ${settings.dailyGoalDays === d ? 'active' : ''}`}
                onClick={() => onUpdateSettings({ dailyGoalDays: d })}
              >
                {d} Day
              </button>
            ))}
          </div>
        </div>

        <div className="setting-row">
          <div>
            <div style={{ fontSize: 14, fontWeight: 700 }}>토익 목표 D-day</div>
            <div className="section-sub">홈 화면 상단에 남은 날짜를 표시해요</div>
          </div>
          <input
            type="date"
            className="input"
            value={settings.targetDate}
            onChange={(e) => onUpdateSettings({ targetDate: e.target.value })}
          />
        </div>
      </section>

      <section className="panel">
        <h2 className="section-title" style={{ marginBottom: 4 }}>GitHub 비공개 Gist 동기화</h2>
        <p className="section-sub" style={{ marginBottom: 14 }}>
          `gist` 권한만 있는 개인 토큰(PAT)을 넣으면 별도 서버 없이 폰·아이패드·맥북 학습 기록을 비공개 Gist로 맞출 수 있어요. 토큰은 이 기기 로컬 저장소에만 남아요.
        </p>

        <div className="field">
          <label>GitHub Personal Access Token (gist 권한)</label>
          <input
            type="password"
            className="input"
            placeholder="ghp_... 또는 github_pat_..."
            value={settings.gistToken}
            onChange={(e) => onUpdateSettings({ gistToken: e.target.value })}
          />
        </div>

        <div className="field">
          <label>Gist ID (처음 올리면 자동 생성돼요 · 다른 기기에서는 같은 ID 입력)</label>
          <input
            type="text"
            className="input"
            placeholder="처음 동기화 시 비워 두세요"
            value={settings.gistId}
            onChange={(e) => onUpdateSettings({ gistId: e.target.value })}
          />
        </div>

        {settings.lastSyncedAt && (
          <p className="section-sub" style={{ marginBottom: 12 }}>
            마지막 동기화: {new Date(settings.lastSyncedAt).toLocaleString('ko-KR')}
          </p>
        )}

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-primary" disabled={syncing} onClick={() => void handlePushGist()}>
            <CloudUpload size={15} /> Gist에 올리기
          </button>
          <button className="btn" disabled={syncing} onClick={() => void handlePullGist()}>
            <CloudDownload size={15} /> Gist에서 불러와 병합
          </button>
        </div>
      </section>

      <section className="panel">
        <h2 className="section-title" style={{ marginBottom: 12 }}>로컬 JSON 백업 및 초기화</h2>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn" onClick={handleDownloadJson}>
            <Download size={15} /> JSON 내보내기
          </button>
          <button className="btn" onClick={() => fileRef.current?.click()}>
            <Upload size={15} /> JSON 불러오기
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleImportJson(f);
              e.target.value = '';
            }}
          />

          <button className="btn" onClick={onLockDevice}>
            <Lock size={15} /> 이 기기 다시 잠그기
          </button>

          {!confirmReset ? (
            <button className="btn btn-danger" onClick={() => setConfirmReset(true)}>
              <Trash2 size={15} /> 학습 기록 초기화
            </button>
          ) : (
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <button
                className="btn btn-danger"
                onClick={() => {
                  onResetProgress();
                  setConfirmReset(false);
                  onToast('학습 기록을 초기화했어요.');
                }}
              >
                정말 초기화할게요
              </button>
              <button className="btn btn-sm" onClick={() => setConfirmReset(false)}>취소</button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
