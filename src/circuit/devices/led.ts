import type { Values } from '../../lessons/types';
import type { DeviceSpec, Net } from '../types';
import { buildLamp, createLamp, lampLayout, lampLeads, lampLegs, type Led, type ResistorSide } from './lamp';

export interface LedOptions {
  pin: Net;
  color?: string | ((values: Values) => string);
  at?: number;
  series?: ResistorSide;
}

const RED = '#ff3b30';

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
        flowing: () => lamp.handle.level > 0,
        setValues(next) {
          values = next;
          part?.setColor(colorOf(next));
        },
        build(view, buildEnv) {
          if (view === 'module') return null;
          const built = buildLamp(layout, colorOf(values), buildEnv);
          part = built.led;
          lamp.attachPart(built.led);
          return { object: built.object };
        },
      };
    },
  };
}
