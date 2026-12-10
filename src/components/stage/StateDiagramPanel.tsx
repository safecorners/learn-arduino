'use client';

import { forwardRef, useSyncExternalStore, type CSSProperties } from 'react';
import { diagramSnapshot, watchDiagram, type DiagramState, type DoorStateName } from '@/circuit/devices/state-diagram';
import type { Param, Value, Values } from '@/lessons/types';

/** 그림의 크기(단위). SVG가 판의 너비에 맞춰 늘어나요. */
const W = 136;
const H = 66;
const R = 11.5;
const START = { x: 8, y: 34 };
const AT: Record<DoorStateName, { x: number; y: number }> = { CLOSED: { x: 36, y: 34 }, OPEN: { x: 88, y: 34 } };
const MID = (AT.CLOSED.x + AT.OPEN.x) / 2;

const INK = '#3a2f22';
const SOFT = '#6b5f4f';
const IDLE = '#8a7e70';
const FIRED = '#d9822b';
const FIRED_TEXT = '#b3611a';
const NOW_FILL = '#1f7f77';

/** 초 단위 글: 3000 → "3초", 2500 → "2.5초" */
const seconds = (ms: number) => `${Number((ms / 1000).toFixed(1))}초`;

/** 화살촉: (x, y)에서 각 angle 쪽을 가리켜요. */
function head(x: number, y: number, angle: number, scale = 1): string {
  const len = 3.2 * scale;
  const half = 1.6 * scale;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const p = (dx: number, dy: number) => `${(x + dx).toFixed(2)},${(y + dy).toFixed(2)}`;
  return [p(0, 0), p(-len * c + half * s, -len * s - half * c), p(-len * c - half * s, -len * s + half * c)].join(' ');
}

/** 2차 베지어 화살표 */
function Arrow({ from, c, to, lit }: { from: [number, number]; c: [number, number]; to: [number, number]; lit: boolean }) {
  const color = lit ? FIRED : IDLE;
  return (
    <g>
      <path d={`M${from} Q${c} ${to}`} fill="none" stroke={color} strokeWidth={lit ? 1.1 : 0.7} strokeLinecap="round" />
      <polygon points={head(to[0], to[1], Math.atan2(to[1] - c[1], to[0] - c[0]), lit ? 1.2 : 1)} fill={color} />
    </g>
  );
}

/** "조건 / 할 일": 조건은 진하게, 할 일은 옅게. 밝힌 화살표의 글은 주황이에요. */
function Pair({ x, y, condition, action, lit, anchor = 'middle' }: { x: number; y: number; condition: string; action: string; lit: boolean; anchor?: 'middle' | 'end' }) {
  return (
    <text x={x} y={y} textAnchor={anchor} dominantBaseline="middle" className={lit ? 'is-lit' : undefined}>
      <tspan fontWeight={700} fill={lit ? FIRED_TEXT : INK}>{`${condition} / `}</tspan>
      <tspan fontWeight={500} fill={lit ? FIRED_TEXT : SOFT}>
        {action}
      </tspan>
    </text>
  );
}

function Disc({ name, korean, now, next }: { name: DoorStateName; korean: string; now: boolean; next: boolean }) {
  const { x, y } = AT[name];
  return (
    <g>
      {next ? <circle cx={x} cy={y} r={R + 2.4} fill="none" stroke={FIRED} strokeWidth={1} strokeDasharray="1.6 1.1" /> : null}
      <circle cx={x} cy={y} r={R} fill={now ? NOW_FILL : '#fbf6ea'} stroke={INK} strokeWidth={0.6} />
      <text x={x} y={y - 1.8} textAnchor="middle" dominantBaseline="middle" fontSize={4.5} fontWeight={800} fill={now ? '#ffffff' : INK}>
        {name}
      </text>
      <text x={x} y={y + 3.9} textAnchor="middle" dominantBaseline="middle" fontSize={3.6} fontWeight={600} fill={now ? '#d9f0ec' : SOFT}>
        {korean}
      </text>
    </g>
  );
}

/** 상태 전이도 그림 (SVG). 시작점 → CLOSED, CLOSED ⇄ OPEN, 시간 연장 규칙의 OPEN → OPEN */
function Diagram({ extend, state, fired, next = null, duration }: DiagramState) {
  const closing = extend ? `새 눌림 없이 ${seconds(duration)} 경과` : `${seconds(duration)} 경과`;
  const loopX = AT.OPEN.x + R - 1;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`상태 전이도. 지금 상태 ${state}.`}>
      <circle cx={START.x} cy={START.y} r={2} fill="#1c1813" />
      <text x={START.x} y={START.y + 6} textAnchor="middle" dominantBaseline="middle" fontSize={3.4} fontWeight={600} fill={SOFT}>
        시작
      </text>
      <Arrow from={[START.x + 2.4, START.y]} c={[(START.x + AT.CLOSED.x - R) / 2, START.y]} to={[AT.CLOSED.x - R - 0.5, AT.CLOSED.y]} lit={false} />
      <Arrow from={[AT.CLOSED.x + 6, AT.CLOSED.y - R + 1.6]} c={[MID, 6]} to={[AT.OPEN.x - 6.6, AT.OPEN.y - R + 1.2]} lit={fired === 'open'} />
      <Arrow from={[AT.OPEN.x - 6, AT.OPEN.y + R - 1.6]} c={[MID, H - 6]} to={[AT.CLOSED.x + 6.6, AT.CLOSED.y + R - 1.2]} lit={fired === 'close'} />
      {extend ? (
        <g>
          <path
            d={`M${loopX},${AT.OPEN.y - 5.5} C${loopX + 20},${AT.OPEN.y - 17} ${loopX + 20},${AT.OPEN.y + 17} ${loopX + 0.6},${AT.OPEN.y + 5.6}`}
            fill="none"
            stroke={fired === 'extend' ? FIRED : IDLE}
            strokeWidth={fired === 'extend' ? 1.1 : 0.7}
          />
          <polygon
            points={head(loopX + 0.6, AT.OPEN.y + 5.6, Math.atan2(5.6 - 17, 0.6 - 20), fired === 'extend' ? 1.2 : 1)}
            fill={fired === 'extend' ? FIRED : IDLE}
          />
          <g fontSize={3.8}>
            <text x={W - 2} y={17} textAnchor="end" dominantBaseline="middle" fontWeight={700} fill={fired === 'extend' ? FIRED_TEXT : INK}>
              새 버튼 눌림 /
            </text>
            <text x={W - 2} y={22} textAnchor="end" dominantBaseline="middle" fontWeight={500} fill={fired === 'extend' ? FIRED_TEXT : SOFT}>
              시작 시각 갱신
            </text>
          </g>
        </g>
      ) : null}
      <g fontSize={4}>
        <Pair x={extend ? MID - 4 : MID} y={4.2} condition="새 버튼 눌림" action="문 열기, 시작 시각 기록" lit={fired === 'open'} />
        <Pair x={MID} y={H - 3.2} condition={closing} action="문 닫기" lit={fired === 'close'} />
      </g>
      <Disc name="CLOSED" korean="닫힘" now={state === 'CLOSED'} next={next === 'CLOSED'} />
      <Disc name="OPEN" korean="열림" now={state === 'OPEN'} next={next === 'OPEN'} />
    </svg>
  );
}

/**
 * 3D 화면 위에 붙인 상태 전이도 판이에요. 수업의 동작이 상태 전이도 장치에 보낸 값을 그대로 그려요.
 * folded: 조작 카드를 연 동안(또는 좁은 화면에서 실행하는 동안)에는 지금 상태와 아랫줄만 한 줄로 보여요.
 * onToggle이 있으면 머리에 펴기/접기 단추가 보여요.
 */
export const StateDiagramPanel = forwardRef<
  HTMLElement,
  {
    folded: boolean;
    dock: 'top' | 'left';
    onToggle?: () => void;
    /** 판 안에서 고르는 값(스케치 없는 첫 수업의 규칙, 지금 상태, 일어난 일). 그림 바로 아래에 한 줄로 놓여요. */
    params?: readonly Param[];
    values?: Values;
    onChange?(key: string, value: Value): void;
    style?: CSSProperties;
  }
>(function StateDiagramPanel({ folded, dock, onToggle, params = [], values = {}, onChange, style }, ref) {
    const diagram = useSyncExternalStore(watchDiagram, diagramSnapshot, diagramSnapshot);
    const { note } = diagram;
    return (
      <section
        ref={ref}
        className={`state-panel is-${dock}${folded ? ' is-folded' : ''}`}
        id="state-panel"
        aria-label="상태 전이도"
        aria-live="polite"
        style={style}
      >
        <header>
          <b>상태 전이도</b>
          <span className={diagram.extend ? 'is-extend' : undefined}>{`규칙: ${diagram.extend ? '시간 연장' : '기본'}`}</span>
          {folded ? <em className={`state-chip is-${diagram.state.toLowerCase()}`}>{diagram.state}</em> : null}
          {onToggle ? (
            <button type="button" className="state-toggle" aria-expanded={!folded} aria-controls="state-panel" onClick={onToggle}>
              {folded ? '전이도 펴기' : '접기'}
            </button>
          ) : null}
        </header>
        {folded ? null : <Diagram {...diagram} />}
        {!folded && params.length && onChange ? (
          <div className="state-pick">
            {params.map((param) =>
              param.type === 'choice' ? (
                <label key={param.key} data-param={param.key}>
                  <span>{param.label}</span>
                  <select value={String(values[param.key])} onChange={(e) => onChange(param.key, e.target.value)}>
                    {param.options.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null,
            )}
          </div>
        ) : null}
        {note.text ? (
          <p className="state-note" style={{ color: note.color }}>
            {note.text}
            {note.tail ? <span style={{ color: note.tail.color }}>{note.tail.text}</span> : null}
          </p>
        ) : null}
      </section>
    );
});
