import * as THREE from 'three';
import type { Hole } from '../../scene/grid';
import { createLed, createResistor } from '../../scene/parts';
import { isDigital, isSignal, pinLabel } from '../pins';
import type { BuildEnv, DeviceEnv, Lead, Leg, Net } from '../types';

export type Series = 'cathode' | 'anode';

export interface Led {
  set(on: boolean): void;
  readonly level: number;
}

interface Glow {
  setLevel(level: number): void;
}

export interface Lamp {
  handle: Led;
  attach(glow: Glow): void;
  reset(): void;
}

export function createLamp(net: Net, env: DeviceEnv): Lamp {
  let level = 0;
  let glow: Glow | null = null;
  return {
    handle: {
      set(on) {
        level = on ? 1 : 0;
        glow?.setLevel(level);
        if (isSignal(net)) env.pin(net, level);
      },
      get level() {
        return level;
      },
    },
    attach(next) {
      glow = next;
      next.setLevel(level);
    },
    reset() {
      level = 0;
      glow?.setLevel(0);
    },
  };
}

export interface LampLayout {
  feed: Hole;
  led: [Hole, Hole];
  resistor: [Hole, Hole];
  ground: Hole;
}

export function lampLayout(at: number, series: Series, net: Net): LampLayout {
  const [wire, part, led] = isDigital(net) ? ['a', 'b', 'e'] : ['j', 'i', 'f'];
  const hole = (offset: number, row: string): Hole => ({ col: at + offset, row });
  return series === 'cathode'
    ? { feed: hole(0, wire), led: [hole(0, led), hole(1, led)], resistor: [hole(1, part), hole(5, part)], ground: hole(5, wire) }
    : { feed: hole(0, wire), resistor: [hole(0, part), hole(4, part)], led: [hole(4, led), hole(5, led)], ground: hole(5, wire) };
}

export function lampLegs(layout: LampLayout): Leg[] {
  return [
    { part: 'LED', holes: layout.led },
    { part: '220Ω 저항', holes: layout.resistor },
  ];
}

export function lampLeads(id: string, net: Net, layout: LampLayout, series: Series, color: Lead['color']): Lead[] {
  const feed =
    net === '5V'
      ? '5V에서 나온 전류가 이 선으로 들어와요.'
      : `${pinLabel(net)}이 HIGH(5V)가 되면 이 선으로 전류가 흘러 LED가 켜져요.`;
  return series === 'cathode'
    ? [
        { id, net, color, hole: layout.feed, to: 'LED 긴 다리 (+)', note: feed },
        {
          id: 'gnd',
          net: 'GND',
          hole: layout.ground,
          to: '저항 → LED 짧은 다리 (−)',
          note: '전류가 돌아가는 길이에요. 220Ω 저항이 LED에 흐르는 전류를 줄여 줘요.',
        },
      ]
    : [
        {
          id,
          net,
          color,
          hole: layout.feed,
          to: '저항 → LED 긴 다리 (+)',
          note: `${feed} 220Ω 저항이 LED에 흐르는 전류를 줄여 줘요.`,
        },
        {
          id: 'gnd',
          net: 'GND',
          hole: layout.ground,
          to: 'LED 짧은 다리 (−)',
          note: 'LED를 지난 전류가 GND로 돌아가는 길이에요. 이 길이 끊기면 전류가 흐르지 않아요.',
        },
      ];
}

function across([a, b]: [Hole, Hole], env: BuildEnv) {
  const from = env.hole(a);
  const to = env.hole(b);
  return { mid: from.clone().lerp(to, 0.5), span: from.distanceTo(to), turn: Math.atan2(from.z - to.z, to.x - from.x) };
}

export function buildLamp(layout: LampLayout, color: string, env: BuildEnv) {
  const led = createLed(color);
  const ledAt = across(layout.led, env);
  led.group.position.copy(ledAt.mid);
  led.group.rotation.y = ledAt.turn;

  const resistorAt = across(layout.resistor, env);
  const resistor = createResistor(220, resistorAt.span);
  resistor.position.copy(resistorAt.mid);
  resistor.rotation.y = resistorAt.turn;

  const object = new THREE.Group();
  object.add(led.group, resistor);
  return { object, led };
}
