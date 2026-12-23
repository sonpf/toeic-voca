import { useEffect, useRef, useState } from 'react';
import { Pause, Play, Repeat, Shuffle, SkipBack, SkipForward, Volume2 } from 'lucide-react';
import type { AppSettings, ListenAccentOption, StudyScope, WordItem } from '../types';
import { shuffleArray } from '../lib/srs';
import { cleanKoreanForSpeech, resolveAccent, speakText, stopSpeaking } from '../lib/tts';

interface ListenViewProps {
  words: WordItem[];
  scope: StudyScope;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
}

export function ListenView({ words, scope, settings, onUpdateSettings }: ListenViewProps) {
  const [playlist, setPlaylist] = useState<WordItem[]>(() => words);
  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [loop, setLoop] = useState(true);
  const [accentOpt, setAccentOpt] = useState<ListenAccentOption>(settings.accent);
  const [phaseLabel, setPhaseLabel] = useState('대기 중');
  const [hideMeaning, setHideMeaning] = useState(false);

  const runToken = useRef(0);

  useEffect(() => {
    runToken.current++;
    stopSpeaking();
    setPlaying(false);
    setPlaylist(words);
    setIdx(0);
    setPhaseLabel('대기 중');
  }, [scope.label, words]);

  useEffect(() => {
    return () => {
      runToken.current++;
      stopSpeaking();
    };
  }, []);

  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

  useEffect(() => {
    if (!playing || playlist.length === 0) {
      stopSpeaking();
      return;
    }
    const token = ++runToken.current;
    const item = playlist[idx];
    if (!item) return;

    const runStep = async () => {
      const acc = resolveAccent(accentOpt);
      for (let r = 0; r < settings.listenRepeatWord; r++) {
        if (runToken.current !== token) return;
        setPhaseLabel(`영단어 발음 (${acc.split('-')[1]})`);
        await speakText(item.word, acc, settings.speechRate);
        if (r + 1 < settings.listenRepeatWord) await sleep(500);
      }

      if (runToken.current !== token) return;
      setPhaseLabel(`생각하는 시간 (${settings.listenPauseSec}초)`);
      await sleep(settings.listenPauseSec * 1000);

      if (runToken.current !== token) return;
      if (settings.listenReadKorean) {
        setPhaseLabel('한국어 뜻 읽기');
        await speakText(cleanKoreanForSpeech(item.meaning), 'ko-KR', Math.min(1.25, settings.speechRate + 0.05));
      }

      if (runToken.current !== token) return;
      if (settings.listenReadExample && item.exampleEn) {
        setPhaseLabel('토익 예문 읽기');
        await sleep(350);
        await speakText(item.exampleEn, acc, settings.speechRate);
      }

      if (runToken.current !== token) return;
      await sleep(600);
      if (runToken.current !== token) return;

      if (idx + 1 < playlist.length) {
        setIdx((i) => i + 1);
      } else if (loop) {
        setIdx(0);
      } else {
        setPlaying(false);
        setPhaseLabel('재생 완료');
      }
    };

    void runStep();
  }, [
    playing,
    idx,
    playlist,
    accentOpt,
    settings.speechRate,
    settings.listenPauseSec,
    settings.listenReadKorean,
    settings.listenReadExample,
    settings.listenRepeatWord,
    loop,
  ]);

  const current = playlist[idx];

  const handleTogglePlay = () => {
    if (playing) {
      runToken.current++;
      stopSpeaking();
      setPlaying(false);
      setPhaseLabel('일시 정지');
    } else {
      setPlaying(true);
    }
  };

  if (!current) {
    return (
      <div className="panel" style={{ textAlign: 'center', padding: 36 }}>
        <p className="section-title">재생할 단어가 없어요</p>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="player-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, color: 'var(--muted)' }}>
          <span>{scope.label}</span>
          <span style={{ fontFamily: 'var(--font-mono)' }}>{idx + 1} / {playlist.length}</span>
        </div>

        <div style={{ marginTop: 14 }}>
          <span className="pill">{phaseLabel}</span>
        </div>

        <div className="flashcard-word" style={{ marginTop: 18 }}>{current.word}</div>
        {current.pos && <span className="pos-tag">{current.pos}</span>}

        <div
          className={`meaning-box ${hideMeaning ? 'masked' : ''}`}
          style={{ marginTop: 16, minHeight: 82, cursor: 'pointer' }}
          onClick={() => setHideMeaning((v) => !v)}
        >
          <div className="meaning-reveal">
            <div className="meaning-ko">{current.meaning}</div>
            {current.exampleEn && (
              <div style={{ marginTop: 8, fontSize: 12, color: 'var(--muted)' }}>{current.exampleEn}</div>
            )}
          </div>
        </div>

        <div className="player-controls">
          <button
            className="icon-btn"
            title="순서 섞기"
            onClick={() => {
              setPlaylist(shuffleArray(words));
              setIdx(0);
            }}
          >
            <Shuffle size={17} />
          </button>
          <button
            className="icon-btn"
            title="이전 단어"
            onClick={() => setIdx((i) => (i - 1 + playlist.length) % playlist.length)}
          >
            <SkipBack size={18} />
          </button>
          <button className="play-main" onClick={handleTogglePlay} title={playing ? '정지' : '재생'}>
            {playing ? <Pause size={26} /> : <Play size={26} style={{ marginLeft: 3 }} />}
          </button>
          <button
            className="icon-btn"
            title="다음 단어"
            onClick={() => setIdx((i) => (i + 1) % playlist.length)}
          >
            <SkipForward size={18} />
          </button>
          <button
            className="icon-btn"
            style={loop ? { borderColor: 'var(--accent)', color: 'var(--accent)' } : undefined}
            title="전체 반복"
            onClick={() => setLoop((v) => !v)}
          >
            <Repeat size={17} />
          </button>
        </div>

        <button
          className="btn btn-sm"
          style={{ marginTop: 6 }}
          onClick={() => void speakText(current.word, resolveAccent(accentOpt), settings.speechRate)}
        >
          <Volume2 size={13} /> 지금 단어 한 번 듣기
        </button>
      </div>

      <div className="panel" style={{ maxWidth: 560, width: '100%', margin: '0 auto' }}>
        <div className="section-title" style={{ fontSize: 15, marginBottom: 10 }}>듣기 세부 옵션</div>

        <div className="setting-row">
          <div>
            <div style={{ fontSize: 13, fontWeight: 700 }}>억양 (토익 LC 대비)</div>
            <div className="section-sub">랜덤은 미국·영국·호주 발음을 섞어 읽어요</div>
          </div>
          <div className="seg-group">
            {(
              [
                ['en-US', 'US'],
                ['en-GB', 'UK'],
                ['en-AU', 'AU'],
                ['random', '랜덤'],
              ] as [ListenAccentOption, string][]
            ).map(([val, lbl]) => (
              <button key={val} className={`seg-btn ${accentOpt === val ? 'active' : ''}`} onClick={() => setAccentOpt(val)}>
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="setting-row">
          <div style={{ fontSize: 13, fontWeight: 700 }}>영단어 뒤 멈춤 시간</div>
          <div className="seg-group">
            {[1, 2, 3].map((sec) => (
              <button
                key={sec}
                className={`seg-btn ${settings.listenPauseSec === sec ? 'active' : ''}`}
                onClick={() => onUpdateSettings({ listenPauseSec: sec })}
              >
                {sec}초
              </button>
            ))}
          </div>
        </div>

        <div className="setting-row">
          <div style={{ fontSize: 13, fontWeight: 700 }}>재생 배속</div>
          <div className="seg-group">
            {[0.8, 1.0, 1.15, 1.3].map((r) => (
              <button
                key={r}
                className={`seg-btn ${settings.speechRate === r ? 'active' : ''}`}
                onClick={() => onUpdateSettings({ speechRate: r })}
              >
                {r}x
              </button>
            ))}
          </div>
        </div>

        <div className="setting-row">
          <div style={{ fontSize: 13, fontWeight: 700 }}>영단어 반복 횟수</div>
          <div className="seg-group">
            {[1, 2].map((n) => (
              <button
                key={n}
                className={`seg-btn ${settings.listenRepeatWord === n ? 'active' : ''}`}
                onClick={() => onUpdateSettings({ listenRepeatWord: n })}
              >
                {n}회
              </button>
            ))}
          </div>
        </div>

        <div className="setting-row">
          <div style={{ fontSize: 13, fontWeight: 700 }}>한국어 뜻 읽어 주기</div>
          <input
            type="checkbox"
            checked={settings.listenReadKorean}
            onChange={(e) => onUpdateSettings({ listenReadKorean: e.target.checked })}
          />
        </div>

        <div className="setting-row">
          <div style={{ fontSize: 13, fontWeight: 700 }}>토익 예문까지 읽기 (보강된 Day)</div>
          <input
            type="checkbox"
            checked={settings.listenReadExample}
            onChange={(e) => onUpdateSettings({ listenReadExample: e.target.checked })}
          />
        </div>
      </div>
    </div>
  );
}
