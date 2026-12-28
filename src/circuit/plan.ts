import type { WireInfo } from '../lessons/types';
import type { Hole } from '../scene/grid';
import { WIRE_COLORS } from './colors';
import { isDigital } from './pins';
import type { Circuit, CircuitView, DeviceLead, Net } from './types';

export interface PlannedWire extends WireInfo {
  lead: DeviceLead;
  net: Net;
  hole?: Hole;
}

export interface WirePlan {
  wires: PlannedWire[];
  intro: string;
}

const GND_NEAR_DIGITAL = ['GND.1', 'GND.2', 'GND.3'];
const GND_NEAR_POWER = ['GND.2', 'GND.3', 'GND.1'];

export function planWiring(circuit: Circuit, view: CircuitView): WirePlan {
  const wireByPin = new Map<string, string>();
  const wires: PlannedWire[] = [];
  const intros: string[] = [];

  for (const [name, spec] of Object.entries(circuit)) {
    const { leads, intro } = spec.footprint(view);
    if (intro) intros.push(intro);
    const gndPins = leads.some((lead) => isDigital(lead.net)) ? GND_NEAR_DIGITAL : GND_NEAR_POWER;

    for (const lead of leads) {
      const id: DeviceLead = `${name}.${lead.id}`;
      const { color, name: colorName } =
        WIRE_COLORS[lead.net === '5V' ? 'red' : lead.net === 'GND' ? 'black' : (lead.color ?? 'orange')];
      let pin: string = lead.net;
      if (lead.net === 'GND') {
        const free = gndPins.find((p) => !wireByPin.has(p));
        if (!free) throw new Error(`GND 핀이 모자라요: ${id} 선을 꽂을 곳이 없어요.`);
        pin = free;
      }
      const other = wireByPin.get(pin);
      if (other) throw new Error(`${pin} 핀을 두 선(${other}, ${id})이 함께 쓸 수 없어요.`);
      wireByPin.set(pin, id);
      wires.push({ lead: id, net: lead.net, pin, to: lead.to, color, colorName, note: lead.note, hole: lead.hole, part: name });
    }
  }
  return { wires, intro: intros.join(' ') };
}
