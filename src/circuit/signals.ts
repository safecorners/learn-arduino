import type { Net } from './types';

export type SignalTag = '5 V' | 'GND' | 'HIGH' | 'LOW';

export type FlowDirection = 'out' | 'in';

export interface WireSignal {
  lead: string;
  tag: SignalTag | null;
  flow: boolean;
  direction: FlowDirection;
}

export interface WireState {
  lead: string;
  net: Net;
  plugged: boolean;
  flowing: boolean;
}

export interface BoardState {
  working: boolean;
  pins: ReadonlyMap<string, number>;
}

function tagOf(net: Net, pins: ReadonlyMap<string, number>): SignalTag {
  if (net === '5V') return '5 V';
  if (net === 'GND') return 'GND';
  return (pins.get(net) ?? 0) > 0 ? 'HIGH' : 'LOW';
}

const partOf = (lead: string) => lead.slice(0, lead.indexOf('.'));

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

export function beadHeading(signal: Pick<WireSignal, 'flow' | 'direction'>, shown: boolean): -1 | 0 | 1 {
  if (!shown || !signal.flow) return 0;
  return signal.direction === 'out' ? 1 : -1;
}
