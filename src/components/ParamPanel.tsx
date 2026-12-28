'use client';

import type { CSSProperties } from 'react';
import type { Param, Value, Values } from '@/lessons/types';

const readLayoutToRestartAnimation = (el: HTMLElement) => void el.offsetWidth;

export function revealParam(root: ParentNode | null | undefined, key: string): boolean {
  const row = root?.querySelector<HTMLElement>(`.param-row[data-param="${CSS.escape(key)}"]`);
  if (!row) return false;
  row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  row.querySelector<HTMLElement>('input, button')?.focus({ preventScroll: true });
  row.classList.remove('is-pulse');
  readLayoutToRestartAnimation(row);
  row.classList.add('is-pulse');
  return true;
}

interface ParamPanelProps {
  params: readonly Param[];
  values: Values;
  onChange(key: string, value: Value): void;
}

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

type ParamScope = 'panel' | 'card';

const paramDomId = (key: string, scope: ParamScope = 'panel') => (scope === 'card' ? `card-param-${key}` : `param-${key}`);

interface ParamControlProps {
  param: Param;
  value: Value;
  onChange(key: string, value: Value): void;
  scope?: ParamScope;
}

export function ParamControl({ param, value, onChange, scope }: ParamControlProps) {
  const id = paramDomId(param.key, scope);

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
