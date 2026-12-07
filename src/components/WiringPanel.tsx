'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import type { WireInfo, Wiring } from '@/lessons/types';

/** 보드에 적힌 대로 핀 이름을 보여 줘요: D9 → 9번 핀, GND.2 → GND */
export function pinLabel(pin: string): string {
  const name = pin.replace(/\.\d+$/, '');
  const digital = name.match(/^D(\d+)$/);
  return digital ? `${digital[1]}번 핀` : name;
}

const wireColor = (color: string) => ({ '--wire': color }) as CSSProperties;

interface WiringPanelProps {
  wiring: Wiring;
  /** 가리킬 전선이 바뀔 때 불러요. 3D 화면에서 그 핀을 표시해요 (null이면 지워요). */
  onPoint(wire: WireInfo | null): void;
}

/**
 * 수업의 배선 정보(핀 배치)를 그려요.
 * 줄에 마우스를 올리거나 초점을 주면 그 전선을, 아니면 눌러서 고른 전선을 가리켜요.
 */
export function WiringPanel({ wiring, onPoint }: WiringPanelProps) {
  const [hovered, setHovered] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const pointed = hovered ?? selected;

  useEffect(() => {
    if (pointed === null) return;
    onPoint(wiring.wires[pointed]);
    return () => onPoint(null);
  }, [pointed, wiring, onPoint]);

  const enter = (i: number) => () => setHovered(i);
  const leave = (i: number) => () => setHovered((now) => (now === i ? null : now));
  const { connector } = wiring;

  return (
    <>
      <p className="wiring-intro">{wiring.intro}</p>
      <ul className="wires" aria-label="전선 목록">
        {wiring.wires.map((wire, i) => (
          <li key={i}>
            <button
              type="button"
              className="wire"
              aria-pressed={i === selected}
              style={wireColor(wire.color)}
              onPointerEnter={enter(i)}
              onPointerLeave={leave(i)}
              onFocus={enter(i)}
              onBlur={leave(i)}
              onClick={() => setSelected(i === selected ? null : i)}
            >
              <span className="wire-pin">{pinLabel(wire.pin)}</span>
              <span className="wire-line" aria-hidden="true" />
              <span className="wire-to">{wire.to}</span>
              <span className="wire-note">
                <b>{wire.colorName} 선</b> {wire.note}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="wiring-hint">줄을 누르면 3D 화면에서 그 핀을 가리켜요.</p>
      {connector ? (
        <figure className="connector">
          <figcaption>{connector.title}</figcaption>
          <div className="plug" role="img" aria-label={`왼쪽부터 ${connector.pins.map((pin) => pin.label).join(', ')}`}>
            {connector.pins.map((pin) => (
              <span key={pin.label} className="plug-pin" style={wireColor(pin.color)}>
                <i className="plug-wire" />
                <i className="plug-hole" />
                <span className="plug-label">{pin.label}</span>
              </span>
            ))}
          </div>
          <p>{connector.caption}</p>
        </figure>
      ) : null}
    </>
  );
}
