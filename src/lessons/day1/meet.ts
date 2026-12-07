import { createCallout } from '../../scene/callout';
import { Timeline } from '../../sim/timeline';
import type { ChoiceParam, SceneLesson, SimIO, Values } from '../types';

/** 살펴볼 부분: 설계 파일의 부품 이름(parts)에 화살표를 띄워요. */
const PARTS: (ChoiceParam['options'][number] & { parts: string[] })[] = [
  {
    value: 'led',
    label: 'L LED',
    parts: ['L'],
    note: '13번 핀에 연결된 작은 LED예요. 이번 예제가 이 LED를 깜빡여요. LED_BUILTIN이 바로 이 LED예요.',
  },
  {
    value: 'mcu',
    label: '마이크로컨트롤러',
    parts: ['ZU4'],
    note: '보드의 두뇌(ATmega328P)예요. 업로드한 스케치가 여기에 저장되고 실행돼요.',
  },
  {
    value: 'usb',
    label: 'USB 포트',
    parts: ['X2'],
    note: '컴퓨터와 연결해요. 스케치를 업로드하고, 전원을 받고, 시리얼 모니터로 대화해요.',
  },
  {
    value: 'jack',
    label: '전원 잭',
    parts: ['X1'],
    note: '컴퓨터 없이 쓸 때 7~12V 어댑터나 건전지를 꽂아요.',
  },
  {
    value: 'digital',
    label: '디지털 핀',
    parts: ['IOL', 'IOH'],
    note: '0~13번 핀이에요. HIGH(5V)나 LOW(0V)를 내보내거나 읽어요. ~ 표시가 있는 핀은 PWM도 돼요.',
  },
  {
    value: 'analog',
    label: '아날로그 입력',
    parts: ['AD'],
    note: 'A0~A5 핀이에요. 0~5V 사이의 전압을 0~1023 숫자로 읽어요.',
  },
  {
    value: 'power',
    label: '전원 핀',
    parts: ['POWER'],
    note: '5V, 3.3V, GND(0V) 핀이에요. 센서나 회로에 전원을 나눠 줘요.',
  },
  {
    value: 'reset',
    label: '리셋 버튼',
    parts: ['RESET'],
    note: '누르면 스케치가 처음(setup)부터 다시 시작해요.',
  },
];

const part: ChoiceParam = { key: 'part', label: '살펴볼 부분', type: 'choice', value: 'led', options: PARTS };

/**
 * 1일차 둘째 단계: 첫 스케치를 보드에 올려요 (원본 first_upload.ino).
 * 회로 없이 보드의 L LED를 깜빡이고, 보드의 각 부분도 함께 둘러봐요.
 */
export const meet: SceneLesson = {
  id: 'meet',
  title: '내 첫 코드 업로드하기',
  tag: '첫 업로드',
  view: 'board',
  summary:
    '보드의 L 표시 LED를 1초 간격으로 깜빡여요. 보드에 달린 LED를 쓰니까 회로를 꾸미지 않아도 돼요. 보드의 각 부분이 무엇을 하는지도 함께 살펴봐요.',
  tips: [
    '`setup()`은 보드가 시작될 때 한 번 실행돼요. `loop()`는 위에서 아래로 실행한 뒤 다시 처음으로 돌아가요.',
    '`HIGH`로 켜고, `LOW`로 끄고, `delay()`로 기다려요.',
    '`LED_BUILTIN`은 보드에 달린 L LED(13번 핀)를 뜻해요.',
    '"살펴볼 부분"을 바꾸면 보드에서 그 부분을 가리켜요.',
    '실제 보드에 올릴 때는 "복사"한 코드를 새 스케치에 붙여 넣고, 보드와 포트를 고른 뒤 업로드해요.',
    '업로드가 막히면 보드와 포트 선택, USB 케이블(충전 전용인지)을 차례로 확인해요.',
  ],
  checks: [
    { id: 'upload-1', label: 'Arduino Uno와 연결된 포트를 선택하고 업로드했어요.' },
    { id: 'upload-2', label: '보드의 L 표시 LED가 켜졌다 꺼지는 것을 확인했어요.' },
  ],
  source: { day: 1, step: 'upload', file: 'first_upload.ino' },
  params: [
    part,
    { key: 'interval', label: '깜빡임 간격', type: 'range', min: 100, max: 2000, step: 100, value: 1000, unit: 'ms' },
  ],
  code: `// 1일차: 보드에 내장된 L 표시 LED 깜빡이기
void setup() {
  pinMode(LED_BUILTIN, OUTPUT);
}

void loop() {
  digitalWrite(LED_BUILTIN, HIGH);
  delay({{interval}});
  digitalWrite(LED_BUILTIN, LOW);
  delay({{interval}});
}`,

  mount({ stage, values: initial }) {
    const callout = createCallout();
    stage.overlay.add(callout.group); // 윤곽선 합성 뒤에 맨 위로 그려요.

    let values: Values = initial;
    const point = (v: Values) => {
      const p = PARTS.find((o) => o.value === v.part) ?? PARTS[0];
      callout.show(stage.board.bounds(p.parts), p.label);
    };
    point(values);

    const timeline = new Timeline();
    let io: SimIO | null = null;
    let level = 0;
    let phaseEnd = 0;

    return {
      setValues(v) {
        values = v;
        point(v);
      },
      start(simIO) {
        io = simIO;
        level = 0;
        phaseEnd = 0;
      },
      update(now) {
        if (!io) return;
        timeline.run(now);
        if (now < phaseEnd) return;
        const sim = io;
        level = level ? 0 : 1;
        // Workbench가 D13 신호로 보드의 L LED를 켜고 꺼요.
        sim.pin('D13', level, 'digital');
        sim.log(`LED_BUILTIN(13) → ${level ? 'HIGH' : 'LOW'}`);
        sim.highlight(level ? 'digitalWrite(LED_BUILTIN, HIGH)' : 'digitalWrite(LED_BUILTIN, LOW)');
        const interval = Number(values.interval);
        const nth = level ? 0 : 1;
        timeline.at(now + Math.min(120, interval / 2), () => sim.highlight('delay(', nth));
        phaseEnd = now + interval;
      },
      stop() {
        io = null;
        timeline.clear();
      },
      dispose() {
        timeline.clear();
      },
    };
  },
};
