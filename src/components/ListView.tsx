import { useMemo, useState } from 'react';
import { Bookmark, CheckCircle2, Headphones, Layers, Volume2 } from 'lucide-react';
import type {
  ActiveTab,
  AppSettings,
  MasteryLevel,
  SplitKind,
  StudyScope,
  VocaDataset,
  WordItem,
  WordProgress,
} from '../types';
import { getSplitOptions, sliceBySplit } from '../lib/srs';
import { speakText } from '../lib/tts';

interface ListViewProps {
  dataset: VocaDataset;
  scope: StudyScope;
  scopedWords: WordItem[];
  progress: Record<string, WordProgress>;
  settings: AppSettings;
  onGrade: (wordId: string, level: MasteryLevel) => void;
  onToggleBookmark: (wordId: string) => void;
  onLaunch: (tab: ActiveTab, scope: StudyScope) => void;
}

type MaskMode = 'none' | 'meaning' | 'word';
type StatusFilter = 'all' | 'unstudied' | 'unknown' | 'vague' | 'known' | 'bookmarked';

const NEXT_LEVEL: Record<string, MasteryLevel> = {
  none: 'unknown',
  unknown: 'vague',
  vague: 'known',
  known: 'unknown',
};

export function ListView({
  dataset,
  scope,
  scopedWords,
  progress,
  settings,
  onGrade,
  onToggleBookmark,
  onLaunch,
}: ListViewProps) {
  const [daySelect, setDaySelect] = useState<number>(scope.day ?? 1);
  const [useCustomScope, setUseCustomScope] = useState<boolean>(scope.kind !== 'day');
  const [split, setSplit] = useState<SplitKind>(scope.split ?? 'all');
  const [maskMode, setMaskMode] = useState<MaskMode>('none');
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [query, setQuery] = useState('');
  const [peekIds, setPeekIds] = useState<Record<string, boolean>>({});
  const [openExampleIds, setOpenExampleIds] = useState<Record<string, boolean>>({});

  const activeDay = dataset.days.find((d) => d.day === daySelect) ?? dataset.days[0];
  const splitOpts = useMemo(() => getSplitOptions(activeDay.words), [activeDay]);

  const baseWords = useMemo(() => {
    if (useCustomScope) return scopedWords;
    return sliceBySplit(activeDay.words, split);
  }, [useCustomScope, scopedWords, activeDay, split]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return baseWords.filter((w) => {
      const p = progress[w.id];
      if (filter === 'unstudied' && p) return false;
      if (filter === 'unknown' && p?.level !== 'unknown') return false;
      if (filter === 'vague' && p?.level !== 'vague') return false;
      if (filter === 'known' && p?.level !== 'known') return false;
      if (filter === 'bookmarked' && !p?.bookmarked) return false;
      if (q && !w.word.toLowerCase().includes(q) && !w.meaning.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [baseWords, progress, filter, query]);

  const currentScope: StudyScope = {
    kind: 'custom',
    wordIds: filtered.map((w) => w.id),
    label: useCustomScope
      ? `${scope.label} (${filtered.length}단어)`
      : `DAY ${activeDay.day} · ${activeDay.title} (${filtered.length}단어)`,
  };

  const dotColor = (p?: WordProgress) => {
    if (!p) return 'var(--border-strong)';
    if (p.level === 'known') return 'var(--green)';
    if (p.level === 'vague') return 'var(--amber)';
    return 'var(--red)';
  };

  return (
    <div>
      <div className="section-head">
        <div>
          <h2 className="section-title">단어장 리스트</h2>
          <p className="section-sub">가림막을 켠 상태에서 행을 탭하면 그 단어만 잠깐 볼 수 있어요.</p>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button
            className="btn btn-sm btn-primary"
            disabled={filtered.length === 0}
            onClick={() => onLaunch('cards', currentScope)}
          >
            <Layers size={13} /> 카드 ({filtered.length})
          </button>
          <button
            className="btn btn-sm"
            disabled={filtered.length < 4}
            onClick={() => onLaunch('quiz', currentScope)}
          >
            <CheckCircle2 size={13} /> 테스트
          </button>
          <button
            className="btn btn-sm"
            disabled={filtered.length === 0}
            onClick={() => onLaunch('listen', currentScope)}
          >
            <Headphones size={13} /> 듣기
          </button>
        </div>
      </div>

      <div className="list-controls">
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <select
            className="input"
            style={{ width: 'auto', minWidth: 190 }}
            value={useCustomScope ? 'scope' : String(daySelect)}
            onChange={(e) => {
              if (e.target.value === 'scope') {
                setUseCustomScope(true);
              } else {
                setUseCustomScope(false);
                setDaySelect(Number(e.target.value));
                setSplit('all');
              }
            }}
          >
            {scope.kind !== 'day' && <option value="scope">선택 범위: {scope.label}</option>}
            {dataset.days.map((d) => (
              <option key={d.day} value={d.day}>
                DAY {d.day}. {d.title} ({d.count})
              </option>
            ))}
          </select>

          <div className="seg-group">
            <button className={`seg-btn ${maskMode === 'none' ? 'active' : ''}`} onClick={() => { setMaskMode('none'); setPeekIds({}); }}>
              모두 보기
            </button>
            <button className={`seg-btn ${maskMode === 'meaning' ? 'active' : ''}`} onClick={() => { setMaskMode('meaning'); setPeekIds({}); }}>
              뜻 가리기
            </button>
            <button className={`seg-btn ${maskMode === 'word' ? 'active' : ''}`} onClick={() => { setMaskMode('word'); setPeekIds({}); }}>
              영단어 가리기
            </button>
          </div>
        </div>

        {!useCustomScope && (
          <div className="chip-bar">
            {splitOpts.map((opt) => (
              <button
                key={opt.kind}
                className={`chip ${split === opt.kind ? 'active' : ''}`}
                onClick={() => setSplit(opt.kind)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            className="search-input"
            style={{ flex: '1 1 200px' }}
            placeholder="영단어 또는 한국어 뜻 검색..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div className="chip-bar">
            {(
              [
                ['all', '전체'],
                ['unstudied', '미학습'],
                ['unknown', '모름'],
                ['vague', '애매함'],
                ['known', '완전 암기'],
                ['bookmarked', '북마크'],
              ] as [StatusFilter, string][]
            ).map(([k, lbl]) => (
              <button key={k} className={`chip ${filter === k ? 'active' : ''}`} onClick={() => setFilter(k)}>
                {lbl}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="word-list">
        {filtered.map((w) => {
          const p = progress[w.id];
          const isPeeking = !!peekIds[w.id];
          const blurWord = maskMode === 'word' && !isPeeking;
          const blurMeaning = maskMode === 'meaning' && !isPeeking;
          const showEx = !!openExampleIds[w.id];

          return (
            <div key={w.id} className="word-row">
              <div
                className="word-row-main"
                onClick={() => {
                  if (maskMode !== 'none') {
                    setPeekIds((prev) => ({ ...prev, [w.id]: !prev[w.id] }));
                  } else if (w.exampleEn) {
                    setOpenExampleIds((prev) => ({ ...prev, [w.id]: !prev[w.id] }));
                  }
                }}
              >
                <div className="word-row-top">
                  <span className="status-dot" style={{ background: dotColor(p) }} />
                  <span style={{ fontSize: 11, color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}>
                    {w.day}-{String(w.num).padStart(2, '0')}
                  </span>
                  <span className={`word-en ${blurWord ? 'blurred' : ''}`}>{w.word}</span>
                  {w.pos && <span className="pos-tag">{w.pos}</span>}
                </div>
                <div className={`word-ko ${blurMeaning ? 'blurred' : ''}`}>{w.meaning}</div>
                {showEx && w.exampleEn && (
                  <div style={{ marginTop: 6, fontSize: 12, color: 'var(--muted)', borderTop: '1px solid var(--border)', paddingTop: 6 }}>
                    <div style={{ color: 'var(--text)' }}>{w.exampleEn}</div>
                    {w.exampleKo && <div>{w.exampleKo}</div>}
                  </div>
                )}
              </div>

              <div className="row-actions">
                <button
                  className="mini-btn"
                  title="발음 듣기"
                  onClick={() => void speakText(w.word, settings.accent, settings.speechRate)}
                >
                  <Volume2 size={14} />
                </button>
                <button
                  className="mini-btn"
                  title="숙지 상태 전환 (모름→애매함→완전 암기)"
                  onClick={() => onGrade(w.id, NEXT_LEVEL[p?.level ?? 'none'])}
                  style={{ width: 'auto', padding: '0 8px', fontSize: 11, fontWeight: 700, color: dotColor(p) }}
                >
                  {!p ? '미학습' : p.level === 'known' ? '암기' : p.level === 'vague' ? '애매' : '모름'}
                </button>
                <button
                  className={`mini-btn ${p?.bookmarked ? 'starred' : ''}`}
                  title="북마크"
                  onClick={() => onToggleBookmark(w.id)}
                >
                  <Bookmark size={14} fill={p?.bookmarked ? 'currentColor' : 'none'} />
                </button>
              </div>
            </div>
          );
        })}
        {filtered.length === 0 && (
          <div className="panel" style={{ textAlign: 'center', color: 'var(--muted)' }}>
            조건에 맞는 단어가 없어요.
          </div>
        )}
      </div>
    </div>
  );
}
