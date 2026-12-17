import type { PartInfo } from './types';

/** 보드 전체. 회로를 꾸미는 수업에서는 보드가 카드 하나예요. */
export const BOARD: PartInfo = {
  id: 'board',
  name: 'UNO 보드',
  icon: 'board',
  about: '스케치를 저장하고 실행해요. 핀으로 전기 신호를 내보내거나 읽어요.',
};

export const BREADBOARD: PartInfo = {
  id: 'breadboard',
  name: '브레드보드',
  icon: 'breadboard',
  about: '부품을 꽂아 회로를 꾸며요. 같은 묶음의 구멍 5개는 안에서 이어져 있어요.',
  detail:
    '가운데 홈의 양쪽은 떨어져 있어요. 위아래 가장자리의 긴 줄(레일)은 가로로 길게 이어져 있어서 전원이나 GND를 나눠 쓸 때 써요.',
};

/** 보드 위의 부분들. onBoard는 설계 파일의 부품 이름이에요. */
export const BOARD_PARTS = {
  led: {
    id: 'board-led',
    name: 'L LED',
    icon: 'led',
    about: '13번 핀에 이어진 작은 LED예요.',
    detail: '스케치의 `LED_BUILTIN`이 바로 이 LED예요. 13번 핀이 HIGH가 되면 켜져요.',
    onBoard: ['L'],
    noDot: true,
  },
  mcu: {
    id: 'board-mcu',
    name: '마이크로컨트롤러',
    icon: 'chip',
    about: '보드의 두뇌예요. 업로드한 스케치가 여기에 저장되고 실행돼요.',
    detail: '칩의 이름은 ATmega328P예요.',
    onBoard: ['ZU4'],
  },
  usb: {
    id: 'board-usb',
    name: 'USB 포트',
    icon: 'usb',
    about: '컴퓨터와 이어요. 스케치를 업로드하고 전원을 받아요.',
    detail: '시리얼 모니터와 주고받는 글도 이 케이블로 다녀요.',
    onBoard: ['X2'],
  },
  jack: {
    id: 'board-jack',
    name: '전원 잭',
    icon: 'jack',
    about: '컴퓨터 없이 쓸 때 어댑터나 건전지를 꽂아요.',
    detail: '7~12V 전원을 써요.',
    onBoard: ['X1'],
  },
  // 디지털 핀은 점과 이름표가 하나예요. 설명은 핀 줄(헤더)마다 따로 있어서 이름표에는 이름만 보여요:
  // 줄에 마우스를 올리면 그 줄의 말풍선이 뜨고, 조작 카드에는 두 줄의 설명이 차례로 나와요.
  digital: {
    id: 'board-digital',
    name: '디지털 핀',
    icon: 'pins',
    detail: '~ 표시가 있는 핀(3, 5, 6, 9, 10, 11)은 PWM으로 밝기나 세기도 조절해요.',
    onBoard: ['IOL', 'IOH'],
    areas: [
      { name: '디지털 핀 0~7', about: '0번과 1번은 USB 통신(RX, TX)에도 써요.', onBoard: ['IOL'] },
      { name: '디지털 핀 8~13', about: '같은 줄에 GND, AREF, SDA, SCL 핀도 있어요.', onBoard: ['IOH'] },
    ],
  },
  analog: {
    id: 'board-analog',
    name: '아날로그 입력',
    icon: 'analog',
    about: 'A0~A5 핀이에요. 0~5V 사이의 전압을 0~1023 숫자로 읽어요.',
    onBoard: ['AD'],
  },
  power: {
    id: 'board-power',
    name: '전원 핀',
    icon: 'power',
    about: '5V, 3.3V, GND(0V) 핀이에요. 센서나 회로에 전원을 나눠 줘요.',
    onBoard: ['POWER'],
  },
  reset: {
    id: 'board-reset',
    name: '리셋 버튼',
    icon: 'reset',
    about: '누르면 스케치가 처음(setup)부터 다시 시작해요.',
    onBoard: ['RESET'],
  },
} as const satisfies Record<string, PartInfo>;

/** 보드 위의 작은 부품 한 종류. 같은 종류의 부품은 같은 글을 써요. */
export interface SmallPart {
  kind: string;
  name: string;
  /** 말풍선에 보이는 한 줄 */
  about: string;
  /** 설계 파일의 부품 이름 */
  onBoard: readonly string[];
  /** 아주 작은 부품이에요. 그 종류가 하는 일만 적고, 하나하나가 회로의 어디에 쓰이는지는 적지 않아요. */
  tiny?: boolean;
}

/**
 * 카드가 없는 보드 위의 작은 부품들이에요. 올리면 말풍선에 이름과 한 줄 설명이 떠요.
 * 종류는 공식 보드 설계 파일(vendor/arduino-uno-r3/UNO-TH_Rev3e.brd, CC BY-SA 4.0,
 * https://docs.arduino.cc/hardware/uno-rev3/ )에 적힌 부품 값과 이어진 신호로 하나씩 확인했어요 (2026-12-12).
 * 예: Y1(16MHz)은 USB 통신 칩의 XT1 · XT2에, Y2(세라믹 공진자)는 마이크로컨트롤러의 XTAL1 · XTAL2에 이어져 있어요.
 */
export const BOARD_SMALL: readonly SmallPart[] = [
  { kind: 'crystal', name: '수정 발진자', about: 'USB 통신 칩이 일하는 박자를 1초에 1600만 번 맞춰 줘요.', onBoard: ['Y1'] },
  { kind: 'resonator', name: '세라믹 공진자', about: '마이크로컨트롤러가 일하는 박자를 1초에 1600만 번 맞춰 줘요.', onBoard: ['Y2'] },
  { kind: 'ecap', name: '전해 커패시터', about: '전기를 담아 두어 전원 전압이 출렁이지 않게 해요.', onBoard: ['PC1', 'PC2'] },
  { kind: 'reg5', name: '5V 전압 조정기', about: '전원 잭으로 들어온 높은 전압을 5V로 낮춰요.', onBoard: ['U1'] },
  { kind: 'reg3', name: '3.3V 전압 조정기', about: '5V를 3.3V로 낮춰서 3.3V 핀으로 내보내요.', onBoard: ['U2'] },
  { kind: 'usb-chip', name: 'USB 통신 칩', about: '컴퓨터와 마이크로컨트롤러 사이에서 신호를 전해 줘요.', onBoard: ['U3'] },
  { kind: 'opamp', name: 'OP 앰프', about: '전원 잭과 USB 가운데 어느 전원을 쓸지 골라요.', onBoard: ['U5'] },
  { kind: 'transistor', name: '트랜지스터', about: '전원 잭을 쓰는 동안 USB 전원을 끊는 스위치예요.', onBoard: ['T1'] },
  { kind: 'power-diode', name: '전원 다이오드', about: '전원 잭에 +와 −를 거꾸로 꽂아도 보드를 지켜요.', onBoard: ['D1'] },
  { kind: 'diode', name: '작은 다이오드', about: '리셋 신호의 전압이 5V보다 높아지지 않게 막아요.', onBoard: ['D2', 'D3'] },
  { kind: 'fuse', name: '되돌아오는 퓨즈', about: 'USB로 전류가 너무 많이 흐르면 끊고, 식으면 다시 이어요.', onBoard: ['F1'] },
  { kind: 'resistor-array', name: '저항 묶음', about: '저항 네 개가 한 몸이에요. LED, 신호선, 전압 나누기에 써요.', onBoard: ['RN1', 'RN2', 'RN3', 'RN4'] },
  { kind: 'icsp', name: 'ICSP 헤더', about: '칩에 프로그램을 직접 넣을 때 쓰는 핀 여섯 개예요.', onBoard: ['ICSP', 'ICSP1'] },
  { kind: 'led-on', name: '전원 LED', about: '보드에 전원이 들어와 있는 동안 켜져 있어요.', onBoard: ['ON'] },
  { kind: 'led-tx', name: 'TX LED', about: '보드가 컴퓨터로 데이터를 보낼 때 깜빡여요.', onBoard: ['TX'] },
  { kind: 'led-rx', name: 'RX LED', about: '보드가 컴퓨터에서 데이터를 받을 때 깜빡여요.', onBoard: ['RX'] },
  {
    kind: 'capacitor',
    name: '세라믹 커패시터',
    about: '전기를 아주 잠깐 담아 두어 전압의 잔떨림을 없애요.',
    onBoard: ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8', 'C9', 'C10', 'C11'],
    tiny: true,
  },
  { kind: 'resistor', name: '저항', about: '전류가 너무 많이 흐르지 않게 줄여 줘요.', onBoard: ['R1', 'R2'], tiny: true },
  { kind: 'varistor', name: '배리스터', about: '갑자기 높은 전압이 들어오면 다른 길로 흘려보내 보드를 지켜요.', onBoard: ['Z1', 'Z2'], tiny: true },
  { kind: 'ferrite', name: '페라이트 비드', about: '빠르게 떨리는 전기 잡음을 걸러 내요.', onBoard: ['L1'], tiny: true },
  { kind: 'inductor', name: '인덕터', about: '전류가 갑자기 바뀌지 않게 해서 잡음을 줄여요.', onBoard: ['L2'], tiny: true },
];

/** 부품이 없는 기판에 올렸을 때의 안내예요. 보드의 설명이 아니라 쓰는 법을 알려 줘요. */
export const BOARD_HINT = '부품에 마우스를 올리면 무슨 일을 하는지 알려 줘요.';

const TIPS = new Map<string, { name: string; about: string }>();
for (const part of Object.values<PartInfo>(BOARD_PARTS)) {
  // 설명이 구역마다 따로인 부분(디지털 핀의 두 줄)은 구역의 글이, 나머지는 그 부분의 글이 말풍선에 나와요.
  for (const spot of part.areas ?? [part]) {
    for (const layoutName of spot.onBoard ?? []) TIPS.set(layoutName, { name: spot.name, about: spot.about ?? '' });
  }
}
for (const part of BOARD_SMALL) {
  for (const layoutName of part.onBoard) TIPS.set(layoutName, { name: part.name, about: part.about });
}

/** 설계 파일의 부품 이름(X2, Y1, C3 …)으로 말풍선의 이름과 한 줄 설명을 찾아요. 그리지 않는 부품은 null이에요. */
export function boardTip(layoutName: string): { name: string; about: string } | null {
  return TIPS.get(layoutName) ?? null;
}
