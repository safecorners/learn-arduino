import type { DeviceSpec, Footprint } from '../types';

export interface PowerRailOptions {
  /** 5V 선을 꽂는 + 레일의 칸 (기본 2). GND 선은 그 옆 칸의 − 레일에 꽂아요. */
  at?: number;
}

/**
 * 브레드보드의 앞쪽 전원 레일이에요. 모듈 보기에서 5V가 필요한 모듈이 둘 이상일 때 써요:
 * 보드의 5V 핀은 하나라서, 5V와 GND를 레일에 이어 두고 모듈들은 레일에서 나눠 받아요
 * (센서와 부저에 power: 'rail'을 줘요). 브레드보드 보기에서는 하는 일이 없어요.
 */
export function powerRail({ at = 2 }: PowerRailOptions = {}): DeviceSpec<null> {
  const module: Footprint = {
    leads: [
      {
        id: 'vcc',
        net: '5V',
        hole: { col: at, row: 'bot+' },
        to: '브레드보드 + 레일',
        note: '보드의 5V를 + 레일 전체에 나눠 줘요. 두 모듈의 VCC가 여기서 5V를 받아요.',
      },
      {
        id: 'gnd',
        net: 'GND',
        hole: { col: at + 1, row: 'bot-' },
        to: '브레드보드 − 레일',
        note: '− 레일을 보드의 GND에 이어요. 두 모듈의 GND가 여기로 돌아와요.',
      },
    ],
    legs: [],
    intro: '보드의 5V 핀은 하나라서, 5V와 GND를 브레드보드의 앞쪽 전원 레일(+, −)에 이어 두 모듈이 나눠 쓰게 해요.',
    ground: 'power',
    // 레일은 브레드보드의 한 부분이라 카드가 따로 없어요. 선은 브레드보드의 조작 카드에 나와요.
    partOf: 'breadboard',
  };
  const none: Footprint = { leads: [], legs: [], intro: '' };
  return {
    footprint: (view) => (view === 'module' ? module : none),
    create: () => ({ handle: null, reset() {}, build: () => null }),
  };
}
