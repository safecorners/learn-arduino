import type { WireInfo } from '../lessons/types';
import { holeName, type Hole } from '../scene/grid';
import { WIRE_COLORS } from './colors';
import { isDigital } from './pins';
import type { Circuit, CircuitView } from './types';

/** 보드와 장치를 잇는 점퍼선 한 가닥. 3D 전선과 배선 카드가 모두 이것에서 나와요. */
export interface PlannedWire extends WireInfo {
  /** "장치 이름.선 이름" (예: lamp.gnd) */
  lead: string;
  /** 브레드보드 보기: 꽂는 구멍. 모듈 보기에서는 모듈의 단자에 꽂아요. */
  hole?: Hole;
  /** 보드 핀 대신 이 구멍(전원 레일 등)에서 시작해요. */
  from?: Hole;
}

export interface WirePlan {
  wires: PlannedWire[];
  /** 배선 안내 글 */
  intro: string;
}

/** 보드의 GND 핀: GND.1은 디지털 핀 줄에, GND.2와 GND.3은 전원 핀 줄에 있어요. */
const GND_NEAR_DIGITAL = ['GND.1', 'GND.2', 'GND.3'];
const GND_NEAR_POWER = ['GND.2', 'GND.3', 'GND.1'];

/**
 * 회로 선언에서 점퍼선을 정해요: 어느 보드 핀에서 어디로, 무슨 색으로.
 * - GND는 장치가 디지털 핀을 쓰면 그 옆의 GND.1부터, 아니면 전원 쪽 GND.2부터 골라요.
 *   장치가 어느 쪽부터 쓸지 정해 두었으면(Footprint.ground) 그대로 따라요.
 * - 5V(와 건전지 +) 선은 빨강, GND 선은 검정이고, 신호선은 장치가 정한 색(없으면 주황)이에요.
 * - 보드 핀 하나에는 선 하나만 꽂을 수 있어요.
 */
export function planWiring(circuit: Circuit, view: CircuitView): WirePlan {
  const taken = new Map<string, string>(); // 보드 핀 → 그 핀을 쓰는 선
  const wires: PlannedWire[] = [];
  const intros: string[] = [];

  for (const [name, spec] of Object.entries(circuit)) {
    const { leads, intro, ground, partOf } = spec.footprint(view);
    if (intro) intros.push(intro);
    const side = ground ?? (leads.some((lead) => isDigital(lead.net)) ? 'digital' : 'power');
    const gndPins = side === 'digital' ? GND_NEAR_DIGITAL : GND_NEAR_POWER;

    for (const lead of leads) {
      const id = `${name}.${lead.id}`;
      const { color, name: colorName } =
        WIRE_COLORS[lead.net === '5V' || lead.net === 'BAT' ? 'red' : lead.net === 'GND' ? 'black' : (lead.color ?? 'orange')];
      const base = { lead: id, to: lead.to, color, colorName, note: lead.note, hole: lead.hole, part: partOf ?? name };
      if (lead.from) {
        // 레일에서 나눠 받는 선은 보드 핀을 차지하지 않아요.
        wires.push({ ...base, pin: lead.net, from: lead.from, source: startName(lead.from) });
        continue;
      }
      if (lead.net === 'BAT') throw new Error(`${id}: 건전지 + 선은 보드 핀이 아니라 레일에서 시작해요(from).`);
      let pin: string = lead.net;
      if (lead.net === 'GND') {
        const free = gndPins.find((p) => !taken.has(p));
        if (!free) throw new Error(`GND 핀이 모자라요: ${id} 선을 꽂을 곳이 없어요.`);
        pin = free;
      }
      const other = taken.get(pin);
      if (other) throw new Error(`${pin} 핀을 두 선(${other}, ${id})이 함께 쓸 수 없어요.`);
      taken.set(pin, id);
      wires.push({ ...base, pin });
    }
  }
  return { wires, intro: intros.join(' ') };
}

/** 이 배선에 브레드보드의 구멍을 쓰는 선이 있는지. 있으면 3D 화면에 브레드보드를 함께 놓아요. */
export const usesBreadboard = (plan: WirePlan) => plan.wires.some((wire) => wire.hole || wire.from);

/** 보드 핀이 아닌 시작점의 이름: 전원 레일은 "+ 레일", "− 레일", 그 밖의 구멍은 구멍 이름 */
function startName(hole: Hole): string {
  if (hole.row.endsWith('+')) return '+ 레일';
  if (hole.row.endsWith('-')) return '− 레일';
  return holeName(hole);
}
