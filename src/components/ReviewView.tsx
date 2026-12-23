import { useMemo, useState } from 'react';
import { Bookmark, CheckCircle2, Headphones, Layers, Volume2 } from 'lucide-react';
import type { ActiveTab, AppSettings, StudyScope, VocaDataset, WordItem, WordProgress } from '../types';
import { getTodayKey, isDueForReview } from '../lib/srs';
import { speakText } from '../lib/tts';

interface ReviewViewProps {
  dataset: VocaDataset;
  progress: Record<string, WordProgress>;
  settings: AppSettings;
  onToggleBookmark: (wordId: string) => void;
  onLaunch: (tab: ActiveTab, scope: StudyScope) => void;
}

type SubTab = 'due' | 'weak' | 'bookmarked';

export function ReviewView({ dataset, progress, settings, onToggleBookmark, onLaunch }: ReviewViewProps) {
  const [sub, setSub] = useState<SubTab>('due');
  const today = getTodayKey();

  const buckets = useMemo(() => {
    const due: WordItem[] = [];
    const weak: WordItem[] = [];
    const bookmarked: WordItem[] = [];

    for (const day of dataset.days) {
      for (const w of day.words) {
        const p = progress[w.id];
        if (!p) continue;
        if (isDueForReview(p, today)) due.push(w);
        if (p.level === 'unknown' || p.level === 'vague' || p.wrongCount > 0) weak.push(w);
        if (p.bookmarked) bookmarked.push(w);
      }
    }

    weak.sort((a, b) => (progress[b.id]?.wrongCount ?? 0) - (progress[a.id]?.wrongCount ?? 0));
    return { due, weak, bookmarked };
  }, [dataset, progress, today]);

  const activeList = buckets[sub];
  const labelMap: Record<SubTab, string> = {
    due: `오늘의 복습 (${buckets.due.length}단어)`,
    weak: `오답·취약 단어 (${buckets.weak.length}단어)`,
    bookmarked: `북마크 단어장 (${buckets.bookmarked.length}단어)`,
  };

  const makeScope = (): StudyScope => ({
    kind: sub === 'due' ? 'due' : sub === 'bookmarked' ? 'bookmarked' : 'wrong',
    wordIds: activeList.map((w) => w.id),
    label: labelMap[sub],
  });

  return (
    <div>
      <div className="section-head">
        <div>
          <h2 className="section-title">오답노트 · 자동 복습</h2>
          <p className="section-sub">틀리거나 모르는 단어, 복습 시점이 된 단어를 모아 집중 반복해요.</p>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button
            className="btn btn-sm btn-primary"
            disabled={activeList.length === 0}
            onClick={() => onLaunch('cards', makeScope())}
          >
            <Layers size={13} /> 카드 복습
          </button>
          <button
            className="btn btn-sm"
            disabled={activeList.length < 4}
            onClick={() => onLaunch('quiz', makeScope())}
          >
            <CheckCircle2 size={13} /> 재시험
          </button>
          <button
            className="btn btn-sm"
            disabled={activeList.length === 0}
            onClick={() => onLaunch('listen', makeScope())}
          >
            <Headphones size={13} /> 듣기
          </button>
        </div>
      </div>

      <div className="seg-group" style={{ marginBottom: 16 }}>
        <button className={`seg-btn ${sub === 'due' ? 'active' : ''}`} onClick={() => setSub('due')}>
          오늘의 복습 ({buckets.due.length})
        </button>
        <button className={`seg-btn ${sub === 'weak' ? 'active' : ''}`} onClick={() => setSub('weak')}>
          오답·취약 ({buckets.weak.length})
        </button>
        <button className={`seg-btn ${sub === 'bookmarked' ? 'active' : ''}`} onClick={() => setSub('bookmarked')}>
          북마크 ({buckets.bookmarked.length})
        </button>
      </div>

      <div className="word-list">
        {activeList.map((w) => {
          const p = progress[w.id];
          const color = p?.level === 'known' ? 'var(--green)' : p?.level === 'vague' ? 'var(--amber)' : 'var(--red)';
          return (
            <div key={w.id} className="word-row">
              <div>
                <div className="word-row-top">
                  <span className="status-dot" style={{ background: color }} />
                  <span className="word-en">{w.word}</span>
                  <span style={{ fontSize: 11, color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}>
                    DAY {w.day}
                  </span>
                  {(p?.wrongCount ?? 0) > 0 && (
                    <span className="pos-tag" style={{ background: 'var(--red-soft)', color: 'var(--red)' }}>
                      오답 {p.wrongCount}회
                    </span>
                  )}
                  {p?.nextReviewAt && (
                    <span style={{ fontSize: 11, color: 'var(--muted)' }}>다음 복습: {p.nextReviewAt}</span>
                  )}
                </div>
                <div className="word-ko">{w.meaning}</div>
              </div>
              <div className="row-actions">
                <button className="mini-btn" onClick={() => void speakText(w.word, settings.accent, settings.speechRate)}>
                  <Volume2 size={14} />
                </button>
                <button className={`mini-btn ${p?.bookmarked ? 'starred' : ''}`} onClick={() => onToggleBookmark(w.id)}>
                  <Bookmark size={14} fill={p?.bookmarked ? 'currentColor' : 'none'} />
                </button>
              </div>
            </div>
          );
        })}
        {activeList.length === 0 && (
          <div className="panel" style={{ textAlign: 'center', color: 'var(--muted)', padding: 34 }}>
            아직 이 목록에 쌓인 단어가 없어요.
          </div>
        )}
      </div>
    </div>
  );
}
