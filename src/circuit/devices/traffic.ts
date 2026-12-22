import { createTrafficModule, TRAFFIC_COLORS, type TrafficPin } from '../../scene/modules';
import type { WireColor } from '../colors';
import { isDigital, isSignal, pinLabel } from '../pins';
import type { DeviceSpec, Lead, Net } from '../types';
import { buildLamp, createLamp, lampLayout, lampLeads, lampLegs, type Led, type Series } from './lamp';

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
  /** 저항을 다는 쪽 (기본: GND 쪽) */
  series?: Series;
}

/**
 * 신호등이에요. 모듈 보기에서는 저항이 들어 있는 신호등 모듈(GND, R, Y, G)을 보드에 바로 잇고,
 * 브레드보드 보기에서는 같은 회로를 낱개 LED와 220Ω 저항으로 꾸며요.
 * pins에는 이을 불빛 하나를 적어요 (예: { r: '5V' }). 5V에 이으면 스케치 없이 켜지는 회로가 돼요.
 */
export function trafficLight(
  pins: Partial<Record<Light, Net>>,
  { at = 10, series = 'cathode' }: TrafficOptions = {},
): DeviceSpec<TrafficLight> {
  const wired = LIGHTS.filter((light) => pins[light]);
  if (wired.length !== 1) throw new Error('신호등에는 불빛 하나를 이어요.');
  const light = wired[0];
  const net = pins[light]!;
  const { pin, light: name, wire } = NAMES[light];
  const layout = lampLayout(at, series, net);

  const moduleLeads: Lead[] = [
    {
      id: light,
      net,
      color: wire,
      to: `신호등 ${pin}`,
      note: isSignal(net)
        ? `${pinLabel(net)}이 HIGH(5V)가 되면 ${name}이 켜져요.`
        : `5V에서 나온 전류가 모듈 안의 저항을 지나 ${name} LED로 들어가요.`,
    },
    {
      id: 'gnd',
      net: 'GND',
      to: '신호등 GND',
      note: 'LED를 지난 전류가 GND로 돌아가는 길이에요. 이 길이 끊기면 전류가 흐르지 않아요.',
    },
  ];

  return {
    footprint(view) {
      if (view === 'module') {
        return {
          leads: moduleLeads,
          legs: [],
          intro: '신호등 모듈을 점퍼선으로 보드에 바로 이어요. 저항은 모듈 안에 들어 있어요.',
          card: {
            name: '신호등 모듈',
            icon: 'traffic',
            about: '빨강, 노랑, 초록 LED가 한 판에 달려 있어요. 핀에 5V가 들어오면 그 불빛이 켜져요.',
          },
        };
      }
      return {
        leads: lampLeads(light, net, layout, series, wire),
        legs: lampLegs(layout),
        intro: 'LED와 220Ω 저항을 브레드보드에 꽂고, 점퍼선 2개로 보드와 이어요.',
        card: {
          name: 'LED와 저항',
          icon: 'led',
          about: 'LED의 긴 다리가 +예요. 220Ω 저항이 LED에 흐르는 전류를 줄여 줘요.',
        },
      };
    },
    create(env) {
      const lamp = createLamp(net, env);
      const unwired = (other: Light): Led => ({
        set() {
          throw new Error(`신호등의 ${NAMES[other].pin}을 보드에 잇지 않았어요.`);
        },
        level: 0,
      });
      const handle = Object.fromEntries(
        LIGHTS.map((each) => [each, each === light ? lamp.handle : unwired(each)]),
      ) as TrafficLight;

      return {
        handle,
        reset: lamp.reset,
        // 잇는 불빛은 하나라서, 그 불빛이 켜져 있으면 두 선(불빛의 선, GND 선)에 전류가 흘러요.
        flowing: () => lamp.handle.level > 0,
        build(view, buildEnv) {
          if (view === 'breadboard') {
            const built = buildLamp(layout, TRAFFIC_COLORS[light], buildEnv);
            lamp.attach(built.led);
            return { object: built.object };
          }
          const module = createTrafficModule();
          // 디지털 핀에 이으면 보드 뒤쪽(디지털 핀 줄) 옆에, 전원에 이으면 앞쪽(전원 핀 줄) 옆에 놓아요.
          module.place(buildEnv.slot(isDigital(net) ? 'back' : 'front'));
          lamp.attach(module.lights[light]);
          return { object: module.group, socket: (lead) => module.socket(lead as TrafficPin) };
        },
      };
    },
  };
}
