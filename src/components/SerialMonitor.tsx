'use client';

import { useLayoutEffect, useRef } from 'react';
import { useStore, type Store } from '@/lib/store';
import type { RunState } from '@/sim/runner';

export interface SerialLine {
  id: number;
  text: string;
}
export const MAX_SERIAL_LINES = 60;
export const NO_LINES: SerialLine[] = [];

const STATUS: Record<RunState, string> = { idle: '대기', uploading: '업로드 중', running: '실행 중' };

export function SerialMonitor({ lines, state }: { lines: Store<SerialLine[]>; state: RunState }) {
  const items = useStore(lines);
  const box = useRef<HTMLDivElement>(null);

  // 새 줄이 오면 맨 아래를 보여 줘요.
  useLayoutEffect(() => {
    const el = box.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [items]);

  return (
    <div className="serial">
      <div className="serial-head">
        <span>시리얼 모니터</span>
        <span className="serial-status" id="serial-status" data-state={state}>
          {STATUS[state]}
        </span>
      </div>
      <div className="serial-lines" id="serial-lines" aria-live="polite" ref={box}>
        {items.map((line) => (
          <div key={line.id}>{line.text}</div>
        ))}
      </div>
    </div>
  );
}
