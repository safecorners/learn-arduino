import { BOARD_PARTS } from '../board-parts';
import type { SceneLesson } from '../types';

/**
 * 맨 처음 수업: 코드를 쓰기 전에 보드의 각 부분을 둘러봐요. 원본 수업에는 없는 단계예요.
 * 스케치가 없어서 확인 항목을 모두 체크하면 끝나요. 부분마다 설명 카드가 붙어요.
 */
export const board: SceneLesson = {
  id: 'board',
  title: '보드 알아보기',
  tag: '보드 둘러보기',
  view: 'board',
  summary:
    'UNO 보드는 ATmega328P 마이크로컨트롤러를 단 보드예요. 업로드한 스케치를 실행하고, 핀으로 LED를 켜거나 센서의 값을 읽어요. 코드를 쓰기 전에 보드의 각 부분이 어디에 있고 무엇을 하는지 둘러봐요.',
  tips: [
    '보드 위의 점이나 설명 카드를 누르면 그 부분을 크게 보고 설명을 읽을 수 있어요. 끌어서 돌리고, 스크롤해서 크게 볼 수 있어요.',
    'USB 포트로 컴퓨터와 이어서 스케치를 올리고 전원을 받아요. 컴퓨터 없이 쓸 때는 전원 잭에 어댑터나 건전지를 꽂아요.',
    '마이크로컨트롤러(ATmega328P)는 보드의 두뇌예요. 업로드한 스케치가 여기에 저장되고, 전원이 들어오면 처음부터 실행돼요.',
    '디지털 핀 0~13번은 HIGH(5V)나 LOW(0V)를 내보내거나 읽어요. `~` 표시가 있는 핀(3, 5, 6, 9, 10, 11)은 PWM으로 밝기나 세기도 조절해요.',
    '아날로그 입력 A0~A5는 0~5V 사이의 전압을 0~1023 숫자로 읽어요. 조도센서처럼 값이 조금씩 바뀌는 센서를 여기에 이어요.',
    '전원 핀의 5V, 3.3V, GND로 회로에 전원을 나눠 줘요. GND(0V)는 회로의 기준이라서, 부품의 GND는 모두 보드의 GND와 이어요.',
    '0번과 1번 핀은 USB 통신(시리얼)에도 쓰여서, 부품은 2번 핀부터 잇는 것이 좋아요.',
  ],
  checks: [
    { id: 'board-1', label: 'USB 포트, 전원 잭, 마이크로컨트롤러의 자리와 하는 일을 찾았어요.' },
    { id: 'board-2', label: '디지털 핀, 아날로그 입력, 전원 핀(5V, GND)의 자리를 찾았어요.' },
  ],
  // 보드의 큰 부분 여섯이 설명 카드가 돼요. L LED와 리셋 버튼은 다음 수업(내 첫 코드 업로드하기)에서 만나요.
  parts: [
    BOARD_PARTS.usb,
    BOARD_PARTS.mcu,
    BOARD_PARTS.digital,
    BOARD_PARTS.jack,
    BOARD_PARTS.power,
    BOARD_PARTS.analog,
  ],
  params: [],

  // 스케치가 없어서 움직이는 것이 없어요.
  mount() {
    return {
      setValues() {},
      start() {},
      update() {},
      stop() {},
      dispose() {},
    };
  },
};
