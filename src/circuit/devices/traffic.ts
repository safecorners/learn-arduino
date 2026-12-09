import * as THREE from 'three';
import { createTrafficModule, TRAFFIC_COLORS, type TrafficPin } from '../../scene/modules';
import type { WireColor } from '../colors';
import { isDigital, isSignal, pinLabel } from '../pins';
import type { DeviceSpec, Footprint, Lead, Net } from '../types';
import {
  buildLamp,
  createLamp,
  lampLayout,
  lampLeads,
  lampLegs,
  railGround,
  railLamp,
  type Lamp,
  type LampHoles,
  type Led,
  type Series,
} from './lamp';

export type Light = 'r' | 'y' | 'g';
const LIGHTS: readonly Light[] = ['r', 'y', 'g'];

const NAMES: Record<Light, { pin: string; light: string; led: string; wire: WireColor }> = {
  r: { pin: 'R', light: '빨간불', led: '빨간', wire: 'orange' },
  y: { pin: 'Y', light: '노란불', led: '노란', wire: 'yellow' },
  g: { pin: 'G', light: '초록불', led: '초록', wire: 'green' },
};

/**
 * 브레드보드에서 불빛이 놓이는 자리: 왼쪽부터 초록, 노랑, 빨강이에요.
 * 신호등 모듈의 LED 순서와 같아서 보기를 바꿔도 불빛의 좌우가 그대로이고,
 * 보드 핀이 왼쪽부터 GND, D13, D12, D11이라 초록을 13번, 빨강을 11번에 이으면 점퍼선이 서로 가로지르지 않아요.
 */
const SLOTS: Record<Light, number> = { g: 0, y: 1, r: 2 };

/** 브레드보드에 꽂은 낱개 LED의 설명 카드 */
const LAMP_CARD = {
  name: 'LED와 저항',
  icon: 'led',
  about: 'LED의 긴 다리가 +예요. 220Ω 저항이 LED에 흐르는 전류를 줄여 줘요.',
} as const;

/** 신호등의 세 불빛. 보드에 잇지 않은 불빛을 켜려고 하면 오류가 나요. */
export type TrafficLight = Record<Light, Led>;

export interface TrafficOptions {
  /** 브레드보드에서 시작하는 칸 (기본 10) */
  at?: number;
  /** 불빛 하나를 전원에 바로 이을 때 저항을 다는 쪽. 디지털 핀에 이으면 저항은 항상 GND 쪽이에요. */
  series?: Series;
}

/**
 * 신호등이에요. 모듈 보기에서는 저항이 들어 있는 신호등 모듈(GND, R, Y, G)을 보드에 바로 잇고,
 * 브레드보드 보기에서는 같은 회로를 낱개 LED와 220Ω 저항으로 꾸며요.
 * pins에는 이을 불빛만 적어요 (예: { r: 'D11' }).
 *
 * 브레드보드 보기의 배치는 두 가지예요.
 * - 디지털 핀에 이으면(불빛 1~3개) 저항을 GND 레일에 모으고, 레일을 점퍼선 하나로 GND에 이어요.
 * - 불빛 하나를 5V에 이으면 스케치 없이 켜지는 회로가 되고, 점퍼선 두 가닥으로 보드에 바로 이어요.
 */
export function trafficLight(
  pins: Partial<Record<Light, Net>>,
  { at = 10, series = 'cathode' }: TrafficOptions = {},
): DeviceSpec<TrafficLight> {
  const wired = LIGHTS.filter((light) => pins[light]);
  if (!wired.length) throw new Error('신호등에 이을 불빛이 없어요.');
  const rail = wired.every((light) => isDigital(pins[light]!));
  if (!rail && wired.length > 1) {
    throw new Error('신호등의 불빛은 모두 디지털 핀에 잇거나, 하나만 전원에 이어야 해요.');
  }

  // 전원에 바로 잇는 불빛 하나의 자리. 레일 배치에서는 쓰지 않아요.
  const direct = rail ? null : lampLayout(at, series, pins[wired[0]]!);
  const holes = Object.fromEntries(
    wired.map((light) => [light, direct ?? railLamp(at, SLOTS[light])]),
  ) as Partial<Record<Light, LampHoles>>;

  const moduleLeads = (): Lead[] => [
    ...wired.map((light): Lead => {
      const net = pins[light]!;
      const { pin, light: name, wire } = NAMES[light];
      return {
        id: light,
        net,
        color: wire,
        to: `신호등 ${pin}`,
        note: isSignal(net)
          ? `${pinLabel(net)}이 HIGH(5V)가 되면 ${name}이 켜져요.`
          : `5V에서 나온 전류가 모듈 안의 저항을 지나 ${name} LED로 들어가요.`,
      };
    }),
    {
      id: 'gnd',
      net: 'GND',
      to: '신호등 GND',
      note: 'LED를 지난 전류가 GND로 돌아가는 길이에요. 이 길이 끊기면 전류가 흐르지 않아요.',
    },
  ];

  /** 레일 배치: 불빛마다 신호선 하나, 그리고 레일을 GND에 잇는 선 하나 */
  const railFootprint = (): Footprint => {
    const count = wired.length;
    return {
      leads: [
        ...wired.map((light): Lead => {
          const net = pins[light]!;
          const { light: name, led, wire } = NAMES[light];
          return {
            id: light,
            net,
            color: wire,
            hole: holes[light]!.feed,
            to: `${led} LED 긴 다리 (+)`,
            note: `${pinLabel(net)}이 HIGH(5V)가 되면 이 선으로 전류가 흘러 ${name}이 켜져요.`,
          };
        }),
        {
          id: 'gnd',
          net: 'GND',
          hole: railGround(at),
          to: 'GND 레일 (−)',
          note:
            count === 1
              ? 'LED와 저항을 지난 전류가 레일을 따라 GND로 돌아가요. 이 길이 끊기면 전류가 흐르지 않아요.'
              : `불빛 ${count}개의 저항이 모두 이 레일에 꽂혀 있어서, 이 선 하나로 GND에 돌아가요.`,
        },
      ],
      legs: wired.flatMap((light) => lampLegs(holes[light]!, NAMES[light].led)),
      intro:
        count === 1
          ? `${NAMES[wired[0]].led} LED와 220Ω 저항을 브레드보드에 꽂아요. 저항의 한쪽 다리는 GND 레일(−)에 꽂고, 레일을 점퍼선으로 보드의 GND에 이어요.`
          : `LED ${count}개와 220Ω 저항 ${count}개를 브레드보드에 꽂아요. 저항의 한쪽 다리는 모두 GND 레일(−)에 꽂고, 레일을 점퍼선 하나로 보드의 GND에 이어요.`,
      card:
        count === 1
          ? { ...LAMP_CARD, name: `${NAMES[wired[0]].led} LED와 저항` }
          : { ...LAMP_CARD, name: `LED ${count}개와 저항`, about: 'LED마다 220Ω 저항을 달아 전류를 줄여요. LED의 긴 다리가 +예요.' },
    };
  };

  return {
    footprint(view) {
      if (view === 'module') {
        return {
          leads: moduleLeads(),
          legs: [],
          intro: '신호등 모듈을 점퍼선으로 보드에 바로 이어요. 저항은 모듈 안에 들어 있어요.',
          card: {
            name: '신호등 모듈',
            icon: 'traffic',
            about: '빨강, 노랑, 초록 LED가 한 판에 달려 있어요. 핀에 5V가 들어오면 그 불빛이 켜져요.',
          },
        };
      }
      if (!direct) return railFootprint();
      const light = wired[0];
      return {
        leads: lampLeads(light, pins[light]!, direct, series, NAMES[light].wire),
        legs: lampLegs(direct),
        intro: 'LED와 220Ω 저항을 브레드보드에 꽂고, 점퍼선 2개로 보드와 이어요.',
        card: LAMP_CARD,
      };
    },
    create(env) {
      const lamps = Object.fromEntries(wired.map((light) => [light, createLamp(pins[light]!, env)])) as Partial<
        Record<Light, Lamp>
      >;
      const unwired = (light: Light): Led => {
        const fail = (): never => {
          throw new Error(`신호등의 ${NAMES[light].pin}을 보드에 잇지 않았어요.`);
        };
        return { set: fail, pwm: fail, level: 0 };
      };
      const handle = Object.fromEntries(
        LIGHTS.map((light) => [light, lamps[light]?.handle ?? unwired(light)]),
      ) as TrafficLight;

      return {
        handle,
        reset() {
          for (const light of wired) lamps[light]!.reset();
        },
        build(view, buildEnv) {
          if (view === 'breadboard') {
            const object = new THREE.Group();
            for (const light of wired) {
              const built = buildLamp(holes[light]!, TRAFFIC_COLORS[light], buildEnv);
              lamps[light]!.attach(built.led);
              object.add(built.object);
            }
            return { object };
          }
          const module = createTrafficModule();
          // 디지털 핀에 이으면 보드 뒤쪽(디지털 핀 줄) 옆에, 전원만 쓰면 앞쪽(전원 핀 줄) 옆에 놓아요.
          module.place(buildEnv.slot(rail ? 'back' : 'front'));
          for (const light of wired) lamps[light]!.attach(module.lights[light]);
          return { object: module.group, socket: (lead) => module.socket(lead as TrafficPin) };
        },
      };
    },
  };
}
