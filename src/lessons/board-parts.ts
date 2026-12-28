import type { IconName, LayoutPartName, PartInfo } from './types';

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
    dotShift: { x: 2, z: -0.8 },
    yields: true,
  },
} as const satisfies Record<string, PartInfo>;

export interface SmallPart {
  kind: string;
  name: string;
  icon: IconName;
  about: string;
  detail?: string;
  onBoard: readonly LayoutPartName[];
  tiny?: boolean;
}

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

export const SMALL_LIST: PartInfo = {
  id: 'small-parts',
  name: '작은 부품',
  icon: 'component',
  about: '고르면 무슨 일을 하는지, 보드의 어디에 있는지 보여 줘요.',
};

export const BOARD_HINT = '부품에 마우스를 올리면 무슨 일을 하는지 알려 줘요.';

export interface BoardNote {
  name: string;
  icon: IconName;
  about: string;
  detail?: string;
}

const NOTES = new Map<LayoutPartName, BoardNote>();
for (const part of Object.values<PartInfo>(BOARD_PARTS)) {
  for (const spot of part.areas ?? [part]) {
    for (const layoutName of spot.onBoard ?? []) {
      NOTES.set(layoutName, { name: spot.name, icon: part.icon, about: spot.about ?? '', ...(part.detail && { detail: part.detail }) });
    }
  }
}
for (const { name, icon, about, detail, onBoard } of BOARD_SMALL) {
  for (const layoutName of onBoard) NOTES.set(layoutName, { name, icon, about, ...(detail && { detail }) });
}

export function boardNote(layoutName: LayoutPartName): BoardNote | null {
  return NOTES.get(layoutName) ?? null;
}

export function boardTip(layoutName: LayoutPartName): { name: string; about: string } | null {
  const note = boardNote(layoutName);
  return note && { name: note.name, about: note.about };
}
