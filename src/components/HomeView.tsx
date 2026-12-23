import { useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Headphones,
  Layers,
  List,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import type {
  ActiveTab,
  AppSettings,
  DailyActivity,
  SplitKind,
  StudyScope,
  VocaDataset,
  WordProgress,
} from '../types';
import { getDaysUntil, getSplitOptions, getTodayKey, isDueForReview } from '../lib/srs';

interface HomeViewProps {
  dataset: VocaDataset;
  progress: Record<string, WordProgress>;
  settings: AppSettings;
  dailyActivity: Record<string, DailyActivity>;
  onLaunch: (tab: ActiveTab, scope: StudyScope) => void;
}

export function HomeView({
  dataset,
  progress,
  settings,
  dailyActivity,
  onLaunch,
}: HomeViewProps) {
  const [selectedDay, setSelectedDay] = useState<number>(1);
  const [selectedSplit, setSelectedSplit] = useState<SplitKind>('all');

  const today = getTodayKey();
  const dday = getDaysUntil(settings.targetDate);

  const stats = useMemo(() => {
    let known = 0;
    let vague = 0;
    let unknown = 0;
    let due = 0;
    let bookmarked = 0;

    for (const day of dataset.days) {
      for (const w of day.words) {
        const p = progress[w.id];
        if (!p) continue;
        if (p.level === 'known') known++;
        else if (p.level === 'vague') vague++;
        else unknown++;
        if (isDueForReview(p, today)) due++;
        if (p.bookmarked) bookmarked++;
      }
    }
    const total = dataset.totalWords;
    const unstudied = total - known - vague - unknown;
    const todayReviewed = dailyActivity[today]?.reviewedIds.length ?? 0;
    const goalWords = settings.dailyGoalDays * 68;
    const goalPct = Math.min(100, Math.round((todayReviewed / Math.max(1, goalWords)) * 100));
    const overallPct = Math.round((known / Math.max(1, total)) * 100);
    return { known, vague, unknown, unstudied, due, bookmarked, total, todayReviewed, goalWords, goalPct, overallPct };
  }, [dataset, progress, dailyActivity, today, settings.dailyGoalDays]);

  const activeDayData = dataset.days.find((d) => d.day === selectedDay) ?? dataset.days[0];
  const splitOptions = useMemo(() => getSplitOptions(activeDayData.words), [activeDayData]);

  const buildDayScope = (): StudyScope => {
    const opt = splitOptions.find((o) => o.kind === selectedSplit) ?? splitOptions[0];
    return {
      kind: 'day',
      day: activeDayData.day,
      split: opt.kind,
      label:
        opt.kind === 'all'
          ? `DAY ${activeDayData.day} · ${activeDayData.title}`
          : `DAY ${activeDayData.day} · ${activeDayData.title} (${opt.label})`,
    };
  };

  return (
    <div>
      <div className="hero-grid">
        <section className="panel">
          <div className="section-head" style={{ marginBottom: 10 }}>
            <div>
              <div className="section-sub">오늘의 학습 목표 ({settings.dailyGoalDays} Day · {stats.goalWords}단어)</div>
              <div className="section-title" style={{ marginTop: 2 }}>
                오늘 {stats.todayReviewed}단어 학습 · {stats.goalPct}%
              </div>
            </div>
            <span className="pill">
              <CalendarClock size={12} style={{ verticalAlign: '-2px', marginRight: 4 }} />
              {dday >= 0 ? `D-${dday}` : `D+${Math.abs(dday)}`}
            </span>
          </div>

          <div className="bar-track" style={{ height: 10 }}>
            <div className="bar-seg-accent" style={{ width: `${stats.goalPct}%` }} />
          </div>

          <div className="stat-row">
            <div className="stat-box">
              <div className="stat-num" style={{ color: 'var(--green)' }}>{stats.known}</div>
              <div className="stat-lbl">완전 암기</div>
            </div>
            <div className="stat-box">
              <div className="stat-num" style={{ color: 'var(--amber)' }}>{stats.vague}</div>
              <div className="stat-lbl">애매함</div>
            </div>
            <div className="stat-box">
              <div className="stat-num" style={{ color: 'var(--red)' }}>{stats.unknown}</div>
              <div className="stat-lbl">모름</div>
            </div>
            <div className="stat-box">
              <div className="stat-num">{stats.overallPct}%</div>
              <div className="stat-lbl">전체 암기율</div>
            </div>
          </div>
        </section>

        <section className="panel" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
          <div>
            <div className="section-sub">간격 반복 자동 복습</div>
            <div className="section-title" style={{ marginTop: 2 }}>
              오늘 복습할 단어 {stats.due}개
            </div>
            <p className="section-sub" style={{ marginTop: 6 }}>
              모름·애매함(1일 뒤)·완전 암기(3·7·14일 뒤) 일정이 도래한 단어예요.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              className="btn btn-primary"
              disabled={stats.due === 0}
              onClick={() => onLaunch('cards', { kind: 'due', label: `오늘의 복습 (${stats.due}단어)` })}
            >
              <RotateCcw size={15} /> 복습 카드 시작
            </button>
            <button
              className="btn"
              disabled={stats.due < 4}
              onClick={() => onLaunch('quiz', { kind: 'due', label: `오늘의 복습 테스트` })}
            >
              <CheckCircle2 size={15} /> 복습 테스트
            </button>
          </div>
        </section>
      </div>

      {/* Selected Day Launcher */}
      <section className="launcher-card">
        <div className="section-head" style={{ marginBottom: 10 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span className="pill">DAY {activeDayData.day}</span>
              <h2 className="section-title">{activeDayData.title}</h2>
              {(activeDayData.enrichedCount ?? 0) > 0 && (
                <span className="pos-tag">
                  <Sparkles size={10} style={{ verticalAlign: '-1px', marginRight: 3 }} />
                  품사·예문 {activeDayData.enrichedCount}개
                </span>
              )}
            </div>
            <p className="section-sub" style={{ marginTop: 4 }}>
              총 {activeDayData.count}단어 — 한 번에 길면 절반이나 20개씩 나눠서 시작할 수 있어요.
            </p>
          </div>
        </div>

        <div className="chip-bar">
          {splitOptions.map((opt) => (
            <button
              key={opt.kind}
              className={`chip ${selectedSplit === opt.kind ? 'active' : ''}`}
              onClick={() => setSelectedSplit(opt.kind)}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="launcher-actions">
          <button className="btn btn-primary" onClick={() => onLaunch('cards', buildDayScope())}>
            <Layers size={15} /> 카드 학습
          </button>
          <button className="btn" onClick={() => onLaunch('list', buildDayScope())}>
            <List size={15} /> 단어장 리스트
          </button>
          <button className="btn" onClick={() => onLaunch('quiz', buildDayScope())}>
            <CheckCircle2 size={15} /> 4지선다 테스트
          </button>
          <button className="btn" onClick={() => onLaunch('listen', buildDayScope())}>
            <Headphones size={15} /> 듣기 모드
          </button>
        </div>
      </section>

      {/* Day 1~30 Grid */}
      <div className="section-head">
        <div>
          <h2 className="section-title">
            <BookOpen size={17} style={{ verticalAlign: '-3px', marginRight: 6, color: 'var(--accent)' }} />
            DAY 1 ~ 30 단어장 ({dataset.totalWords.toLocaleString()}단어)
          </h2>
        </div>
        <span className="section-sub">Day를 눌러 분할 범위와 모드를 고르세요</span>
      </div>

      <div className="day-grid">
        {dataset.days.map((day) => {
          let k = 0;
          let v = 0;
          let u = 0;
          for (const w of day.words) {
            const p = progress[w.id];
            if (!p) continue;
            if (p.level === 'known') k++;
            else if (p.level === 'vague') v++;
            else u++;
          }
          const kPct = (k / day.count) * 100;
          const vPct = (v / day.count) * 100;
          const uPct = (u / day.count) * 100;
          const isSelected = day.day === selectedDay;

          return (
            <button
              key={day.day}
              className={`day-card ${isSelected ? 'selected' : ''}`}
              onClick={() => {
                setSelectedDay(day.day);
                setSelectedSplit('all');
              }}
            >
              <div className="day-top">
                <span className="day-num">DAY {String(day.day).padStart(2, '0')}</span>
                <span className="day-pct">{Math.round(kPct)}%</span>
              </div>
              <div className="day-title">{day.title}</div>
              <div className="bar-track" style={{ height: 5 }}>
                <div className="bar-seg-known" style={{ width: `${kPct}%` }} />
                <div className="bar-seg-vague" style={{ width: `${vPct}%` }} />
                <div className="bar-seg-unknown" style={{ width: `${uPct}%` }} />
              </div>
              <div className="day-meta">
                <span>{day.count}단어</span>
                <span>{(day.enrichedCount ?? 0) > 0 ? '예문 포함' : '원문'}</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
