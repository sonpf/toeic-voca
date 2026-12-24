import { useState } from 'react';
import { Download, Eye, EyeOff, Lock } from 'lucide-react';

interface UnlockScreenProps {
  onUnlock: (passphrase: string) => Promise<void>;
  canInstall: boolean;
  isInstalled: boolean;
  manualGuide: string;
  onInstall: () => void;
}

export function UnlockScreen({ onUnlock, canInstall, isInstalled, manualGuide, onInstall }: UnlockScreenProps) {
  const [pass, setPass] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showGuide, setShowGuide] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pass.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      await onUnlock(pass);
    } catch (err) {
      setError(err instanceof Error ? err.message : '잠금 해제에 실패했어요.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ maxWidth: 400, margin: '72px auto 0', padding: '0 16px' }}>
      <form className="panel" onSubmit={(e) => void handleSubmit(e)}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', marginBottom: 20 }}>
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: 16,
              background: 'var(--accent-soft)',
              color: 'var(--accent)',
              display: 'grid',
              placeItems: 'center',
              marginBottom: 12,
            }}
          >
            <Lock size={24} />
          </div>
          <h2 className="section-title">개인 학습 앱 잠금 해제</h2>
          <p className="section-sub" style={{ marginTop: 6 }}>
            이 기기에서 비밀번호를 한 번만 입력하면 이후에는 자동으로 열려요.
          </p>
        </div>

        <div className="field">
          <label>비밀번호</label>
          <div style={{ display: 'flex', gap: 6 }}>
            <input
              type={show ? 'text' : 'password'}
              className="input"
              style={{ flex: 1 }}
              placeholder="비밀번호 입력"
              autoFocus
              value={pass}
              onChange={(e) => setPass(e.target.value)}
            />
            <button
              type="button"
              className="icon-btn"
              style={{ width: 42, height: 42 }}
              title="비밀번호 보기"
              onClick={() => setShow((v) => !v)}
            >
              {show ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        {error && (
          <p style={{ color: 'var(--red)', fontSize: 13, fontWeight: 600, marginBottom: 12 }}>
            {error}
          </p>
        )}

        <button className="btn btn-primary" style={{ width: '100%', padding: 13 }} disabled={busy || !pass.trim()}>
          {busy ? '확인하는 중...' : '잠금 해제'}
        </button>

        {!isInstalled && (
          <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--border)', textAlign: 'center' }}>
            {canInstall ? (
              <button type="button" className="btn" style={{ width: '100%' }} onClick={onInstall}>
                <Download size={14} /> 이 기기에 앱으로 설치하기
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ width: '100%' }}
                  onClick={() => setShowGuide((v) => !v)}
                >
                  <Download size={13} /> 기기에 앱 설치하는 법 보기
                </button>
                {showGuide && (
                  <p className="section-sub" style={{ marginTop: 10, textAlign: 'left', lineHeight: 1.55 }}>
                    {manualGuide}
                  </p>
                )}
              </>
            )}
          </div>
        )}
      </form>
    </div>
  );
}
