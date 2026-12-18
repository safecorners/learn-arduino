import type { Net } from './types';

/** 점퍼선에 붙는 꼬리표: 전원 선은 전압, 신호선은 핀이 내보내는 값이에요. */
export type SignalTag = '5 V' | 'GND' | 'HIGH' | 'LOW';

/** 전류가 흐르는 방향: out은 보드에서 부품으로, in은 부품에서 보드로 */
export type FlowDirection = 'out' | 'in';

/** 점퍼선 한 가닥의 지금 신호 */
export interface WireSignal {
  /** "장치 이름.선 이름" (예: lamp.gnd) */
  lead: string;
  /** 보드가 일하는 동안 꽂혀 있는 선의 꼬리표. 보드가 쉬거나 뺀 선이면 null이에요. */
  tag: SignalTag | null;
  /** 지금 이 선으로 전류가 흐르는지 */
  flow: boolean;
  /** 흐를 때의 방향. 5V 선과 신호선은 보드에서 나가고, GND 선은 보드로 돌아와요. */
  direction: FlowDirection;
}

/** 점퍼선 한 가닥의 상태 */
export interface WireState {
  lead: string;
  /** 보드 쪽 연결점 */
  net: Net;
  plugged: boolean;
  /** 이 선이 닿는 장치가 지금 전류가 흐른다고 하는지 (예: LED가 켜져 있음) */
  flowing: boolean;
}

/** 보드의 상태 */
export interface BoardState {
  /** 보드가 일하는지: 스케치가 있는 수업은 실행 중일 때, 없는 수업은 USB 전원이 켜져 있을 때예요. */
  working: boolean;
  /** 신호 핀이 내보내는 값 (HIGH 1, LOW 0). 적히지 않은 핀은 LOW예요. */
  pins: ReadonlyMap<string, number>;
}

/** 선의 꼬리표: 전원 선은 그 전압, 신호선은 핀의 HIGH · LOW */
function tagOf(net: Net, pins: ReadonlyMap<string, number>): SignalTag {
  if (net === '5V') return '5 V';
  if (net === 'GND') return 'GND';
  return (pins.get(net) ?? 0) > 0 ? 'HIGH' : 'LOW';
}

/** "장치 이름.선 이름"의 장치 이름 */
const partOf = (lead: string) => lead.slice(0, lead.indexOf('.'));

/**
 * 점퍼선마다 꼬리표, 흐름, 방향을 정해요. 3D 없이 계산하는 순수 함수예요.
 * - 꼬리표는 보드가 일하는 동안 꽂혀 있는 선에 붙어요. 길이 끊겨 흐르지 않아도 전압은 있어서 남아요.
 * - 전류는 장치가 흐른다고 하고, 그 장치의 선이 모두 꽂혀 있을 때만 흘러요 (한 가닥이라도 빠지면 길이 끊겨요).
 * - 구슬의 빠르기는 전류의 크기가 아니에요. 흐르는지와 방향만 정해요.
 */
export function wireSignals(wires: readonly WireState[], board: BoardState): WireSignal[] {
  const open = new Set(wires.filter((wire) => !wire.plugged).map((wire) => partOf(wire.lead)));
  return wires.map((wire) => {
    const live = board.working && wire.plugged;
    return {
      lead: wire.lead,
      tag: live ? tagOf(wire.net, board.pins) : null,
      flow: live && wire.flowing && !open.has(partOf(wire.lead)),
      direction: wire.net === 'GND' ? 'in' : 'out',
    };
  });
}

/**
 * 구슬이 가는 쪽: 1은 배선 계획의 곡선을 따라(보드 핀에서 부품으로), -1은 거슬러(부품에서 보드로), 0은 멈춤.
 * shown은 "전류 흐름"을 켜 두었는지예요. 꺼 두었거나 흐르지 않으면 0이에요.
 */
export function beadHeading(signal: Pick<WireSignal, 'flow' | 'direction'>, shown: boolean): -1 | 0 | 1 {
  if (!shown || !signal.flow) return 0;
  return signal.direction === 'out' ? 1 : -1;
}
