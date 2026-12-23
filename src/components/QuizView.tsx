import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, RotateCcw, Volume2, XCircle } from 'lucide-react';
import type {
  ActiveTab,
  AppSettings,
  QuizMode,
  StudyScope,
  VocaDataset,
  WordItem,
} from '../types';
import { shuffleArray } from '../lib/srs';
import { speakText, stopSpeaking } from '../lib/tts';

interface QuizViewProps {
  dataset: VocaDataset;
  words: WordItem[];
  scope: StudyScope;
  settings: AppSettings;
  onRecordResult: (wordId: string, correct: boolean) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onNavigate: (tab: ActiveTab) => void;
}

interface Question {
  word: WordItem;
  choices: WordItem[];
  correctIdx: number;
}

export function QuizView({
  dataset,
  words,
  scope,
  settings,
  onRecordResult,
  onUpdateSettings,
  onNavigate,
}: QuizViewProps) {
  const [mode, setMode] = useState<QuizMode>('en-to-ko');
  const [timeLimit, setTimeLimit] = useState<number>(settings.quizTimeLimit);
  const [questionCount, setQuestionCount] = useState<number>(Math.min(20, Math.max(4, words.length)));
  const [phase, setPhase] = useState<'setup' | 'running' | 'result'>('setup');
  const [questions, setQuestions] = useState<Question[]>([]);
  const [qIdx, setQIdx] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [timeLeftMs, setTimeLeftMs] = useState(0);
  const [wrongWords, setWrongWords] = useState<WordItem[]>([]);
  const [score, setScore] = useState(0);

  const allWords = useMemo(() => dataset.days.flatMap((d) => d.words), [dataset]);

  useEffect(() => {
    setPhase('setup');
    setQuestionCount(Math.min(20, Math.max(4, words.length)));
    return () => stopSpeaking();
  }, [scope.label, words.length]);

  const startQuiz = useCallback(
    (sourceList: WordItem[]) => {
      const pool = shuffleArray(sourceList).slice(0, Math.min(questionCount, sourceList.length));
      const distractPool = sourceList.length >= 12 ? sourceList : allWords;
      const built: Question[] = pool.map((w) => {
        const others = shuffleArray(distractPool.filter((x) => x.id !== w.id && x.meaning !== w.meaning)).slice(0, 3);
        const choices = shuffleArray([w, ...others]);
        return {
          word: w,
          choices,
          correctIdx: choices.findIndex((c) => c.id === w.id),
        };
      });
      setQuestions(built);
      setQIdx(0);
      setSelected(null);
      setWrongWords([]);
      setScore(0);
      setTimeLeftMs(timeLimit * 1000);
      setPhase('running');
      onUpdateSettings({ quizTimeLimit: timeLimit });
    },
    [questionCount, allWords, timeLimit, onUpdateSettings]
  );

  const currentQ = questions[qIdx];

  // Auto-speak in listen mode or en-to-ko
  useEffect(() => {
    if (phase === 'running' && currentQ && selected === null) {
      if (mode === 'listen-to-ko' || mode === 'en-to-ko') {
        void speakText(currentQ.word.word, settings.accent, settings.speechRate);
      }
    }
  }, [phase, currentQ, selected, mode, settings.accent, settings.speechRate]);

  const submitAnswer = useCallback(
    (choiceIdx: number) => {
      if (!currentQ || selected !== null) return;
      setSelected(choiceIdx);
      const isCorrect = choiceIdx === currentQ.correctIdx;
      onRecordResult(currentQ.word.id, isCorrect);
      if (isCorrect) {
        setScore((s) => s + 1);
      } else {
        setWrongWords((prev) => [...prev, currentQ.word]);
      }

      setTimeout(() => {
        if (qIdx + 1 >= questions.length) {
          setPhase('result');
        } else {
          setQIdx((i) => i + 1);
          setSelected(null);
          setTimeLeftMs(timeLimit * 1000);
        }
      }, isCorrect ? 650 : 1250);
    },
    [currentQ, selected, onRecordResult, qIdx, questions.length, timeLimit]
  );

  // Countdown timer
  useEffect(() => {
    if (phase !== 'running' || timeLimit === 0 || selected !== null) return;
    const started = Date.now();
    const totalMs = timeLimit * 1000;
    const timer = window.setInterval(() => {
      const rem = Math.max(0, totalMs - (Date.now() - started));
      setTimeLeftMs(rem);
      if (rem <= 0) {
        window.clearInterval(timer);
        submitAnswer(-1); // Timeout = wrong
      }
    }, 60);
    return () => window.clearInterval(timer);
  }, [phase, timeLimit, selected, qIdx, submitAnswer]);

  // Keyboard 1~4
  useEffect(() => {
    if (phase !== 'running') return;
    const onKey = (e: KeyboardEvent) => {
      if (['1', '2', '3', '4'].includes(e.key)) {
        submitAnswer(Number(e.key) - 1);
      } else if (e.key.toLowerCase() === 'a' && currentQ) {
        void speakText(currentQ.word.word, settings.accent, settings.speechRate);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, submitAnswer, currentQ, settings.accent, settings.speechRate]);

  if (words.length < 4) {
    return (
      <div className="panel" style={{ textAlign: 'center', padding: 36 }}>
        <p className="section-title">테스트를 진행하려면 최소 4단어가 필요해요</p>
        <p className="section-sub" style={{ marginTop: 6 }}>현재 범위({scope.label})에 단어가 {words.length}개 있어요.</p>
        <button className="btn btn-primary" style={{ marginTop: 14 }} onClick={() => onNavigate('home')}>
          홈에서 범위 선택하기
        </button>
      </div>
    );
  }

  if (phase === 'setup') {
    const counts = Array.from(new Set([10, 20, 34, words.length].filter((n) => n <= words.length && n >= 4)));
    return (
      <div className="quiz-box">
        <div className="panel">
          <div className="section-sub">객관식 4지선다 테스트</div>
          <h2 className="section-title" style={{ marginTop: 2 }}>{scope.label}</h2>
          <p className="section-sub" style={{ marginTop: 4 }}>틀린 단어는 자동으로 오답노트에 쌓이고 '모름' 상태로 기록돼요.</p>

          <div className="field" style={{ marginTop: 18 }}>
            <label>문제 유형</label>
            <div className="seg-group" style={{ width: '100%', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)' }}>
              <button className={`seg-btn ${mode === 'en-to-ko' ? 'active' : ''}`} onClick={() => setMode('en-to-ko')}>
                영 → 한
              </button>
              <button className={`seg-btn ${mode === 'ko-to-en' ? 'active' : ''}`} onClick={() => setMode('ko-to-en')}>
                한 → 영
              </button>
              <button className={`seg-btn ${mode === 'listen-to-ko' ? 'active' : ''}`} onClick={() => setMode('listen-to-ko')}>
                듣고 맞추기
              </button>
            </div>
          </div>

          <div className="field">
            <label>문제당 제한시간</label>
            <div className="seg-group">
              {[
                { v: 5, l: '5초 (실전)' },
                { v: 10, l: '10초' },
                { v: 0, l: '무제한' },
              ].map((t) => (
                <button key={t.v} className={`seg-btn ${timeLimit === t.v ? 'active' : ''}`} onClick={() => setTimeLimit(t.v)}>
                  {t.l}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label>문항 수</label>
            <div className="chip-bar">
              {counts.map((c) => (
                <button key={c} className={`chip ${questionCount === c ? 'active' : ''}`} onClick={() => setQuestionCount(c)}>
                  {c === words.length ? `전체 ${c}문제` : `${c}문제`}
                </button>
              ))}
            </div>
          </div>

          <button className="btn btn-primary" style={{ width: '100%', marginTop: 8, padding: 13 }} onClick={() => startQuiz(words)}>
            테스트 시작하기
          </button>
        </div>
      </div>
    );
  }

  if (phase === 'result') {
    const pct = Math.round((score / Math.max(1, questions.length)) * 100);
    return (
      <div className="quiz-box">
        <div className="panel" style={{ textAlign: 'center', padding: 28 }}>
          <div className="section-sub">{scope.label}</div>
          <h2 style={{ fontSize: 36, fontWeight: 900, color: 'var(--accent)', margin: '8px 0 4px', fontFamily: 'var(--font-mono)' }}>
            {score} / {questions.length} ({pct}%)
          </h2>
          <p className="section-sub">
            {wrongWords.length === 0 ? '전부 맞혔어요.' : `오답 ${wrongWords.length}개가 오답노트에 자동 저장됐어요.`}
          </p>

          <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 18, flexWrap: 'wrap' }}>
            {wrongWords.length >= 1 && (
              <button
                className="btn btn-primary"
                onClick={() => {
                  setQuestionCount(wrongWords.length);
                  startQuiz(wrongWords);
                }}
              >
                <RotateCcw size={14} /> 틀린 {wrongWords.length}단어만 재시험
              </button>
            )}
            <button className="btn" onClick={() => setPhase('setup')}>다시 설정</button>
            <button className="btn" onClick={() => onNavigate('home')}>홈으로</button>
          </div>
        </div>

        {wrongWords.length > 0 && (
          <div className="panel">
            <div className="section-title" style={{ fontSize: 15, marginBottom: 10 }}>틀린 단어 정리</div>
            <div className="word-list">
              {wrongWords.map((w) => (
                <div key={w.id} className="word-row">
                  <div>
                    <div className="word-en">{w.word}</div>
                    <div className="word-ko">{w.meaning}</div>
                  </div>
                  <button className="mini-btn" onClick={() => void speakText(w.word, settings.accent, settings.speechRate)}>
                    <Volume2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  const timerPct = timeLimit > 0 ? Math.max(0, (timeLeftMs / (timeLimit * 1000)) * 100) : 100;

  return (
    <div className="quiz-box">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
        <span style={{ fontWeight: 700 }}>
          {qIdx + 1} / {questions.length}
        </span>
        <span style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}>
          {timeLimit > 0 ? `${(timeLeftMs / 1000).toFixed(1)}초` : '무제한'} · 정답 {score}
        </span>
      </div>

      {timeLimit > 0 && (
        <div className="timer-track">
          <div className={`timer-fill ${timerPct < 30 ? 'danger' : ''}`} style={{ width: `${timerPct}%` }} />
        </div>
      )}

      <div className="quiz-prompt">
        <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 8 }}>
          {mode === 'en-to-ko' ? '뜻을 고르세요' : mode === 'ko-to-en' ? '영단어를 고르세요' : '발음을 듣고 뜻을 고르세요'}
        </div>

        {mode === 'listen-to-ko' ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
            <button
              className="play-main"
              onClick={() => void speakText(currentQ.word.word, settings.accent, settings.speechRate)}
            >
              <Volume2 size={28} />
            </button>
            <div style={{ fontSize: 13, color: 'var(--muted)' }}>
              {selected !== null ? `${currentQ.word.word}` : '버튼이나 A 키를 눌러 다시 듣기'}
            </div>
          </div>
        ) : (
          <div style={{ fontSize: mode === 'en-to-ko' ? 30 : 21, fontWeight: 800 }}>
            {mode === 'en-to-ko' ? currentQ.word.word : currentQ.word.meaning}
          </div>
        )}
      </div>

      <div className="quiz-options">
        {currentQ.choices.map((ch, i) => {
          let cls = 'quiz-opt';
          if (selected !== null) {
            if (i === currentQ.correctIdx) cls += ' correct';
            else if (i === selected) cls += ' wrong';
          }
          const label = mode === 'ko-to-en' ? ch.word : ch.meaning;
          return (
            <button
              key={ch.id}
              className={cls}
              disabled={selected !== null}
              onClick={() => submitAnswer(i)}
            >
              <span className="opt-num">{i + 1}</span>
              <span style={{ flex: 1 }}>{label}</span>
              {selected !== null && i === currentQ.correctIdx && <CheckCircle2 size={17} />}
              {selected !== null && i === selected && i !== currentQ.correctIdx && <XCircle size={17} />}
            </button>
          );
        })}
      </div>

      <p className="kbd-hint">
        키보드 <span className="kbd">1</span>~<span className="kbd">4</span>로 바로 고르고 <span className="kbd">A</span>로 발음을 다시 들을 수 있어요
      </p>
    </div>
  );
}
