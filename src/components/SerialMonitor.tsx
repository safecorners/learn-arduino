'use client';

import { useLayoutEffect, useRef } from 'react';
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

/**
 * 스케치가 시리얼로 보낸 글을 보여 줘요. 머리의 통신 속도는 실제 IDE의 시리얼 모니터에서 맞춰야 하는 값이에요.
 * Serial을 쓰지 않는 스케치는 실제 모니터에 아무것도 보내지 않아서, 이 창은 "실행 기록"(핀이 바뀐 것)이 돼요.
 */
export function SerialMonitor({ lines, state, baud }: SerialMonitorProps) {
  const items = useStore(lines);
  const box = useRef<HTMLDivElement>(null);

  // 새 줄이 오면 맨 아래를 보여 줘요.
  useLayoutEffect(() => {
    const el = box.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [items]);

  return (
    <div className="serial" data-mode={baud === null ? 'log' : 'serial'}>
      <div className="serial-head">
        <span className="serial-title">
          <span id="serial-title">{baud === null ? '실행 기록' : '시리얼 모니터'}</span>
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
      <div className="serial-lines" id="serial-lines" aria-live="polite" ref={box}>
        {items.map((line) => (
          <div key={line.id} data-kind={line.kind}>
            {line.text}
          </div>
        ))}
      </div>
    </div>
  );
}
