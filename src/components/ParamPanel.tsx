'use client';

import type { CSSProperties } from 'react';
import type { HoldParam, Param, Value, Values } from '@/lessons/types';

/**
 * root 안에서 값의 조절기를 찾아 옮겨 가고 한 번 반짝여요 (코드의 값 버튼을 눌렀을 때).
 * 찾았는지를 돌려줘요.
 */
export function revealParam(root: ParentNode | null | undefined, key: string): boolean {
  const row = root?.querySelector<HTMLElement>(`.param-row[data-param="${CSS.escape(key)}"]`);
  if (!row) return false;
  row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  row.querySelector<HTMLElement>('input, button')?.focus({ preventScroll: true });
  // 클래스를 뗐다 붙여서 애니메이션을 처음부터 다시 시작해요.
  row.classList.remove('is-pulse');
  void row.offsetWidth;
  row.classList.add('is-pulse');
  return true;
}

interface ParamPanelProps {
  /** 보여 줄 값. 어디에 놓을지는 routeParams()가 정해요. */
  params: readonly Param[];
  values: Values;
  onChange(key: string, value: Value): void;
}

/** 값을 슬라이더, 스위치, 선택 버튼, 누르는 단추로 그려요. */
export function ParamPanel({ params, values, onChange }: ParamPanelProps) {
  return (
    <div className="param-list" id="param-list">
      {params.map((param) => (
        <div key={param.key} className="param-row" data-param={param.key}>
          <ParamControl param={param} value={values[param.key]} onChange={onChange} />
        </div>
      ))}
    </div>
  );
}

/** 조절기가 놓인 자리: 수업 패널(스케치 값, 측정 기록, 전이도 판)이나 부품의 조작 카드 */
type ParamScope = 'panel' | 'card';

/**
 * 조절기의 DOM id. 부품과 짝인 스케치 값은 수업 패널과 조작 카드에 함께 보여서 자리에 따라 나눠요.
 * 수업 패널은 `param-<key>`, 조작 카드는 `card-param-<key>`예요.
 */
const paramId = (key: string, scope: ParamScope = 'panel') => (scope === 'card' ? `card-param-${key}` : `param-${key}`);

interface ParamControlProps {
  param: Param;
  value: Value;
  onChange(key: string, value: Value): void;
  scope?: ParamScope;
}

/** 값 하나의 조절기. 수업 패널의 "스케치 값"과 3D 화면의 조작 카드가 함께 써요. */
export function ParamControl({ param, value, onChange, scope }: ParamControlProps) {
  const id = paramId(param.key, scope);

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

  if (param.type === 'hold') return <HoldControl id={id} param={param} held={Boolean(value)} onChange={onChange} />;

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

interface HoldControlProps {
  id: string;
  param: HoldParam;
  held: boolean;
  onChange(key: string, value: Value): void;
}

/**
 * 누르고 있는 동안만 눌리는 단추예요 (버튼 부품).
 * 포인터는 누른 채 단추 밖으로 나가도 떼기 전까지 눌려 있고, 키보드는 스페이스나 엔터를 누르고 있는 동안이에요.
 */
function HoldControl({ id, param, held, onChange }: HoldControlProps) {
  const press = () => onChange(param.key, true);
  const release = () => onChange(param.key, false);
  const isPressKey = (key: string) => key === ' ' || key === 'Enter';

  return (
    <>
      <span className="param-label" id={`${id}-label`}>
        {param.label}
      </span>
      <button
        type="button"
        id={id}
        className={held ? 'hold is-held' : 'hold'}
        aria-pressed={held}
        aria-labelledby={`${id}-label ${id}`}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          press();
        }}
        onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={release}
        onKeyDown={(e) => {
          if (!isPressKey(e.key)) return;
          // 스페이스로 화면이 내려가거나, 단추가 "눌렀다 뗀" 것으로 처리되지 않게 해요.
          e.preventDefault();
          if (!e.repeat) press();
        }}
        onKeyUp={(e) => {
          if (isPressKey(e.key)) release();
        }}
        onBlur={release}
        // 터치로 길게 눌러도 메뉴가 뜨지 않게 해요.
        onContextMenu={(e) => e.preventDefault()}
      >
        {param.action}
      </button>
      {param.note ? <p className="param-note">{param.note}</p> : null}
    </>
  );
}
