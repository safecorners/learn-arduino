'use client';

import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { dragSerialHeight, layoutOf, SERIAL_HEIGHT, stepSerialHeight } from '@/lib/layout';
import { savedLayout, usePersistent } from '@/lib/persist';
import { useStore, type Store } from '@/lib/store';
import type { RunState } from '@/sim/runner';

export interface SerialLine {
  id: number;
  text: string;
}
export const MAX_SERIAL_LINES = 60;
export const NO_LINES: SerialLine[] = [];

const STATUS: Record<RunState, string> = { idle: '대기', uploading: '업로드 중', running: '실행 중' };

interface SerialMonitorProps {
  lines: Store<SerialLine[]>;
  state: RunState;
}

/** 손잡이를 끄는 중: 잡은 곳(화면의 y)과 그때 보이던 높이, 지금 높이 */
interface Drag {
  fromY: number;
  from: number;
  height: number;
}

/** 위로 올라가며 실제로 넘쳐서 스크롤되는 영역을 찾아요(아주 낮은 창의 수업 패널). 없으면 페이지예요(좁은 배치). */
function scrollerOf(el: HTMLElement | null): Element | null {
  for (let node = el?.parentElement; node && node !== document.body; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if ((overflowY === 'auto' || overflowY === 'scroll') && node.scrollHeight > node.clientHeight) return node;
  }
  return document.scrollingElement;
}

/** 실행 기록의 이름. 손잡이의 이름에도 써요. */
const TITLE = '실행 기록';

/**
 * 실행 기록: 업로드 안내와 핀이 바뀐 것을 한 줄씩 보여 줘요.
 * 위쪽 가장자리의 손잡이로 높이를 바꿔요. 높이는 모든 수업이 함께 쓰고 저장돼요.
 */
export function SerialMonitor({ lines, state }: SerialMonitorProps) {
  const items = useStore(lines);
  const box = useRef<HTMLDivElement>(null);
  const saved = layoutOf(usePersistent(savedLayout)).serialHeight;
  // 끄는 동안의 높이는 여기에만 두고, 놓을 때 저장해요 (끄는 내내 localStorage에 쓰지 않게).
  const [drag, setDrag] = useState<Drag | null>(null);
  const height = drag?.height ?? saved;
  /** 지금 보이는 높이. 낮은 창의 넓은 배치에서는 자리가 모자라서 정한 높이(height)보다 낮을 수 있어요. 손잡이는 여기서부터 움직여요. */
  const visibleHeight = () => Math.round(box.current?.getBoundingClientRect().height ?? height);

  // 새 줄이 오면 맨 아래를 보여 줘요.
  useLayoutEffect(() => {
    const el = box.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [items]);

  /** 손잡이로 바꾸기 바로 전에 보이던 높이 */
  const before = useRef<number | null>(null);
  // 손잡이로 높이를 바꾸면 칸의 아래쪽이 제자리에 있게 둘레의 스크롤을 그만큼 옮겨요.
  // 그래야 손잡이가 끄는 손을 따라오고, 키보드로 높였을 때 늘어난 곳이 화면 밖으로 나가지 않아요.
  // 넓은 배치에서는 코드 칸이 그만큼 줄거나 늘어요. 더 줄일 수 없어서 패널이 넘칠 때만 옮길 것이 있어요.
  useLayoutEffect(() => {
    if (before.current === null || !box.current) return;
    const grown = Math.round(box.current.getBoundingClientRect().height) - before.current;
    before.current = null;
    scrollerOf(box.current)?.scrollBy({ top: grown, behavior: 'instant' });
    // 줄이 보이는 칸도 맨 아래(가장 새 줄)를 그대로 보여 줘요.
    box.current.scrollTop = box.current.scrollHeight;
  }, [height]);

  function save(next: number) {
    before.current = visibleHeight();
    savedLayout.set({ ...layoutOf(savedLayout.get()), serialHeight: next });
  }

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ fromY: e.clientY, from: visibleHeight(), height });
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (!drag) return;
    const next = dragSerialHeight(drag.from, e.clientY - drag.fromY);
    if (next === drag.height) return;
    before.current = visibleHeight();
    setDrag({ ...drag, height: next });
  }

  /** 놓으면 저장하고, 끌기가 끊기면(다른 창으로 넘어감 등) 끌기 전 높이로 돌아가요. */
  function endDrag(keep: boolean) {
    if (!drag) return;
    if (keep && drag.height !== saved) savedLayout.set({ ...layoutOf(savedLayout.get()), serialHeight: drag.height });
    else if (!keep && drag.height !== saved) before.current = visibleHeight();
    setDrag(null);
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const next =
      e.key === 'ArrowUp'
        ? Math.max(height, stepSerialHeight(visibleHeight(), 1)) // 자리가 모자라 더 못 높이면 정한 높이를 그대로 둬요.
        : e.key === 'ArrowDown'
          ? stepSerialHeight(visibleHeight(), -1)
          : e.key === 'Home'
            ? SERIAL_HEIGHT.min
            : e.key === 'End'
              ? SERIAL_HEIGHT.max
              : e.key === 'Enter'
                ? SERIAL_HEIGHT.base
                : null;
    if (next === null) return;
    e.preventDefault();
    if (next !== height) save(next);
  }

  return (
    <div className="serial">
      {/* 높이 손잡이: 끌거나, 초점을 두고 위 · 아래 방향키로 바꿔요. 두 번 누르면(또는 Enter) 기본 높이예요. */}
      <div
        className={drag ? 'serial-grip is-dragging' : 'serial-grip'}
        id="serial-grip"
        role="separator"
        aria-orientation="horizontal"
        aria-label={`${TITLE} 높이`}
        aria-controls="serial-lines"
        aria-valuenow={height}
        aria-valuemin={SERIAL_HEIGHT.min}
        aria-valuemax={SERIAL_HEIGHT.max}
        aria-valuetext={`${height}픽셀`}
        tabIndex={0}
        title="끌어서 높이를 바꿔요. 두 번 누르면 기본 높이예요."
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={() => endDrag(true)}
        onPointerCancel={() => endDrag(false)}
        onDoubleClick={() => {
          if (saved !== SERIAL_HEIGHT.base) save(SERIAL_HEIGHT.base);
        }}
        onKeyDown={onKeyDown}
      />
      <div className="serial-head">
        <span id="serial-title">{TITLE}</span>
        <span className="serial-status" id="serial-status" data-state={state}>
          {STATUS[state]}
        </span>
      </div>
      <div className="serial-lines" id="serial-lines" aria-live="polite" ref={box} style={{ height }}>
        {items.map((line) => (
          <div key={line.id}>{line.text}</div>
        ))}
      </div>
    </div>
  );
}
