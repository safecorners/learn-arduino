import type { IconName, PartInfo } from './types';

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
    // 처음 시점에서 버튼의 왼쪽 앞이 USB 포트에 가려요. 보이는 오른쪽 뒤에 점을 찍어요.
    dotShift: { x: 2, z: -0.8 },
    yields: true,
  },
} as const satisfies Record<string, PartInfo>;

/** 보드 위의 작은 부품 한 종류. 같은 종류의 부품은 같은 글을 써요. */
export interface SmallPart {
  kind: string;
  name: string;
  /** 설명 카드와 목록에 보이는 그림 */
  icon: IconName;
  /** 말풍선과 설명 카드에 보이는 한 줄 */
  about: string;
  /** 설명 카드에서 더 보여 주는 글. 아주 작은 부품(tiny)에는 없어요. */
  detail?: string;
  /** 설계 파일의 부품 이름 */
  onBoard: readonly string[];
  /** 아주 작은 부품이에요. 그 종류가 하는 일만 적고, 하나하나가 회로의 어디에 쓰이는지는 적지 않아요. */
  tiny?: boolean;
}

/**
 * 부품 카드가 없는 보드 위의 작은 부품들이에요. 올리면 말풍선이, 누르거나 목록에서 고르면 설명 카드가 떠요.
 * 종류는 공식 보드 설계 파일(vendor/arduino-uno-r3/UNO-TH_Rev3e.brd, CC BY-SA 4.0,
 * https://docs.arduino.cc/hardware/uno-rev3/ )에 적힌 부품 값과 이어진 신호로 하나씩 확인했어요 (2026-12-12).
 * 예: Y1(16MHz)은 USB 통신 칩의 XT1 · XT2에, Y2(세라믹 공진자)는 마이크로컨트롤러의 XTAL1 · XTAL2에 이어져 있어요.
 * 긴 설명도 같은 파일로 확인했어요 (2026-12-17). 예: T1은 USB 전원과 5V 사이에 있고 U5가 켜고 꺼요.
 * F1은 500mA까지 흘려요(MF-MSMF050). U5의 남는 반쪽은 13번 핀의 신호를 L LED에 전해요. D2와 D3은 두 칩의 리셋에 하나씩 있어요.
 */
export const BOARD_SMALL: readonly SmallPart[] = [
  {
    kind: 'crystal',
    name: '수정 발진자',
    icon: 'component',
    about: 'USB 통신 칩이 일하는 박자를 1초에 1600만 번 맞춰 줘요.',
    detail: '수정에 전기를 흘리면 늘 같은 빠르기로 떨려요. USB 통신은 박자가 아주 정확해야 해서 수정을 써요.',
    onBoard: ['Y1'],
  },
  {
    kind: 'resonator',
    name: '세라믹 공진자',
    icon: 'component',
    about: '마이크로컨트롤러가 일하는 박자를 1초에 1600만 번 맞춰 줘요.',
    detail: '`delay()`로 기다리는 시간도 이 박자를 세어서 재요. 수정 발진자보다 작고, 정확하기는 조금 덜해요.',
    onBoard: ['Y2'],
  },
  {
    kind: 'ecap',
    name: '전해 커패시터',
    icon: 'component',
    about: '전기를 담아 두어 전원 전압이 출렁이지 않게 해요.',
    detail: '하나는 전원 잭으로 들어온 전압에, 하나는 5V에 이어져 있어요. +와 −가 있는 부품이고, 검은 표시가 있는 쪽이 −예요. 윗면의 + 모양 홈은 극 표시가 아니에요.',
    onBoard: ['PC1', 'PC2'],
  },
  {
    kind: 'reg5',
    name: '5V 전압 조정기',
    icon: 'chip',
    about: '전원 잭으로 들어온 높은 전압을 5V로 낮춰요.',
    detail: '낮춘 만큼의 전기는 열이 돼요. 그래서 전원 잭에 꽂은 전압이 높을수록 더 뜨거워져요.',
    onBoard: ['U1'],
  },
  {
    kind: 'reg3',
    name: '3.3V 전압 조정기',
    icon: 'chip',
    about: '5V를 3.3V로 낮춰서 3.3V 핀으로 내보내요.',
    detail: '3.3V로 일하는 센서에 전원을 줄 때 써요. 5V 전압 조정기보다 작아서, 내보낼 수 있는 전류도 적어요.',
    onBoard: ['U2'],
  },
  {
    kind: 'usb-chip',
    name: 'USB 통신 칩',
    icon: 'chip',
    about: '컴퓨터와 마이크로컨트롤러 사이에서 신호를 전해 줘요.',
    detail: '칩의 이름은 ATmega16U2예요. 업로드를 시작할 때 마이크로컨트롤러를 리셋하는 신호도 이 칩이 보내요.',
    onBoard: ['U3'],
  },
  {
    kind: 'opamp',
    name: 'OP 앰프',
    icon: 'chip',
    about: '전원 잭과 USB 가운데 어느 전원을 쓸지 골라요.',
    detail: '두 전압을 견줘서, 전원 잭에 충분한 전압이 들어오면 USB 전원을 끊게 해요. 13번 핀의 신호를 L LED에 전하는 일도 해요.',
    onBoard: ['U5'],
  },
  {
    kind: 'transistor',
    name: '트랜지스터',
    icon: 'chip',
    about: '전원 잭을 쓰는 동안 USB 전원을 끊는 스위치예요.',
    detail: '손으로 누르는 대신 전기 신호로 켜고 꺼요. 그 신호는 OP 앰프가 보내요.',
    onBoard: ['T1'],
  },
  {
    kind: 'power-diode',
    name: '전원 다이오드',
    icon: 'component',
    about: '전원 잭에 +와 −를 거꾸로 꽂아도 보드를 지켜요.',
    detail: '다이오드는 전류를 한쪽으로만 흘려요. 띠가 있는 쪽이 전류가 나가는 쪽이에요.',
    onBoard: ['D1'],
  },
  {
    kind: 'diode',
    name: '보호 다이오드',
    icon: 'component',
    about: '리셋 신호의 전압이 5V보다 높아지지 않게 막아요.',
    detail: '마이크로컨트롤러와 USB 통신 칩의 리셋에 하나씩 있어요. 전압이 5V를 넘으면 5V 쪽으로 흘려보내요.',
    onBoard: ['D2', 'D3'],
  },
  {
    kind: 'fuse',
    name: '자동 복구 퓨즈',
    icon: 'component',
    about: 'USB로 전류가 너무 많이 흐르면 끊고, 식으면 다시 이어요.',
    detail: '500mA까지는 그대로 흘려요. 회로를 잘못 이었을 때 컴퓨터의 USB 포트를 지켜 주고, 갈아 끼우지 않아도 돼요.',
    onBoard: ['F1'],
  },
  {
    kind: 'resistor-array',
    name: '저항 묶음',
    icon: 'component',
    about: '저항 4개가 한 몸이에요. LED, 신호선, 전압 나누기에 써요.',
    detail: '저항을 하나씩 붙이는 것보다 자리를 덜 차지해요. 보드의 작은 LED에 흐르는 전류도 이 저항들이 줄여 줘요.',
    onBoard: ['RN1', 'RN2', 'RN3', 'RN4'],
  },
  {
    kind: 'icsp',
    name: 'ICSP 헤더',
    icon: 'pins',
    about: '칩에 프로그램을 직접 넣을 때 쓰는 핀 6개예요.',
    detail: '하나는 마이크로컨트롤러, 하나는 USB 통신 칩에 이어져 있어요. 스케치는 USB로 업로드하니까 수업에서는 쓰지 않아요.',
    onBoard: ['ICSP', 'ICSP1'],
  },
  {
    kind: 'led-on',
    name: '전원 LED',
    icon: 'led',
    about: '보드에 전원이 들어와 있는 동안 켜져 있어요.',
    detail: '스케치로 끄거나 켤 수 없어요. 꺼져 있으면 USB 케이블이 잘 꽂혔는지 먼저 확인해요.',
    onBoard: ['ON'],
  },
  {
    kind: 'led-tx',
    name: 'TX LED',
    icon: 'led',
    about: '보드가 컴퓨터로 데이터를 보낼 때 깜빡여요.',
    detail: 'TX는 "보내기"라는 뜻이에요. 스케치가 시리얼 모니터로 글을 보낼 때 깜빡이고, USB 통신 칩이 켜고 꺼요.',
    onBoard: ['TX'],
  },
  {
    kind: 'led-rx',
    name: 'RX LED',
    icon: 'led',
    about: '보드가 컴퓨터에서 데이터를 받을 때 깜빡여요.',
    detail: 'RX는 "받기"라는 뜻이에요. 실제 보드에서는 스케치를 업로드할 때 빠르게 깜빡이고, USB 통신 칩이 켜고 꺼요.',
    onBoard: ['RX'],
  },
  {
    kind: 'capacitor',
    name: '세라믹 커패시터',
    icon: 'component',
    about: '전기를 아주 잠깐 담아 두어 전압의 잔떨림을 없애요.',
    onBoard: ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8', 'C9', 'C10', 'C11'],
    tiny: true,
  },
  { kind: 'resistor', name: '저항', icon: 'component', about: '전류가 너무 많이 흐르지 않게 줄여 줘요.', onBoard: ['R1', 'R2'], tiny: true },
  {
    kind: 'varistor',
    name: '배리스터',
    icon: 'component',
    about: '갑자기 높은 전압이 들어오면 다른 길로 흘려보내 보드를 지켜요.',
    onBoard: ['Z1', 'Z2'],
    tiny: true,
  },
  { kind: 'ferrite', name: '페라이트 비드', icon: 'component', about: '빠르게 떨리는 전기 잡음을 걸러 내요.', onBoard: ['L1'], tiny: true },
  { kind: 'inductor', name: '인덕터', icon: 'component', about: '전류가 갑자기 바뀌지 않게 해서 잡음을 줄여요.', onBoard: ['L2'], tiny: true },
];

/** 작은 부품의 목록 카드. "UNO 보드" 카드가 없는 수업(보드만 보는 수업)에서 도구 막대의 단추로 열어요. */
export const SMALL_LIST: PartInfo = {
  id: 'small-parts',
  name: '작은 부품',
  icon: 'component',
  about: '고르면 무슨 일을 하는지, 보드의 어디에 있는지 보여 줘요.',
};

/** 부품이 없는 기판에 올렸을 때의 안내예요. 보드의 설명이 아니라 쓰는 법을 알려 줘요. */
export const BOARD_HINT = '부품에 마우스를 올리면 무슨 일을 하는지 알려 줘요.';

/** 보드에 그린 부품 하나의 글과 그림 */
export interface BoardNote {
  name: string;
  icon: IconName;
  about: string;
  detail?: string;
}

const NOTES = new Map<string, BoardNote>();
for (const part of Object.values<PartInfo>(BOARD_PARTS)) {
  // 설명이 구역마다 따로인 부분(디지털 핀의 두 줄)은 구역의 이름과 설명에, 그 부분 전체의 긴 설명이 붙어요.
  for (const spot of part.areas ?? [part]) {
    for (const layoutName of spot.onBoard ?? []) {
      NOTES.set(layoutName, { name: spot.name, icon: part.icon, about: spot.about ?? '', ...(part.detail && { detail: part.detail }) });
    }
  }
}
for (const { name, icon, about, detail, onBoard } of BOARD_SMALL) {
  for (const layoutName of onBoard) NOTES.set(layoutName, { name, icon, about, ...(detail && { detail }) });
}

/** 설계 파일의 부품 이름(X2, Y1, C3 …)으로 설명 카드의 글과 그림을 찾아요. 그리지 않는 부품은 null이에요. */
export function boardNote(layoutName: string): BoardNote | null {
  return NOTES.get(layoutName) ?? null;
}

/** 설계 파일의 부품 이름으로 말풍선의 이름과 한 줄 설명을 찾아요. 설명 카드의 글과 같아요. */
export function boardTip(layoutName: string): { name: string; about: string } | null {
  const note = boardNote(layoutName);
  return note && { name: note.name, about: note.about };
}
