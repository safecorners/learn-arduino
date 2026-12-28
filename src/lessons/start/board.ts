import { BOARD_PARTS } from '../board-parts';
import type { SceneLesson, SimIO } from '../types';

const SETUP_LINE_HOLD_MS = 1000;

export const board: SceneLesson = {
  id: 'board',
  title: '보드 알아보기',
  tag: '보드 둘러보기',
  view: 'board',
  summary:
    'UNO 보드의 각 부분이 어디에 있고 무엇을 하는지 둘러보고, "L LED" 카드에서 스케치를 실행해 작은 LED를 켜 봐요. UNO는 ATmega328P 마이크로컨트롤러를 단 보드예요. 업로드한 스케치를 실행하고, 핀으로 LED를 켜거나 센서의 값을 읽어요.',
  tips: [
    '"L LED" 카드를 누르고 "▶ 실행해서 보기"를 누르면 스케치가 실행되고, L LED가 노랗게 빛나요. 다시 누르면 꺼져요. 아주 작은 LED라서 잘 안 보이면 "여기로 확대"를 누르거나 두 손가락으로 벌려 크게 봐요.',
    '보드 위의 점이나 설명 카드를 누르면 그 부분을 크게 보고 설명을 읽을 수 있어요. 3D 화면을 끌면 보드가 돌아가고, 마우스 휠(휴대폰은 두 손가락으로 벌리기)로 크게 볼 수 있어요. 돌려서 다른 부분 뒤로 숨은 부분은 점과 이름표가 함께 숨고, 크게 확대해 이름표를 놓을 빈 자리가 없는 부분은 점만 남아요(작은 L LED에는 점이 없어요). 점을 누르면 설명이 나와요.',
    '`setup()`은 보드가 시작될 때 한 번 실행돼요. 여기서 켠 LED는 그대로 켜져 있어요. `loop()`는 계속 되풀이되는 곳인데, 지금은 할 일이 없어서 비워 뒀어요.',
    'USB 포트로 컴퓨터와 이어서 스케치를 올리고 전원을 받아요. 컴퓨터 없이 쓸 때는 전원 잭에 어댑터나 건전지를 꽂아요.',
    '마이크로컨트롤러(ATmega328P)는 보드의 두뇌예요. 업로드한 스케치가 여기에 저장되고, 전원이 들어오면 처음부터 실행돼요.',
    '디지털 핀 0~13번은 HIGH(5V)나 LOW(0V)를 내보내거나 읽어요. 0~7번과 8~13번, 두 줄로 나뉘어 있어요. `~` 표시가 있는 핀(3, 5, 6, 9, 10, 11)은 PWM으로 밝기나 세기도 조절해요.',
    '아날로그 입력 A0~A5는 0~5V 사이의 전압을 0~1023 숫자로 읽어요. 조도센서처럼 값이 조금씩 바뀌는 센서를 여기에 이어요.',
    '전원 핀의 5V, 3.3V, GND로 회로에 전원을 나눠 줘요. GND(0V)는 회로의 기준이라서, 부품의 GND는 모두 보드의 GND와 이어요.',
    '0번과 1번 핀은 USB 통신(시리얼)에도 쓰여서, 부품은 2번 핀부터 잇는 것이 좋아요.',
  ],
  checks: [
    { id: 'board-1', label: 'USB 포트, 전원 잭, 마이크로컨트롤러의 자리와 하는 일을 찾았어요.' },
    { id: 'board-2', label: '디지털 핀, 아날로그 입력, 전원 핀(5V, GND)의 자리를 찾았어요.' },
  ],
  finish: 'run-and-checks',
  parts: [
    BOARD_PARTS.usb,
    BOARD_PARTS.mcu,
    BOARD_PARTS.digital,
    BOARD_PARTS.jack,
    BOARD_PARTS.power,
    BOARD_PARTS.analog,
    BOARD_PARTS.led,
  ],
  params: [],
  code: `// 시작하기: 보드에 달린 L LED 켜기
void setup() {
  pinMode(LED_BUILTIN, OUTPUT);
  digitalWrite(LED_BUILTIN, HIGH);
}

void loop() {
  // 되풀이할 일이 없어서 비워 뒀어요.
}`,

  mount() {
    let ioUntilLoop: SimIO | null = null;
    let setupLineShownMs = 0;

    return {
      setValues() {},
      start(sim) {
        ioUntilLoop = sim;
        setupLineShownMs = 0;
        sim.pin('D13', 1);
        sim.log('LED_BUILTIN(13) → HIGH');
        sim.highlight('digitalWrite(LED_BUILTIN, HIGH)');
      },
      update(_now, dt) {
        if (!ioUntilLoop) return;
        setupLineShownMs += dt;
        if (setupLineShownMs < SETUP_LINE_HOLD_MS) return;
        ioUntilLoop.highlight('void loop()');
        ioUntilLoop = null;
      },
      stop() {
        ioUntilLoop = null;
      },
      dispose() {},
    };
  },
};
