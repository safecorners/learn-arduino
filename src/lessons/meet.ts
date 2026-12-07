import { createCallout } from '../scene/callout';
import { Timeline } from '../sim/timeline';
import type { ChoiceParam, Lesson, SimIO, Values } from './types';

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

export const meet: Lesson = {
  id: 'meet',
  title: '아두이노 만나기',
  view: 'board',
  summary:
    '아두이노 보드를 처음 만나 봐요. 보드의 각 부분이 무엇을 하는지 살펴보고, 첫 예제 Blink로 보드에 달린 L LED를 깜빡여 봐요. 회로를 꾸밀 필요가 없어요.',
  tips: [
    '"살펴볼 부분"을 바꾸면 보드에서 그 부분을 가리켜요.',
    '<code>setup()</code>은 전원이 켜질 때 한 번, <code>loop()</code>는 끝없이 반복해서 실행돼요.',
    '<code>LED_BUILTIN</code>은 보드에 달린 L LED(13번 핀)를 뜻해요.',
    '깜빡임 간격을 바꾸고 다시 실행해 보세요.',
  ],
  params: [
    part,
    { key: 'interval', label: '깜빡임 간격', type: 'range', min: 100, max: 2000, step: 100, value: 1000, unit: 'ms' },
  ],
  code: `// Blink: 보드에 달린 LED를 켰다 껐다 반복해요
void setup() {
  // LED_BUILTIN은 13번 핀이에요
  pinMode(LED_BUILTIN, OUTPUT);
}

void loop() {
  digitalWrite(LED_BUILTIN, HIGH);
  delay({{interval}});
  digitalWrite(LED_BUILTIN, LOW);
  delay({{interval}});
}`,

  mount(stage, initial) {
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
        // main.ts가 D13 신호로 보드의 L LED를 켜고 꺼요.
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
