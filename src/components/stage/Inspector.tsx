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
  /** 이 카드에서 바꾸는 값: 이 부품을 조작하는 값이 먼저, 이 부품과 짝인 스케치 값이 뒤 */
  params: readonly Param[];
  values: Values;
  /** 이 부품에 닿는 전선 */
  wires: readonly WireInfo[];
  /** 열자마자 초점을 줄 조절기 (코드의 값 단추로 열었을 때). nonce가 바뀌면 다시 가요. */
  focusKey?: string;
  nonce?: number;
  /** 스케치가 있는 수업이면 실행 상태. 없으면 실행 단추를 보여 주지 않아요. */
  running: boolean | null;
  /** 값이 없는 설명 카드인지 (보드의 작은 부품, 점퍼선). 읽을 것이 글뿐이라서 좁은 화면에서도 긴 설명을 보여 줘요. */
  isNote?: boolean;
  /** 점퍼선의 설명 카드이면 그 선. 잇는 두 곳을 배선 안내처럼 보여 줘요. */
  ends?: WireInfo;
  /** 카드의 끝에 더 놓을 것 (작은 부품의 목록) */
  children?: ReactNode;
  ref?: Ref<HTMLElement>;
  onChange(key: string, value: Value): void;
  onReset(): void;
  /** 없으면 "여기로 확대"를 보여 주지 않아요(좁은 화면은 카드를 열 때 이미 그만큼 다가가요). */
  onZoom?(): void;
  /** 설명 카드에서 "UNO 보드" 조작 카드로 가요. 그 카드가 없는 수업에서는 없어요. */
  onOpenBoard?(): void;
  onToggleRun(): void;
  onClose(): void;
  /** 전선에 마우스를 올리거나 초점을 줬을 때. 3D 화면에서 그 핀을 가리켜요. */
  onPointWire(wire: WireInfo | null): void;
}

/** "이어진 선"의 한 줄. 마우스를 올리거나 초점을 주면 3D 화면에서 그 핀을 가리켜요. */
function WireRow({ wire, onPoint }: { wire: WireInfo; onPoint: InspectorProps['onPointWire'] }) {
  const pointing = useRef(false);
  const point = (on: boolean) => {
    pointing.current = on;
    onPoint(on ? wire : null);
  };
  // 줄이 사라지면(카드를 닫거나 다른 부품으로 바꿔서) 벗어났다는 것(leave, blur)이 오지 않아요.
  // 이 줄이 켜 둔 표시를 여기서 꺼요. 끄지 않으면 카드가 없는데도 핀 표시가 남아요.
  const forget = useEffectEvent(() => {
    if (pointing.current) point(false);
  });
  useEffect(() => () => forget(), []);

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

/**
 * 조작 카드: 3D 화면에서 고른 부품의 설명, 그 부품을 조작하는 값과 그 부품과 짝인 스케치 값, 그 부품에 닿는 전선을 보여 줘요.
 * 3D 화면이 있으면 값을 바꾸는 자리는 여기뿐이에요.
 * 카드가 따로 없는 보드의 작은 부품과 점퍼선은 같은 자리에 글만 있는 설명 카드로 떠요 (isNote).
 * 화면을 막지 않는 대화상자라서, 떠 있는 동안에도 3D 화면과 수업 패널을 쓸 수 있어요.
 */
export function Inspector({
  part,
  params,
  values,
  wires,
  focusKey,
  nonce,
  running,
  isNote = false,
  ends,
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

  // 카드가 열리면 카드 전체가 보이는 곳까지 가요(이미 다 보이면 그대로). 좁은 배치에서는 3D 화면이 페이지와 함께 스크롤돼서
  // 카드가 화면 밖에 걸릴 수 있어요. 코드의 값 단추로 열었으면 그 조절기에 초점도 주고, 카드가 이미 열려 있어도 누를 때마다 다시 가요.
  useEffect(() => {
    // 조절기가 먼저, 카드가 나중이에요. 차례가 바뀌면 조절기 쪽이 이겨서 카드의 머리가 화면 밖에 남아요.
    if (focusKey) revealParam(body.current, focusKey);
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    body.current?.closest('.inspector')?.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
  }, [focusKey, nonce]);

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
        {ends ? (
          <p className="wire-told" style={wireColor(ends.color)}>
            <span className="wire-pin">{pinLabel(ends.pin)}</span>
            <span className="wire-line" aria-hidden="true" />
            <b>{ends.to}</b>
          </p>
        ) : null}
        {part.about ? <p className="inspector-about">{part.about}</p> : null}
        {part.areas ? (
          // 설명이 구역마다 따로인 부분(디지털 핀의 두 줄): 구역의 이름과 설명을 차례로 보여 줘요.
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
