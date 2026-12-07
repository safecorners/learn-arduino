'use client';

import { useImperativeHandle, useRef, type CSSProperties, type Ref } from 'react';
import type { CircuitView } from '@/circuit/types';
import { isVisible, type Lesson, type Param, type Value, type Values } from '@/lessons/types';

export interface ParamPanelHandle {
  /** 해당 조절기로 옮겨 가서 눈에 띄게 해요 (코드의 값 버튼을 눌렀을 때). */
  focus(key: string): void;
}

interface ParamPanelProps {
  lesson: Lesson;
  values: Values;
  /** 지금 회로 보기. 그 보기에서만 쓰는 값(예: 브레드보드의 LED 색)을 가려요. */
  view: CircuitView | undefined;
  onChange(key: string, value: Value): void;
  ref?: Ref<ParamPanelHandle>;
}

/** 수업의 파라미터를 슬라이더, 스위치, 선택 버튼으로 그려요. */
export function ParamPanel({ lesson, values, view, onChange, ref }: ParamPanelProps) {
  const root = useRef<HTMLDivElement>(null);

  useImperativeHandle(
    ref,
    () => ({
      focus(key) {
        const row = root.current?.querySelector<HTMLElement>(`.param-row[data-param="${key}"]`);
        if (!row) return;
        row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        row.querySelector<HTMLElement>('input, button')?.focus();
        // 한 번 반짝이는 표시예요. 클래스를 뗐다 붙여서 애니메이션을 처음부터 다시 시작해요.
        row.classList.remove('is-pulse');
        void row.offsetWidth;
        row.classList.add('is-pulse');
      },
    }),
    [],
  );

  return (
    <div id="param-list" ref={root}>
      {lesson.params.map((param) =>
        isVisible(param, values, view) ? (
          <div key={param.key} className="param-row" data-param={param.key}>
            <ParamControl param={param} value={values[param.key]} onChange={onChange} />
          </div>
        ) : null,
      )}
    </div>
  );
}

interface ParamControlProps {
  param: Param;
  value: Value;
  onChange(key: string, value: Value): void;
}

function ParamControl({ param, value, onChange }: ParamControlProps) {
  const id = `param-${param.key}`;

  if (param.type === 'range') {
    return (
      <>
        <label htmlFor={id}>{param.label}</label>
        <output htmlFor={id}>{param.unit ? `${value} ${param.unit}` : String(value)}</output>
        <input
          type="range"
          id={id}
          min={param.min}
          max={param.max}
          step={param.step}
          value={Number(value)}
          onChange={(e) => onChange(param.key, Number(e.target.value))}
        />
      </>
    );
  }

  if (param.type === 'toggle') {
    return (
      <label className="switch">
        <input type="checkbox" id={id} checked={Boolean(value)} onChange={(e) => onChange(param.key, e.target.checked)} />
        <span>{param.label}</span>
      </label>
    );
  }

  const note = param.options.find((o) => o.value === value)?.note;
  return (
    <>
      <span className="param-label" id={id}>
        {param.label}
      </span>
      <div className="segmented" role="radiogroup" aria-labelledby={id}>
        {param.options.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={option.value === value}
            style={option.color ? ({ '--swatch': option.color } as CSSProperties) : undefined}
            onClick={() => onChange(param.key, option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
      {note ? <p className="param-note">{note}</p> : null}
    </>
  );
}
