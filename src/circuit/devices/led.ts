import type { Values } from '../../lessons/types';
import type { DeviceSpec, Net } from '../types';
import { buildLamp, createLamp, lampLayout, lampLeads, lampLegs, type Led, type Series } from './lamp';

export interface LedOptions {
  /** LED를 켜는 핀 (예: D13) */
  pin: Net;
  /** LED 색(#hex). 실험 값에서 고르는 수업은 함수를 넘겨요. 기본은 빨강이에요. */
  color?: string | ((values: Values) => string);
  /** 브레드보드에서 시작하는 칸 (기본 10) */
  at?: number;
  series?: Series;
}

const RED = '#ff3b30';

/**
 * 낱개 LED 하나와 220Ω 저항이에요. 브레드보드 보기에만 부품이 있어요.
 * 모듈 보기에는 꽂을 부품이 없어서, 핀 상태만 알려요 (13번 핀이면 보드의 L LED가 대신 깜빡여요).
 */
export function led({ pin, color = RED, at = 10, series = 'cathode' }: LedOptions): DeviceSpec<Led> {
  const layout = lampLayout(at, series, pin);
  const colorOf = (values: Values) => (typeof color === 'function' ? color(values) : color);

  return {
    footprint(view) {
      if (view === 'module') return { leads: [], legs: [], intro: '' };
      return {
        leads: lampLeads('led', pin, layout, series, 'orange'),
        legs: lampLegs(layout),
        intro: 'LED와 저항을 브레드보드에 꽂고, 점퍼선 2개로 보드와 이어요.',
        card: {
          name: 'LED와 저항',
          icon: 'led',
          about: 'LED의 긴 다리가 +예요. 220Ω 저항이 LED에 흐르는 전류를 줄여 줘요.',
        },
      };
    },
    create(env) {
      const lamp = createLamp(pin, env);
      let values: Values = {};
      let part: ReturnType<typeof buildLamp>['led'] | null = null;
      return {
        handle: lamp.handle,
        reset: lamp.reset,
        // LED가 켜져 있으면 두 선(보드에서 오는 선, GND로 돌아가는 선)에 전류가 흘러요.
        flowing: () => lamp.handle.level > 0,
        setValues(next) {
          values = next;
          part?.setColor(colorOf(next));
        },
        build(view, buildEnv) {
          if (view === 'module') return null;
          const built = buildLamp(layout, colorOf(values), buildEnv);
          part = built.led;
          lamp.attach(built.led);
          return { object: built.object };
        },
      };
    },
  };
}
