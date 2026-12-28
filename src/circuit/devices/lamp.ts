import * as THREE from 'three';
import type { Hole } from '../../scene/grid';
import { createLed, createResistor } from '../../scene/parts';
import { isDigital, isSignal, pinLabel } from '../pins';
import type { BuildEnv, DeviceEnv, Lead, Leg, Net } from '../types';

export type ResistorSide = 'cathode' | 'anode';

export interface Led {
  set(on: boolean): void;
  readonly level: number;
}

interface GlowingPart {
  setLevel(level: number): void;
}

export interface Lamp {
  handle: Led;
  attachPart(part: GlowingPart): void;
  reset(): void;
}

export function createLamp(net: Net, env: DeviceEnv): Lamp {
  let level = 0;
  let part: GlowingPart | null = null;
  return {
    handle: {
      set(on) {
        level = on ? 1 : 0;
        part?.setLevel(level);
        if (isSignal(net)) env.pin(net, level);
      },
      get level() {
        return level;
      },
    },
    attachPart(next) {
      part = next;
      next.setLevel(level);
    },
    reset() {
      level = 0;
      part?.setLevel(0);
    },
  };
}

export interface LampLayout {
  feedWire: Hole;
  led: [anode: Hole, cathode: Hole];
  resistor: [Hole, Hole];
  groundWire: Hole;
}

const ROWS_NEAR_DIGITAL = { wire: 'a', resistor: 'b', led: 'e' };
const ROWS_NEAR_POWER = { wire: 'j', resistor: 'i', led: 'f' };

export function lampLayout(startCol: number, series: ResistorSide, net: Net): LampLayout {
  const rows = isDigital(net) ? ROWS_NEAR_DIGITAL : ROWS_NEAR_POWER;
  const hole = (offset: number, row: string): Hole => ({ col: startCol + offset, row });
  return series === 'cathode'
    ? { feedWire: hole(0, rows.wire), led: [hole(0, rows.led), hole(1, rows.led)], resistor: [hole(1, rows.resistor), hole(5, rows.resistor)], groundWire: hole(5, rows.wire) }
    : { feedWire: hole(0, rows.wire), resistor: [hole(0, rows.resistor), hole(4, rows.resistor)], led: [hole(4, rows.led), hole(5, rows.led)], groundWire: hole(5, rows.wire) };
}

export function lampLegs(layout: LampLayout): Leg[] {
  return [
    { part: 'LED', holes: layout.led },
    { part: '220Ω 저항', holes: layout.resistor },
  ];
}

export function lampLeads(id: string, net: Net, layout: LampLayout, series: ResistorSide, color: Lead['color']): Lead[] {
  const feedNote =
    net === '5V'
      ? '5V에서 나온 전류가 이 선으로 들어와요.'
      : `${pinLabel(net)}이 HIGH(5V)가 되면 이 선으로 전류가 흘러 LED가 켜져요.`;
  return series === 'cathode'
    ? [
        { id, net, color, hole: layout.feedWire, to: 'LED 긴 다리 (+)', note: feedNote },
        {
          id: 'gnd',
          net: 'GND',
          hole: layout.groundWire,
          to: '저항 → LED 짧은 다리 (−)',
          note: '전류가 돌아가는 길이에요. 220Ω 저항이 LED에 흐르는 전류를 줄여 줘요.',
        },
      ]
    : [
        {
          id,
          net,
          color,
          hole: layout.feedWire,
          to: '저항 → LED 긴 다리 (+)',
          note: `${feedNote} 220Ω 저항이 LED에 흐르는 전류를 줄여 줘요.`,
        },
        {
          id: 'gnd',
          net: 'GND',
          hole: layout.groundWire,
          to: 'LED 짧은 다리 (−)',
          note: 'LED를 지난 전류가 GND로 돌아가는 길이에요. 이 길이 끊기면 전류가 흐르지 않아요.',
        },
      ];
}

function poseBetweenHoles([a, b]: [Hole, Hole], env: BuildEnv) {
  const from = env.hole(a);
  const to = env.hole(b);
  return { mid: from.clone().lerp(to, 0.5), span: from.distanceTo(to), turn: Math.atan2(from.z - to.z, to.x - from.x) };
}

export function buildLamp(layout: LampLayout, color: string, env: BuildEnv) {
  const led = createLed(color);
  const ledAt = poseBetweenHoles(layout.led, env);
  led.group.position.copy(ledAt.mid);
  led.group.rotation.y = ledAt.turn;

  const resistorAt = poseBetweenHoles(layout.resistor, env);
  const resistor = createResistor(220, resistorAt.span);
  resistor.position.copy(resistorAt.mid);
  resistor.rotation.y = resistorAt.turn;

  const object = new THREE.Group();
  object.add(led.group, resistor);
  return { object, led };
}
