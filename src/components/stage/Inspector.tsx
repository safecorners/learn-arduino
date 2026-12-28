'use client';

import { useEffect, useEffectEvent, useRef, type CSSProperties, type ReactNode, type Ref } from 'react';
import { pinLabel } from '@/circuit/pins';
import type { Param, PartInfo, Value, Values, WireInfo } from '@/lessons/types';
import { InlineText } from '../InlineText';
import { ParamControl, revealParam } from '../ParamPanel';
import { Icon } from './Icon';

const wireColor = (color: string) => ({ '--wire': color }) as CSSProperties;

interface InspectorProps {
  part: PartInfo;
  params: readonly Param[];
  values: Values;
  wires: readonly WireInfo[];
  focusParamKey?: string;
  refocusNonce?: number;
  running: boolean | null;
  isNote?: boolean;
  noteWire?: WireInfo;
  children?: ReactNode;
  ref?: Ref<HTMLElement>;
  onChange(key: string, value: Value): void;
  onReset(): void;
  onZoom?(): void;
  onOpenBoard?(): void;
  onToggleRun(): void;
  onClose(): void;
  onPointWire(wire: WireInfo | null): void;
}

function WireRow({ wire, onPoint }: { wire: WireInfo; onPoint: InspectorProps['onPointWire'] }) {
  const pointing = useRef(false);
  const point = (on: boolean) => {
    pointing.current = on;
    onPoint(on ? wire : null);
  };
  const stopPointingOnRemoval = useEffectEvent(() => {
    if (pointing.current) point(false);
  });
  useEffect(() => () => stopPointingOnRemoval(), []);

  return (
    <li
      className="wire"
      style={wireColor(wire.color)}
      tabIndex={0}
      onPointerEnter={() => point(true)}
      onPointerLeave={() => point(false)}
      onFocus={() => point(true)}
      onBlur={() => point(false)}
    >
      <span className="wire-pin">{pinLabel(wire.pin)}</span>
      <span className="wire-line" aria-hidden="true" />
      <span className="wire-to">{wire.to}</span>
      <span className="wire-note">
        <b>{wire.colorName} 선</b> {wire.note}
      </span>
    </li>
  );
}

function scrollCardOverridingParamScroll(body: HTMLElement | null): void {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  body?.closest('.inspector')?.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
}

export function Inspector({
  part,
  params,
  values,
  wires,
  focusParamKey,
  refocusNonce,
  running,
  isNote = false,
  noteWire,
  children,
  ref,
  onChange,
  onReset,
  onZoom,
  onOpenBoard,
  onToggleRun,
  onClose,
  onPointWire,
}: InspectorProps) {
  const body = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (focusParamKey) revealParam(body.current, focusParamKey);
    scrollCardOverridingParamScroll(body.current);
  }, [focusParamKey, refocusNonce]);

  return (
    <section
      className={isNote ? 'inspector is-note' : 'inspector'}
      id="inspector"
      role="dialog"
      aria-labelledby="inspector-title"
      tabIndex={-1}
      ref={ref}
    >
      <header className="inspector-head">
        <span className="inspector-icon">
          <Icon name={part.icon} size={20} />
        </span>
        <h3 id="inspector-title">{part.name}</h3>
        <button type="button" className="icon-button" id="close-inspector" aria-label="카드 닫기" title="닫기 (Esc)" onClick={onClose}>
          <span aria-hidden="true">✕</span>
        </button>
      </header>
      <div className="inspector-body" ref={body}>
        {noteWire ? (
          <p className="wire-told" style={wireColor(noteWire.color)}>
            <span className="wire-pin">{pinLabel(noteWire.pin)}</span>
            <span className="wire-line" aria-hidden="true" />
            <b>{noteWire.to}</b>
          </p>
        ) : null}
        {part.about ? <p className="inspector-about">{part.about}</p> : null}
        {part.areas ? (
          <dl className="inspector-areas">
            {part.areas.map((area) => (
              <div key={area.name}>
                <dt>{area.name}</dt>
                <dd>{area.about}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        {part.detail ? (
          <p className="inspector-detail">
            <InlineText text={part.detail} />
          </p>
        ) : null}

        {params.length ? (
          <div className="inspector-params" id="part-params">
            {params.map((param) => (
              <div key={param.key} className="param-row" data-param={param.key}>
                <ParamControl param={param} value={values[param.key]} onChange={onChange} scope="card" />
              </div>
            ))}
          </div>
        ) : null}

        {wires.length ? (
          <>
            <h4>이어진 선</h4>
            <ul className="wires" aria-label="이 부품에 이어진 선">
              {wires.map((wire) => (
                <WireRow key={`${wire.pin}:${wire.to}`} wire={wire} onPoint={onPointWire} />
              ))}
            </ul>
          </>
        ) : null}
        {children}
      </div>
      {onZoom || onOpenBoard || params.length || running !== null ? (
        <footer className="inspector-actions">
          {onZoom ? (
            <button type="button" className="ghost" id="zoom-part" onClick={onZoom}>
              여기로 확대
            </button>
          ) : null}
          {onOpenBoard ? (
            <button type="button" className="ghost" id="to-board" onClick={onOpenBoard}>
              UNO 보드
            </button>
          ) : null}
          {params.length ? (
            <button type="button" className="ghost" id="reset-part" onClick={onReset}>
              기본값
            </button>
          ) : null}
          {running !== null ? (
            <button type="button" className={running ? 'primary is-running' : 'primary'} id="run-from-part" onClick={onToggleRun}>
              {running ? '■ 멈춤' : '▶ 실행해서 보기'}
            </button>
          ) : null}
        </footer>
      ) : null}
    </section>
  );
}
