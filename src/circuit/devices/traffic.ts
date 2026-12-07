import { createTrafficModule, TRAFFIC_COLORS, type TrafficPin } from '../../scene/modules';
import type { WireColor } from '../colors';
import { isSignal, pinLabel } from '../pins';
import type { DeviceSpec, Lead, Net } from '../types';
import { buildLamp, createLamp, lampLayout, lampLeads, lampLegs, type Lamp, type Led, type Series } from './lamp';

export type Light = 'r' | 'y' | 'g';
const LIGHTS: readonly Light[] = ['r', 'y', 'g'];

const NAMES: Record<Light, { pin: string; light: string; wire: WireColor }> = {
  r: { pin: 'R', light: '빨간불', wire: 'orange' },
  y: { pin: 'Y', light: '노란불', wire: 'yellow' },
  g: { pin: 'G', light: '초록불', wire: 'green' },
};

/** 신호등의 세 불빛. 보드에 잇지 않은 불빛을 켜려고 하면 오류가 나요. */
export type TrafficLight = Record<Light, Led>;

export interface TrafficOptions {
  /** 브레드보드에서 시작하는 칸 (기본 10) */
  at?: number;
  series?: Series;
}

/**
 * 신호등이에요. 모듈 보기에서는 저항이 들어 있는 신호등 모듈(GND, R, Y, G)을 보드에 바로 잇고,
 * 브레드보드 보기에서는 같은 회로를 낱개 LED와 220Ω 저항으로 꾸며요.
 * pins에는 이을 불빛만 적어요 (예: { r: 'D11' }). 5V에 이으면 스케치 없이 켜지는 회로가 돼요.
 */
export function trafficLight(
  pins: Partial<Record<Light, Net>>,
  { at = 10, series = 'cathode' }: TrafficOptions = {},
): DeviceSpec<TrafficLight> {
  const wired = LIGHTS.filter((light) => pins[light]);
  if (!wired.length) throw new Error('신호등에 이을 불빛이 없어요.');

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

  /** 브레드보드 보기는 아직 불빛 하나만 꾸며요. 여러 불빛은 GND 레일과 함께 2일차에 넣어요. */
  const single = (): Light => {
    if (wired.length > 1) throw new Error('브레드보드 보기의 신호등은 아직 불빛 하나만 꾸밀 수 있어요.');
    return wired[0];
  };
  const layout = lampLayout(at, series, pins[wired[0]]!);

  return {
    footprint(view) {
      if (view === 'module') {
        return {
          leads: moduleLeads(),
          legs: [],
          intro: '신호등 모듈을 점퍼선으로 보드에 바로 이어요. 저항은 모듈 안에 들어 있어요.',
        };
      }
      const light = single();
      return {
        leads: lampLeads(light, pins[light]!, layout, series, NAMES[light].wire),
        legs: lampLegs(layout),
        intro: 'LED와 220Ω 저항을 브레드보드에 꽂고, 점퍼선 2개로 보드와 이어요.',
      };
    },
    create(env) {
      const lamps = Object.fromEntries(wired.map((light) => [light, createLamp(pins[light]!, env)])) as Partial<
        Record<Light, Lamp>
      >;
      const unwired = (light: Light): Led => ({
        set() {
          throw new Error(`신호등의 ${NAMES[light].pin}을 보드에 잇지 않았어요.`);
        },
        level: 0,
      });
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
            const light = single();
            const built = buildLamp(layout, TRAFFIC_COLORS[light], buildEnv);
            lamps[light]!.attach(built.led);
            return { object: built.object };
          }
          const module = createTrafficModule();
          // 디지털 핀에 이으면 보드 뒤쪽(디지털 핀 줄) 옆에, 전원만 쓰면 앞쪽(전원 핀 줄) 옆에 놓아요.
          const lane = wired.some((light) => /^D\d+$/.test(pins[light]!)) ? 'back' : 'front';
          module.place(buildEnv.slot(lane));
          for (const light of wired) lamps[light]!.attach(module.lights[light]);
          return { object: module.group, socket: (lead) => module.socket(lead as TrafficPin) };
        },
      };
    },
  };
}
