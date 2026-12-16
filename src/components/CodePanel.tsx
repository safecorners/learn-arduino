'use client';

import { useEffect, useMemo, useRef } from 'react';
import type { Lesson, Values } from '@/lessons/types';
import { followsChange, type ChangedFrom } from '@/lib/controls';
import { fill, parseSketch, templateValues } from '@/lib/sketch';
import { useStore, type Store } from '@/lib/store';

/** 실행 중인 줄: snippet이 들어 있는 nth번째 줄 */
export interface ActiveLine {
  snippet: string;
  nth: number;
}

/** 방금 바꾼 값. seq는 바꿀 때마다 늘어서, 같은 줄이라도 강조 애니메이션이 다시 시작돼요. */
export interface Flash {
  key: string;
  seq: number;
  /** 값이 바뀌면서 내용이 달라진 줄 번호(0부터) */
  newLines: number[];
  /** 바꾼 곳: 수업 패널의 조절기(panel), 3D 화면 위 조작 카드의 조절기(card) */
  from: ChangedFrom;
}

/** el이나 그 조상 가운데 페이지와 따로 스크롤되는 영역이 있는지. 넓은 배치에서 코드가 다 들어가지 않으면 코드 칸(el) 자신이에요. */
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
  /** 코드 안의 값 버튼을 눌렀을 때. nth: 코드에 나오는 그 값의 버튼 가운데 몇 번째인지(0부터) */
  onParamClick(key: string, nth: number): void;
}

/** 스케치를 문법 강조해서 보여 줘요. 값은 누를 수 있는 버튼이고, 실행 중인 줄을 강조해요. */
export function CodePanel({ lesson, values, flash, active, onParamClick }: CodePanelProps) {
  const root = useRef<HTMLPreElement>(null);
  const running = useStore(active);
  const lines = useMemo(() => parseSketch(lesson.code ?? ''), [lesson]);
  // 실험 값에 수업이 만든 값(주석에 적는 초 단위 시간 등)을 더해 채워요.
  const filled = templateValues(lesson, values);
  const texts = lines.map((line) => fill(line.raw, filled));

  let activeIndex = -1;
  if (running) {
    let seen = 0;
    activeIndex = texts.findIndex((text) => text.includes(running.snippet) && seen++ === running.nth);
  }

  // 바꾼 값의 버튼(없으면 처음 바뀐 줄)이 보이는 곳까지 옮겨요.
  useEffect(() => {
    if (!flash) return;
    const el = root.current;
    const target = el?.querySelector('.code-param.is-flash') ?? el?.querySelector('.line.is-new');
    if (!el || !target) return;
    // 조작 카드에서 바꿨는데 코드가 페이지와 함께 스크롤되는 배치(좁은 화면)라면 옮기지 않아요. 코드의 줄은 강조만 돼요.
    if (!followsChange(flash.from, hasOwnScroller(el))) return;
    target.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [flash]);

  let flashed = false; // 같은 값이 여러 번 나오면 첫 번째 버튼만 깜빡여요.
  const counts: Record<string, number> = {}; // 값마다 지금까지 그린 버튼의 수
  return (
    <pre className="code" id="code" aria-label="아두이노 코드" ref={root}>
      {lines.map((line, i) => {
        const isNew = flash?.newLines.includes(i) ?? false;
        const className = `line${i === activeIndex ? ' is-active' : ''}${isNew ? ' is-new' : ''}`;
        return (
          <div key={isNew ? `${i}:${flash!.seq}` : i} className={className} data-text={texts[i]}>
            <span className="ln" aria-hidden="true">
              {i + 1}
            </span>
            {/* 줄의 글. 창보다 긴 줄은 이 안에서 줄을 바꿔요. */}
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
                // 수업이 만든 값과 주석 안의 값은 바꿀 수 있는 단추가 아니라 글자로 보여 줘요.
                if (!param || part.comment) {
                  const text = String(filled[key] ?? '');
                  return part.comment ? (
                    <span key={j} className="tok-comment">
                      {text}
                    </span>
                  ) : (
                    text
                  );
                }
                const flashSeq = !flashed && flash?.key === key ? flash.seq : null;
                const flashing = flashSeq !== null;
                if (flashing) flashed = true;
                const nth = counts[key] ?? 0;
                counts[key] = nth + 1;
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
