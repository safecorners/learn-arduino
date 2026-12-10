"use client";

import { useEffect, useRef, type CSSProperties, type Ref } from "react";
import { wireStart } from "@/circuit/pins";
import type { Param, PartInfo, Value, Values, WireInfo } from "@/lessons/types";
import { InlineText } from "../InlineText";
import { ParamControl, revealParam } from "../ParamPanel";
import { Icon } from "./Icon";

const wireColor = (color: string) => ({ "--wire": color }) as CSSProperties;

interface InspectorProps {
  part: PartInfo;
  /** 이 부품을 조작하는 값 */
  params: readonly Param[];
  values: Values;
  /** 이 부품에 닿는 전선 */
  wires: readonly WireInfo[];
  /** 열자마자 초점을 줄 조절기 (코드의 값 단추로 열었을 때). nonce가 바뀌면 다시 가요. */
  focusKey?: string;
  nonce?: number;
  /** 스케치가 있는 수업이면 실행 상태. 없으면 실행 단추를 보여 주지 않아요. */
  running: boolean | null;
  ref?: Ref<HTMLElement>;
  onChange(key: string, value: Value): void;
  onReset(): void;
  /** 없으면 "여기로 확대"를 보여 주지 않아요(좁은 화면은 카드를 열 때 이미 그만큼 다가가요). */
  onZoom?(): void;
  onToggleRun(): void;
  onClose(): void;
  /** 전선에 마우스를 올리거나 초점을 줬을 때. 3D 화면에서 그 핀을 가리켜요. */
  onPointWire(wire: WireInfo | null): void;
}

/**
 * 조작 카드: 3D 화면에서 고른 부품의 설명, 그 부품을 조작하는 값, 그 부품에 닿는 전선을 보여 줘요.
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
  ref,
  onChange,
  onReset,
  onZoom,
  onToggleRun,
  onClose,
  onPointWire,
}: InspectorProps) {
  const body = useRef<HTMLDivElement>(null);

  // 코드의 값 단추로 열었으면 그 조절기로 가요.
  useEffect(() => {
    if (focusKey) revealParam(body.current, focusKey);
  }, [focusKey, nonce]);

  const { connector } = part;
  return (
    <section
      className="inspector"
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
        <button
          type="button"
          className="icon-button"
          id="close-inspector"
          aria-label="카드 닫기"
          title="닫기 (Esc)"
          onClick={onClose}
        >
          <span aria-hidden="true">✕</span>
        </button>
      </header>
      <div className="inspector-body" ref={body}>
        <p className="inspector-about">{part.about}</p>
        {part.detail ? (
          <p className="inspector-detail">
            <InlineText text={part.detail} />
          </p>
        ) : null}

        {params.length ? (
          <div className="inspector-params" id="part-params">
            {params.map((param) => (
              <div key={param.key} className="param-row" data-param={param.key}>
                <ParamControl
                  param={param}
                  value={values[param.key]}
                  onChange={onChange}
                />
              </div>
            ))}
          </div>
        ) : null}

        {wires.length ? (
          <>
            <h4>이어진 선</h4>
            <ul className="wires" aria-label="이 부품에 이어진 선">
              {wires.map((wire) => (
                <li
                  key={`${wire.pin}:${wire.to}`}
                  className="wire"
                  style={wireColor(wire.color)}
                  tabIndex={0}
                  onPointerEnter={() => onPointWire(wire)}
                  onPointerLeave={() => onPointWire(null)}
                  onFocus={() => onPointWire(wire)}
                  onBlur={() => onPointWire(null)}
                >
                  <span className="wire-pin">{wireStart(wire)}</span>
                  <span className="wire-line" aria-hidden="true" />
                  <span className="wire-to">{wire.to}</span>
                  <span className="wire-note">
                    <b>{wire.colorName} 선</b> {wire.note}
                  </span>
                </li>
              ))}
            </ul>
          </>
        ) : null}

        {connector ? (
          <figure className="connector">
            <figcaption>{connector.title}</figcaption>
            <div
              className="plug"
              role="img"
              aria-label={`왼쪽부터 ${connector.pins.map((pin) => pin.label).join(", ")}`}
            >
              {connector.pins.map((pin) => (
                <span
                  key={pin.label}
                  className="plug-pin"
                  style={wireColor(pin.color)}
                >
                  <i className="plug-wire" />
                  <i className="plug-hole" />
                  <span className="plug-label">{pin.label}</span>
                </span>
              ))}
            </div>
            <p>{connector.caption}</p>
          </figure>
        ) : null}
      </div>
      {onZoom || params.length || running !== null ? (
        <footer className="inspector-actions">
          {onZoom ? (
            <button
              type="button"
              className="ghost"
              id="zoom-part"
              onClick={onZoom}
            >
              여기로 확대
            </button>
          ) : null}
          {params.length ? (
            <button
              type="button"
              className="ghost"
              id="reset-part"
              onClick={onReset}
            >
              기본값
            </button>
          ) : null}
          {running !== null ? (
            <button
              type="button"
              className={running ? "primary is-running" : "primary"}
              id="run-from-part"
              onClick={onToggleRun}
            >
              {running ? "■ 멈춤" : "▶ 실행해서 보기"}
            </button>
          ) : null}
        </footer>
      ) : null}
    </section>
  );
}
