import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Eye,
  EyeOff,
  RotateCcw,
  Shuffle,
  Volume2,
  CheckCircle2,
} from 'lucide-react';
import type {
  AccentCode,
  ActiveTab,
  AppSettings,
  MasteryLevel,
  StudyScope,
  WordItem,
  WordProgress,
} from '../types';
import { shuffleArray } from '../lib/srs';
import { speakText, stopSpeaking } from '../lib/tts';

interface FlashcardViewProps {
  words: WordItem[];
  scope: StudyScope;
  progress: Record<string, WordProgress>;
  settings: AppSettings;
  onGrade: (wordId: string, level: MasteryLevel) => void;
  onToggleBookmark: (wordId: string) => void;
  onNavigate: (tab: ActiveTab) => void;
}

export function FlashcardView({
  words,
  scope,
  progress,
  settings,
  onGrade,
  onToggleBookmark,
  onNavigate,
}: FlashcardViewProps) {
  const [queue, setQueue] = useState<WordItem[]>(() => words);
  const [idx, setIdx] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [alwaysShow, setAlwaysShow] = useState(false);
  const [activeAccent, setActiveAccent] = useState<AccentCode>(settings.accent);
  const [sessionStats, setSessionStats] = useState({ unknown: 0, vague: 0, known: 0, requeued: 0 });
  const [finished, setFinished] = useState(false);
  const [dragX, setDragX] = useState(0);

  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);

  // Reset session when scope or source word list changes
  const scopeKey = useMemo(() => `${scope.label}:${words.map((w) => w.id).join(',')}`, [scope.label, words]);
  useEffect(() => {
    setQueue(words);
    setIdx(0);
    setRevealed(false);
    setFinished(false);
    setSessionStats({ unknown: 0, vague: 0, known: 0, requeued: 0 });
    return () => stopSpeaking();
  }, [scopeKey, words]);

  const current = queue[idx];
  const isMasked = !alwaysShow && !revealed;

  useEffect(() => {
    if (current && autoSpeak && !finished) {
      void speakText(current.word, activeAccent, settings.speechRate);
    }
  }, [current, autoSpeak, activeAccent, settings.speechRate, finished]);

  const handleGrade = useCallback(
    (level: MasteryLevel) => {
      if (!current) return;
      onGrade(current.id, level);

      setSessionStats((prev) => ({
        ...prev,
        [level]: prev[level] + 1,
        requeued: level === 'unknown' ? prev.requeued + 1 : prev.requeued,
      }));

      setRevealed(false);

      setQueue((prevQueue) => {
        let nextQueue = prevQueue;
        if (level === 'unknown') {
          // Re-insert unknown card 3~5 cards later (or at end) so it repeats in this session
          const insertAt = Math.min(prevQueue.length, idx + 4);
          nextQueue = [...prevQueue.slice(0, insertAt), current, ...prevQueue.slice(insertAt)];
        }
        if (idx + 1 >= nextQueue.length) {
          setFinished(true);
        } else {
          setIdx((i) => i + 1);
        }
        return nextQueue;
      });
    },
    [current, idx, onGrade]
  );

  const handleShuffle = () => {
    const remaining = queue.slice(idx);
    const shuffled = shuffleArray(remaining);
    setQueue([...queue.slice(0, idx), ...shuffled]);
    setRevealed(false);
  };

  const handleRestart = () => {
    setQueue(words);
    setIdx(0);
    setRevealed(false);
    setFinished(false);
    setSessionStats({ unknown: 0, vague: 0, known: 0, requeued: 0 });
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (finished || !current) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setRevealed((r) => !r);
      } else if (e.key === '1' || e.key === 'ArrowLeft') {
        e.preventDefault();
        handleGrade('unknown');
      } else if (e.key === '2' || e.key === 'ArrowUp') {
        e.preventDefault();
        handleGrade('vague');
      } else if (e.key === '3' || e.key === 'ArrowRight') {
        e.preventDefault();
        handleGrade('known');
      } else if (e.key.toLowerCase() === 'a') {
        void speakText(current.word, activeAccent, settings.speechRate);
      } else if (e.key.toLowerCase() === 'b') {
        onToggleBookmark(current.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [finished, current, handleGrade, activeAccent, settings.speechRate, onToggleBookmark]);

  if (words.length === 0) {
    return (
      <div className="panel" style={{ textAlign: 'center', padding: 40 }}>
        <p className="section-title">학습할 단어가 없어요</p>
        <p className="section-sub" style={{ marginTop: 6 }}>홈에서 다른 Day를 선택하거나 오답노트를 확인해 보세요.</p>
        <button className="btn btn-primary" style={{ marginTop: 16 }} onClick={() => onNavigate('home')}>
          홈으로 돌아가기
        </button>
      </div>
    );
  }

  if (finished || !current) {
    return (
      <div className="card-stage">
        <div className="panel" style={{ textAlign: 'center', padding: '32px 22px' }}>
          <CheckCircle2 size={42} style={{ color: 'var(--green)', marginBottom: 10 }} />
          <h2 className="section-title">카드 학습 완료</h2>
          <p className="section-sub" style={{ marginTop: 4 }}>{scope.label}</p>

          <div className="stat-row" style={{ marginTop: 20 }}>
            <div className="stat-box">
              <div className="stat-num" style={{ color: 'var(--green)' }}>{sessionStats.known}</div>
              <div className="stat-lbl">완전 암기</div>
            </div>
            <div className="stat-box">
              <div className="stat-num" style={{ color: 'var(--amber)' }}>{sessionStats.vague}</div>
              <div className="stat-lbl">애매함</div>
            </div>
            <div className="stat-box">
              <div className="stat-num" style={{ color: 'var(--red)' }}>{sessionStats.unknown}</div>
              <div className="stat-lbl">모름 재반복</div>
            </div>
            <div className="stat-box">
              <div className="stat-num">{words.length}</div>
              <div className="stat-lbl">고유 단어</div>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginTop: 22, flexWrap: 'wrap' }}>
            <button className="btn btn-primary" onClick={() => onNavigate('quiz')}>
              이 범위 4지선다 테스트
            </button>
            <button className="btn" onClick={handleRestart}>
              <RotateCcw size={14} /> 처음부터 다시
            </button>
            <button className="btn" onClick={() => onNavigate('home')}>
              홈으로
            </button>
          </div>
        </div>
      </div>
    );
  }

  const prog = progress[current.id];
  const pct = Math.round(((idx + 1) / queue.length) * 100);

  return (
    <div className="card-stage">
      <div className="section-head" style={{ marginBottom: 0 }}>
        <button className="btn btn-sm" onClick={() => onNavigate('home')}>
          <ArrowLeft size={14} /> 홈
        </button>
        <div style={{ fontSize: 13, fontWeight: 700, textAlign: 'center', flex: 1 }}>{scope.label}</div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            className="icon-btn"
            title="뜻 항상 보기 전환"
            onClick={() => setAlwaysShow((v) => !v)}
          >
            {alwaysShow ? <Eye size={16} /> : <EyeOff size={16} />}
          </button>
          <button className="icon-btn" title="남은 카드 섞기" onClick={handleShuffle}>
            <Shuffle size={16} />
          </button>
        </div>
      </div>

      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--muted)', marginBottom: 6 }}>
          <span>
            {idx + 1} / {queue.length}
            {sessionStats.requeued > 0 && ` (모름 재출제 +${sessionStats.requeued})`}
          </span>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={autoSpeak}
              onChange={(e) => setAutoSpeak(e.target.checked)}
            />
            자동 발음
          </label>
        </div>
        <div className="bar-track" style={{ height: 6 }}>
          <div className="bar-seg-accent" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <div
        className="flashcard"
        style={{
          transform: dragX ? `translateX(${dragX * 0.35}px) rotate(${dragX * 0.025}deg)` : undefined,
        }}
        onClick={() => setRevealed((r) => !r)}
        onTouchStart={(e) => {
          touchStartX.current = e.touches[0].clientX;
          touchStartY.current = e.touches[0].clientY;
        }}
        onTouchMove={(e) => {
          if (touchStartX.current === null || touchStartY.current === null) return;
          const dx = e.touches[0].clientX - touchStartX.current;
          const dy = e.touches[0].clientY - touchStartY.current;
          if (Math.abs(dx) > Math.abs(dy)) {
            setDragX(Math.max(-140, Math.min(140, dx)));
          }
        }}
        onTouchEnd={() => {
          if (dragX < -75) handleGrade('unknown');
          else if (dragX > 75) handleGrade('known');
          setDragX(0);
          touchStartX.current = null;
          touchStartY.current = null;
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 12, color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}>
              DAY {current.day} · #{String(current.num).padStart(2, '0')}
            </span>
            {current.pos && <span className="pos-tag">{current.pos}</span>}
          </div>
          <button
            className={`mini-btn ${prog?.bookmarked ? 'starred' : ''}`}
            title="북마크 (B)"
            onClick={(e) => {
              e.stopPropagation();
              onToggleBookmark(current.id);
            }}
          >
            <Bookmark size={15} fill={prog?.bookmarked ? 'currentColor' : 'none'} />
          </button>
        </div>

        <div className="flashcard-word">{current.word}</div>

        <div className="accent-row">
          {(['en-US', 'en-GB', 'en-AU'] as AccentCode[]).map((acc) => (
            <button
              key={acc}
              className={`accent-btn ${activeAccent === acc ? 'active' : ''}`}
              onClick={(e) => {
                e.stopPropagation();
                setActiveAccent(acc);
                void speakText(current.word, acc, settings.speechRate);
              }}
            >
              <Volume2 size={13} /> {acc.split('-')[1]}
            </button>
          ))}
        </div>

        <div className={`meaning-box ${isMasked ? 'masked' : ''}`}>
          <div className="meaning-reveal">
            <div className="meaning-ko">{current.meaning}</div>
            {current.exampleEn && (
              <div className="example-area">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <div className="example-en">{current.exampleEn}</div>
                  <button
                    className="mini-btn"
                    style={{ width: 26, height: 26, flexShrink: 0 }}
                    title="예문 듣기"
                    onClick={(e) => {
                      e.stopPropagation();
                      void speakText(current.exampleEn!, activeAccent, settings.speechRate);
                    }}
                  >
                    <Volume2 size={12} />
                  </button>
                </div>
                {current.exampleKo && <div>{current.exampleKo}</div>}
              </div>
            )}
          </div>
        </div>

        <div style={{ textAlign: 'center', fontSize: 11, color: 'var(--muted)', marginTop: 12 }}>
          {isMasked ? '카드를 탭하거나 Space를 눌러 뜻 확인' : '모바일: 왼쪽 스와이프 모름 · 오른쪽 스와이프 완전 암기'}
        </div>
      </div>

      <div className="judge-row">
        <button className="judge-btn unknown" onClick={() => handleGrade('unknown')}>
          모름
          <small>세션 내 반복 (1)</small>
        </button>
        <button className="judge-btn vague" onClick={() => handleGrade('vague')}>
          애매함
          <small>1일 뒤 복습 (2)</small>
        </button>
        <button className="judge-btn known" onClick={() => handleGrade('known')}>
          완전 암기
          <small>3·7·14일 뒤 (3)</small>
        </button>
      </div>

      <p className="kbd-hint">
        단축키: <span className="kbd">Space</span> 뜻 보기 · <span className="kbd">1</span> 모름 ·{' '}
        <span className="kbd">2</span> 애매함 · <span className="kbd">3</span> 완전 암기 ·{' '}
        <span className="kbd">A</span> 발음 · <span className="kbd">B</span> 북마크
      </p>
    </div>
  );
}
