import * as THREE from 'three';
import { holeExists, type Hole } from '../../scene/grid';
import { createLed, createResistor } from '../../scene/parts';
import { isDigital, isPwm, isSignal, pinLabel } from '../pins';
import type { BuildEnv, DeviceEnv, Lead, Leg, Net } from '../types';

/**
 * 저항을 LED의 어느 쪽에 다는지예요. 어느 쪽이든 전류는 똑같이 줄어요.
 * cathode: 핀 → LED → 저항 → GND, anode: 5V → 저항 → LED → GND
 */
export type Series = 'cathode' | 'anode';

/** 불빛 하나를 켜고 끄고, 밝기를 정하는 조작 */
export interface Led {
  /** digitalWrite(pin, HIGH/LOW)에 해당해요. */
  set(on: boolean): void;
  /**
   * analogWrite(pin, 0~255)에 해당해요.
   * PWM이 되지 않는 핀에서는 Uno처럼 127까지는 꺼지고 128부터 켜져요.
   */
  pwm(value: number): void;
  /** 지금 밝기 (0~1). PWM에서는 켜져 있는 시간의 비율이에요. */
  readonly level: number;
}

/**
 * 눈이 느끼는 밝기예요 (0~1). 눈은 빛의 양에 정비례로 반응하지 않아서,
 * 켜져 있는 시간이 4%뿐이어도(analogWrite 10) LED는 뚜렷이 켜진 것으로 보여요.
 * 3D 부품에는 이 값을 넘겨요. 0과 1은 그대로라 켜고 끄기만 하는 회로의 모습은 달라지지 않아요.
 */
export const perceived = (level: number) => Math.min(1, Math.max(0, level)) ** (1 / 2.2);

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
  const set = (on: boolean) => {
    level = on ? 1 : 0;
    glow?.setLevel(level);
    if (isSignal(net)) env.pin(net, level, 'digital');
  };
  return {
    handle: {
      set,
      pwm(value) {
        const duty = Math.min(255, Math.max(0, Math.round(value)));
        // PWM이 되지 않는 핀: analogWrite는 값의 절반을 기준으로 켜거나 끄기만 해요.
        if (isSignal(net) && !isPwm(net)) return set(duty >= 128);
        level = duty / 255;
        glow?.setLevel(perceived(level));
        if (isSignal(net)) env.pin(net, level, 'pwm');
      },
      get level() {
        return level;
      },
    },
    attach(next) {
      glow = next;
      next.setLevel(perceived(level));
    },
    reset() {
      level = 0;
      glow?.setLevel(0);
    },
  };
}

/** 브레드보드에 꽂는 LED 하나와 220Ω 저항의 자리 */
export interface LampHoles {
  /** 보드에서 오는 선(신호 또는 5V)을 꽂는 구멍 */
  feed: Hole;
  /** LED의 긴 다리(+), 짧은 다리(−) */
  led: [Hole, Hole];
  resistor: [Hole, Hole];
}

/** 점퍼선 두 가닥으로 보드에 바로 잇는 배치: GND 선도 이 회로에 꽂아요. */
export interface LampLayout extends LampHoles {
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

/** name: 불빛이 여럿일 때 부품을 가리키는 이름 (예: 빨간) */
export function lampLegs(holes: LampHoles, name = ''): Leg[] {
  return [
    { part: name ? `${name} LED` : 'LED', holes: holes.led },
    { part: name ? `${name} LED의 220Ω 저항` : '220Ω 저항', holes: holes.resistor },
  ];
}

/**
 * 레일 배치에서 불빛 사이의 간격(칸). 비스듬히 보는 3D 화면에서도 LED와 빛 번짐이 서로 겹쳐 보이지 않는 간격이에요.
 * 레일의 구멍 묶음(5칸과 빈칸 하나)과 같은 주기라서, 첫 자리가 레일에 맞으면 나머지 자리도 맞아요.
 */
const RAIL_STEP = 6;
/** 브레드보드 위쪽 가장자리의 GND 레일(−). 디지털 핀 줄과 가까운 쪽이에요. */
const GND_RAIL = 'top-';

/** GND 레일의 구멍. 레일의 빈칸이면 오류예요. */
export function railHole(col: number): Hole {
  const hole: Hole = { col, row: GND_RAIL };
  if (!holeExists(hole)) throw new Error(`GND 레일의 ${col}칸에는 구멍이 없어요. 시작하는 칸(at)을 옮겨 주세요.`);
  return hole;
}

/**
 * GND 레일을 함께 쓰는 불빛 하나의 자리예요. slot은 왼쪽부터 0, 1, 2이고 자리마다 네 칸씩 떨어져 있어요.
 * 자리는 at과 slot으로만 정해져서, 다른 불빛을 더 꽂아도 이미 꽂은 불빛은 움직이지 않아요.
 * - 신호선은 c줄에 꽂아요. a·b줄 위로는 옆 칸 저항의 몸통이 지나가고, d줄은 LED 받침에 걸려요.
 * - 저항은 LED의 짧은 다리 칸에서 세로로 GND 레일까지 가요. b줄에서 레일까지가 저항 다리 간격(네 칸)과 같아요.
 */
export function railLamp(at: number, slot: number): LampHoles {
  const col = at + slot * RAIL_STEP;
  return {
    feed: { col, row: 'c' },
    led: [
      { col, row: 'e' },
      { col: col + 1, row: 'e' },
    ],
    resistor: [{ col: col + 1, row: 'b' }, railHole(col + 1)],
  };
}

/** 레일 배치의 GND 선을 꽂는 구멍. 불빛이 몇 개든 이 선 하나가 레일을 보드의 GND에 이어요. */
export const railGround = (at: number): Hole => railHole(at - 1);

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

/** 브레드보드에 LED와 저항을 꽂아요. 저항은 가로로도, 레일까지 세로로도 꽂을 수 있어요. */
export function buildLamp(holes: LampHoles, color: string, env: BuildEnv) {
  const led = createLed(color);
  const ledAt = across(holes.led, env);
  led.group.position.copy(ledAt.mid);
  led.group.rotation.y = ledAt.turn;

  const resistorAt = across(holes.resistor, env);
  const resistor = createResistor(220, resistorAt.span);
  resistor.position.copy(resistorAt.mid);
  resistor.rotation.y = resistorAt.turn;

  const object = new THREE.Group();
  object.add(led.group, resistor);
  return { object, led };
}
