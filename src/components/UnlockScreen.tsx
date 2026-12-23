import { useState } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';

interface UnlockScreenProps {
  onUnlock: (passphrase: string) => Promise<void>;
}

export function UnlockScreen({ onUnlock }: UnlockScreenProps) {
  const [pass, setPass] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    <div style={{ maxWidth: 420, margin: '48px auto 0' }}>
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
          <h2 className="section-title">TOEIC VOCA 30 잠금 해제</h2>
          <p className="section-sub" style={{ marginTop: 6 }}>
            노랭이 단어 데이터는 AES-256으로 보호돼 있어요. 이 기기에서 한 번만 비밀번호를 입력하면 다음부터 자동으로 열려요.
          </p>
        </div>

        <div className="field">
          <label>잠금 해제 비밀번호</label>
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
          {busy ? '복호화하는 중...' : '잠금 해제하고 시작하기'}
        </button>
      </form>
    </div>
  );
}
