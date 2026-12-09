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
    about: '0~13번 핀이에요. HIGH(5V)나 LOW(0V)를 내보내거나 읽어요.',
    detail: '~ 표시가 있는 핀(3, 5, 6, 9, 10, 11)은 PWM으로 밝기나 세기도 조절해요.',
    onBoard: ['IOL', 'IOH'],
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
