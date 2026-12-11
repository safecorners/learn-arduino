import * as THREE from 'three';
import type { Hole } from '../../scene/grid';
import { createLed, createResistor } from '../../scene/parts';
import { isDigital, isSignal, pinLabel } from '../pins';
import type { BuildEnv, DeviceEnv, Lead, Leg, Net } from '../types';

/**
 * 저항을 LED의 어느 쪽에 다는지예요. 어느 쪽이든 전류는 똑같이 줄어요.
 * cathode: 핀 → LED → 저항 → GND, anode: 5V → 저항 → LED → GND
 */
export type Series = 'cathode' | 'anode';

/** 불빛 하나를 켜고 끄는 조작 */
export interface Led {
  /** digitalWrite(pin, HIGH/LOW)에 해당해요. */
  set(on: boolean): void;
  /** 지금 켜져 있으면 1, 꺼져 있으면 0 */
  readonly level: number;
}

/** 3D 부품 쪽에서 불빛을 받는 것 */
interface Glow {
  setLevel(level: number): void;
}

export interface Lamp {
  handle: Led;
  /** 3D 부품을 만든 뒤에 이어 줘요. 그때부터 handle이 부품도 함께 켜고 꺼요. */
  attach(glow: Glow): void;
  reset(): void;
}

/** 불빛 하나의 상태. 스케치가 다루는 핀에 이어져 있으면 핀 상태도 알려요. */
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

/** 브레드보드에 꽂는 LED 하나와 220Ω 저항의 자리. 점퍼선 두 가닥으로 보드에 이어요. */
export interface LampLayout {
  /** 보드에서 오는 선(신호 또는 5V)을 꽂는 구멍 */
  feed: Hole;
  /** LED의 긴 다리(+), 짧은 다리(−) */
  led: [Hole, Hole];
  resistor: [Hole, Hole];
  /** GND 선을 꽂는 구멍 */
  ground: Hole;
}

/**
 * at: LED 회로가 시작하는 칸. 여기서부터 오른쪽으로 여섯 칸을 써요.
 * 디지털 핀은 보드 뒤쪽 줄에 있어서 브레드보드의 위쪽 절반(a~e)을 쓰고,
 * 전원 핀은 앞쪽 줄에 있어서 아래쪽 절반(f~j)을 써요. 그래야 점퍼선이 짧아요.
 */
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

/** 브레드보드 보기의 점퍼선 두 가닥: 보드에서 오는 선과 GND로 돌아가는 선 */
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

/** 두 구멍에 다리를 꽂는 부품의 자리: 가운데, 다리 사이의 거리, 첫 구멍에서 둘째 구멍을 향하는 방향(y축 회전) */
function across([a, b]: [Hole, Hole], env: BuildEnv) {
  const from = env.hole(a);
  const to = env.hole(b);
  return { mid: from.clone().lerp(to, 0.5), span: from.distanceTo(to), turn: Math.atan2(from.z - to.z, to.x - from.x) };
}

/** 브레드보드에 LED와 저항을 꽂아요. */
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
