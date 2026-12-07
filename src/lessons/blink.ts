import * as THREE from 'three';
import { createLed, createResistor, createWire } from '../scene/parts';
import { Timeline } from '../sim/timeline';
import type { ChoiceParam, Lesson, SimIO, Values } from './types';

const color: ChoiceParam = {
  key: 'color',
  label: 'LED 색',
  type: 'choice',
  value: 'red',
  options: [
    { value: 'red', label: '빨강', color: '#ff3b30' },
    { value: 'green', label: '초록', color: '#30d158' },
    { value: 'blue', label: '파랑', color: '#3a7bff' },
    { value: 'yellow', label: '노랑', color: '#ffcc00' },
  ],
};

const colorOf = (v: Values) => color.options.find((o) => o.value === v.color)?.color ?? '#ff3b30';

export const blink: Lesson = {
  id: 'blink',
  title: 'LED 깜빡이기',
  summary:
    '첫 번째 회로예요. 13번 핀에 연결한 LED를 켰다(HIGH) 껐다(LOW) 하고, 그 사이에 잠깐 기다리면 LED가 깜빡여요.',
  tips: [
    '<code>pinMode()</code>로 핀을 출력으로 정해요.',
    '<code>digitalWrite()</code>는 핀을 5V(HIGH) 또는 0V(LOW)로 만들어요.',
    '<code>delay()</code> 값을 바꿔 깜빡이는 속도를 조절해 보세요.',
    '저항(220Ω)은 LED에 전류가 너무 많이 흐르지 않게 막아요.',
  ],
  params: [
    { key: 'onMs', label: '켜져 있는 시간', type: 'range', min: 50, max: 2000, step: 50, value: 500, unit: 'ms' },
    { key: 'offMs', label: '꺼져 있는 시간', type: 'range', min: 50, max: 2000, step: 50, value: 500, unit: 'ms' },
    color,
  ],
  code: `// LED를 켰다 껐다 반복해요
const int LED_PIN = 13;

void setup() {
  pinMode(LED_PIN, OUTPUT);
}

void loop() {
  digitalWrite(LED_PIN, HIGH);
  delay({{onMs}});
  digitalWrite(LED_PIN, LOW);
  delay({{offMs}});
}`,

  wiring: {
    intro: 'LED와 저항을 브레드보드에 꽂고, 점퍼선 2개로 보드와 이어요.',
    wires: [
      {
        pin: 'D13',
        to: 'LED 긴 다리 (+)',
        color: '#f08a24',
        colorName: '주황',
        note: '13번 핀이 HIGH(5V)가 되면 이 선으로 전류가 흘러 LED가 켜져요.',
      },
      {
        pin: 'GND.1',
        to: '저항 → LED 짧은 다리 (−)',
        color: '#25272c',
        colorName: '검정',
        note: '전류가 돌아가는 길이에요. 220Ω 저항이 LED에 흐르는 전류를 줄여 줘요.',
      },
    ],
  },

  mount(stage, initial) {
    const { board, breadboard: bb } = stage;
    const g = new THREE.Group();
    stage.lessonGroup.add(g);

    let values = initial;
    const led = createLed(colorOf(values));
    led.group.position.copy(bb.hole(10, 'e').lerp(bb.hole(11, 'e'), 0.5));
    const resistor = createResistor(220);
    resistor.position.copy(bb.hole(11, 'b').lerp(bb.hole(15, 'b'), 0.5));
    g.add(
      led.group,
      resistor,
      createWire(board.pin('D13'), bb.hole(10, 'a'), '#f08a24'),
      createWire(board.pin('GND.1'), bb.hole(15, 'a'), '#25272c', 24),
    );

    const timeline = new Timeline();
    let io: SimIO | null = null;
    let level = 0;
    let phaseEnd = 0;

    return {
      setValues(v) {
        values = v;
        led.setColor(colorOf(v));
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
        led.setLevel(level);
        sim.pin('D13', level, 'digital');
        sim.log(`D13 → ${level ? 'HIGH' : 'LOW'}`);
        sim.highlight(level ? 'digitalWrite(LED_PIN, HIGH)' : 'digitalWrite(LED_PIN, LOW)');
        const phase = Number(level ? values.onMs : values.offMs);
        const nth = level ? 0 : 1; // 첫 번째 delay = 켜짐, 두 번째 = 꺼짐
        timeline.at(now + Math.min(120, phase / 2), () => sim.highlight('delay(', nth));
        phaseEnd = now + phase;
      },
      stop() {
        io = null;
        timeline.clear();
        led.setLevel(0);
      },
      dispose() {
        timeline.clear();
      },
    };
  },
};
