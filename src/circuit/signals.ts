import type { DeviceLead, Net } from './types';

export type SignalTag = '5 V' | 'GND' | 'HIGH' | 'LOW';

export type FlowDirection = 'out' | 'in';

export interface WireSignal {
  lead: DeviceLead;
  tag: SignalTag | null;
  flow: boolean;
  direction: FlowDirection;
}

export interface WireState {
  lead: DeviceLead;
  net: Net;
  plugged: boolean;
  deviceFlowing: boolean;
}

export interface BoardState {
  working: boolean;
  pinLevels: ReadonlyMap<string, number>;
}

function tagOf(net: Net, pinLevels: ReadonlyMap<string, number>): SignalTag {
  if (net === '5V') return '5 V';
  if (net === 'GND') return 'GND';
  return (pinLevels.get(net) ?? 0) > 0 ? 'HIGH' : 'LOW';
}

const deviceOf = (lead: DeviceLead) => lead.slice(0, lead.indexOf('.'));

export function wireSignals(wires: readonly WireState[], board: BoardState): WireSignal[] {
  const openCircuits = new Set(wires.filter((wire) => !wire.plugged).map((wire) => deviceOf(wire.lead)));
  return wires.map((wire) => {
    const live = board.working && wire.plugged;
    return {
      lead: wire.lead,
      tag: live ? tagOf(wire.net, board.pinLevels) : null,
      flow: live && wire.deviceFlowing && !openCircuits.has(deviceOf(wire.lead)),
      direction: wire.net === 'GND' ? 'in' : 'out',
    };
  });
}

export function beadHeading(signal: Pick<WireSignal, 'flow' | 'direction'>, flowShown: boolean): -1 | 0 | 1 {
  if (!flowShown || !signal.flow) return 0;
  return signal.direction === 'out' ? 1 : -1;
}
