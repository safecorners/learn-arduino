'use client';

import { useEffect, useMemo, useRef } from 'react';
import type { Lesson, Values } from '@/lessons/types';
import { followsChange, type ChangedFrom } from '@/lib/controls';
import { fill, parseSketch, templateValues } from '@/lib/sketch';
import { useStore, type Store } from '@/lib/store';

export interface ActiveLine {
  snippet: string;
  nth: number;
}

export interface Flash {
  key: string;
  seq: number;
  newLineIndexes: number[];
  from: ChangedFrom;
}

function hasOwnScroller(el: Element | null): boolean {
  for (let node = el; node && node !== document.body && node !== document.documentElement; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if ((overflowY === 'auto' || overflowY === 'scroll') && node.scrollHeight > node.clientHeight) return true;
  }
  return false;
}

interface CodePanelProps {
  lesson: Lesson;
  values: Values;
  flash: Flash | null;
  active: Store<ActiveLine | null>;
  onParamClick(key: string, nth: number): void;
}

export function CodePanel({ lesson, values, flash, active, onParamClick }: CodePanelProps) {
  const root = useRef<HTMLPreElement>(null);
  const running = useStore(active);
  const lines = useMemo(() => parseSketch(lesson.code ?? ''), [lesson]);
  const valuesWithDerived = templateValues(lesson, values);
  const texts = lines.map((line) => fill(line.raw, valuesWithDerived));

  let activeIndex = -1;
  if (running) {
    let seen = 0;
    activeIndex = texts.findIndex((text) => text.includes(running.snippet) && seen++ === running.nth);
  }

  useEffect(() => {
    if (!flash) return;
    const el = root.current;
    const target = el?.querySelector('.code-param.is-flash') ?? el?.querySelector('.line.is-new');
    if (!el || !target) return;
    if (!followsChange(flash.from, hasOwnScroller(el))) return;
    target.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [flash]);

  let firstButtonFlashed = false;
  const buttonsSoFar: Record<string, number> = {};
  return (
    <pre className="code" id="code" aria-label="아두이노 코드" ref={root}>
      {lines.map((line, i) => {
        const isNew = flash?.newLineIndexes.includes(i) ?? false;
        const className = `line${i === activeIndex ? ' is-active' : ''}${isNew ? ' is-new' : ''}`;
        return (
          <div key={isNew ? `${i}:${flash!.seq}` : i} className={className} data-text={texts[i]}>
            <span className="ln" aria-hidden="true">
              {i + 1}
            </span>
            <span className="src">
              {line.parts.map((part, j) => {
                if (part.type === 'code') {
                  return part.tokens.map((token, k) =>
                    token.kind ? (
                      <span key={`${j}:${k}`} className={`tok-${token.kind}`}>
                        {token.text}
                      </span>
                    ) : (
                      token.text
                    ),
                  );
                }
                const { key } = part;
                const param = lesson.params.find((p) => p.key === key);
                if (!param || part.comment) {
                  const text = String(valuesWithDerived[key] ?? '');
                  return part.comment ? (
                    <span key={j} className="tok-comment">
                      {text}
                    </span>
                  ) : (
                    text
                  );
                }
                const flashSeq = !firstButtonFlashed && flash?.key === key ? flash.seq : null;
                const flashing = flashSeq !== null;
                if (flashing) firstButtonFlashed = true;
                const nth = buttonsSoFar[key] ?? 0;
                buttonsSoFar[key] = nth + 1;
                const label = param.label;
                return (
                  <button
                    key={flashing ? `${j}:${flashSeq}` : j}
                    type="button"
                    className={flashing ? 'code-param is-flash' : 'code-param'}
                    data-param={key}
                    title={`${label} 바꾸기`}
                    onClick={() => onParamClick(key, nth)}
                  >
                    {String(values[key] ?? '')}
                  </button>
                );
              })}
            </span>
          </div>
        );
      })}
    </pre>
  );
}
