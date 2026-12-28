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

interface Drag {
  startY: number;
  startHeight: number;
  chosenHeight: number;
}

const TITLE = '실행 기록';

export function SerialMonitor({ lines, state }: SerialMonitorProps) {
  const items = useStore(lines);
  const linesBox = useRef<HTMLDivElement>(null);
  const savedHeight = layoutOf(usePersistent(savedLayout)).serialHeight;
  const [drag, setDrag] = useState<Drag | null>(null);
  const chosenHeight = drag?.chosenHeight ?? savedHeight;
  const visibleHeight = () => Math.round(linesBox.current?.getBoundingClientRect().height ?? chosenHeight);

  useLayoutEffect(() => {
    const el = linesBox.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [items]);

  const heightBeforeResize = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (heightBeforeResize.current === null || !linesBox.current) return;
    const grown = Math.round(linesBox.current.getBoundingClientRect().height) - heightBeforeResize.current;
    heightBeforeResize.current = null;
    document.scrollingElement?.scrollBy({ top: grown, behavior: 'instant' });
    linesBox.current.scrollTop = linesBox.current.scrollHeight;
  }, [chosenHeight]);

  function saveHeight(next: number) {
    heightBeforeResize.current = visibleHeight();
    savedLayout.set({ ...layoutOf(savedLayout.get()), serialHeight: next });
  }

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ startY: e.clientY, startHeight: visibleHeight(), chosenHeight });
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (!drag) return;
    const next = dragSerialHeight(drag.startHeight, e.clientY - drag.startY, savedHeight);
    if (next === drag.chosenHeight) return;
    heightBeforeResize.current = visibleHeight();
    setDrag({ ...drag, chosenHeight: next });
  }

  function endDrag(keep: boolean) {
    if (!drag) return;
    if (keep && drag.chosenHeight !== savedHeight) savedLayout.set({ ...layoutOf(savedLayout.get()), serialHeight: drag.chosenHeight });
    else if (!keep && drag.chosenHeight !== savedHeight) heightBeforeResize.current = visibleHeight();
    setDrag(null);
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const next =
      e.key === 'ArrowUp'
        ? stepSerialHeight(visibleHeight(), 1, chosenHeight)
        : e.key === 'ArrowDown'
          ? stepSerialHeight(visibleHeight(), -1, chosenHeight)
          : e.key === 'Home'
            ? SERIAL_HEIGHT.min
            : e.key === 'End'
              ? SERIAL_HEIGHT.max
              : e.key === 'Enter'
                ? SERIAL_HEIGHT.base
                : null;
    if (next === null) return;
    e.preventDefault();
    if (next !== chosenHeight) saveHeight(next);
  }

  return (
    <div className="serial">
      <div
        className={drag ? 'serial-grip is-dragging' : 'serial-grip'}
        id="serial-grip"
        role="separator"
        aria-orientation="horizontal"
        aria-label={`${TITLE} 높이`}
        aria-controls="serial-lines"
        aria-valuenow={chosenHeight}
        aria-valuemin={SERIAL_HEIGHT.min}
        aria-valuemax={SERIAL_HEIGHT.max}
        aria-valuetext={`${chosenHeight}픽셀`}
        tabIndex={0}
        title="끌어서 높이를 바꿔요. 두 번 누르면 기본 높이예요."
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={() => endDrag(true)}
        onPointerCancel={() => endDrag(false)}
        onDoubleClick={() => {
          if (savedHeight !== SERIAL_HEIGHT.base) saveHeight(SERIAL_HEIGHT.base);
        }}
        onKeyDown={onKeyDown}
      />
      <div className="serial-head">
        <span id="serial-title">{TITLE}</span>
        <span className="serial-status" id="serial-status" data-state={state}>
          {STATUS[state]}
        </span>
      </div>
      <div className="serial-lines" id="serial-lines" aria-live="polite" ref={linesBox} style={{ height: chosenHeight }}>
        {items.map((line) => (
          <div key={line.id}>{line.text}</div>
        ))}
      </div>
    </div>
  );
}
