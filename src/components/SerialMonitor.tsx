'use client';

import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { dragSerialHeight, layoutOf, SERIAL_HEIGHT, stepSerialHeight } from '@/lib/layout';
import { savedLayout, usePersistent } from '@/lib/persist';
import { useStore, type Store } from '@/lib/store';
import type { RunState } from '@/sim/runner';

export interface SerialLine {
  id: number;
  text: string;
  /** note: 앱이 알리는 글(업로드 안내, 실행 기록), serial: 스케치가 시리얼로 보낸 글 */
  kind: 'note' | 'serial';
}
export const MAX_SERIAL_LINES = 60;
export const NO_LINES: SerialLine[] = [];

const STATUS: Record<RunState, string> = { idle: '대기', uploading: '업로드 중', running: '실행 중' };

interface SerialMonitorProps {
  lines: Store<SerialLine[]>;
  state: RunState;
  /** 스케치가 Serial.begin()으로 정한 속도. Serial을 쓰지 않는 스케치는 null이에요. */
  baud: number | null;
}

/** 손잡이를 끄는 중: 잡은 곳(화면의 y)과 그때의 높이, 지금 높이 */
interface Drag {
  fromY: number;
  from: number;
  height: number;
}

/** 위로 올라가며 실제로 넘쳐서 스크롤되는 영역을 찾아요. 없으면 페이지예요(좁은 배치). */
function scrollerOf(el: HTMLElement | null): Element | null {
  for (let node = el?.parentElement; node && node !== document.body; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if ((overflowY === 'auto' || overflowY === 'scroll') && node.scrollHeight > node.clientHeight) return node;
  }
  return document.scrollingElement;
}

/**
 * 스케치가 시리얼로 보낸 글을 보여 줘요. 머리의 통신 속도는 실제 IDE의 시리얼 모니터에서 맞춰야 하는 값이에요.
 * Serial을 쓰지 않는 스케치는 실제 모니터에 아무것도 보내지 않아서, 이 창은 "실행 기록"(핀이 바뀐 것)이 돼요.
 * 위쪽 가장자리의 손잡이로 높이를 바꿔요. 높이는 모든 수업이 함께 쓰고 저장돼요.
 */
export function SerialMonitor({ lines, state, baud }: SerialMonitorProps) {
  const items = useStore(lines);
  const box = useRef<HTMLDivElement>(null);
  const saved = layoutOf(usePersistent(savedLayout)).serialHeight;
  // 끄는 동안의 높이는 여기에만 두고, 놓을 때 저장해요 (끄는 내내 localStorage에 쓰지 않게).
  const [drag, setDrag] = useState<Drag | null>(null);
  const height = drag?.height ?? saved;
  const title = baud === null ? '실행 기록' : '시리얼 모니터';

  // 새 줄이 오면 맨 아래를 보여 줘요.
  useLayoutEffect(() => {
    const el = box.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [items]);

  // 손잡이로 높이를 바꾸면 칸의 아래쪽이 제자리에 있게 둘레의 스크롤을 그만큼 옮겨요.
  // 그래야 손잡이가 끄는 손을 따라오고, 키보드로 높였을 때 늘어난 곳이 화면 밖으로 나가지 않아요.
  const shown = useRef(height);
  const byHand = useRef(false);
  useLayoutEffect(() => {
    const grown = height - shown.current;
    shown.current = height;
    if (!grown || !byHand.current) return;
    byHand.current = false;
    scrollerOf(box.current)?.scrollBy({ top: grown, behavior: 'instant' });
    // 줄이 보이는 칸도 맨 아래(가장 새 줄)를 그대로 보여 줘요.
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [height]);

  function save(next: number) {
    byHand.current = true;
    savedLayout.set({ ...layoutOf(savedLayout.get()), serialHeight: next });
  }

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ fromY: e.clientY, from: height, height });
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (!drag) return;
    const next = dragSerialHeight(drag.from, e.clientY - drag.fromY);
    if (next === drag.height) return;
    byHand.current = true;
    setDrag({ ...drag, height: next });
  }

  /** 놓으면 저장하고, 끌기가 끊기면(다른 창으로 넘어감 등) 끌기 전 높이로 돌아가요. */
  function endDrag(keep: boolean) {
    if (!drag) return;
    if (keep && drag.height !== saved) savedLayout.set({ ...layoutOf(savedLayout.get()), serialHeight: drag.height });
    else if (!keep && drag.height !== saved) byHand.current = true;
    setDrag(null);
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const next =
      e.key === 'ArrowUp'
        ? stepSerialHeight(height, 1)
        : e.key === 'ArrowDown'
          ? stepSerialHeight(height, -1)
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
    <div className="serial" data-mode={baud === null ? 'log' : 'serial'}>
      {/* 높이 손잡이: 끌거나, 초점을 두고 위 · 아래 방향키로 바꿔요. 두 번 누르면(또는 Enter) 기본 높이예요. */}
      <div
        className={drag ? 'serial-grip is-dragging' : 'serial-grip'}
        id="serial-grip"
        role="separator"
        aria-orientation="horizontal"
        aria-label={`${title} 높이`}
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
        <span className="serial-title">
          <span id="serial-title">{title}</span>
          {baud === null ? null : (
            <span className="serial-baud" id="serial-baud" title="실제 시리얼 모니터의 속도를 이 값에 맞춰요">
              {baud} baud
            </span>
          )}
        </span>
        <span className="serial-status" id="serial-status" data-state={state}>
          {STATUS[state]}
        </span>
      </div>
      <div className="serial-lines" id="serial-lines" aria-live="polite" ref={box} style={{ height }}>
        {items.map((line) => (
          <div key={line.id} data-kind={line.kind}>
            {line.text}
          </div>
        ))}
      </div>
    </div>
  );
}
