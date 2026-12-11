import * as THREE from 'three';
import { createLed, createPot, createResistor, createWire, wireApex } from '../../scene/parts';
import { Timeline } from '../../sim/timeline';
import { BOARD, BREADBOARD } from '../board-parts';
import type { SceneLesson, SimIO } from '../types';

const READ_INTERVAL = 50; // delay(50)

export const knob: SceneLesson = {
  id: 'knob',
  title: '노브로 밝기 조절',
  // "더 해 보기"의 수업은 진도에 넣지 않아요.
  optional: true,
  summary:
    '가변저항(노브)을 돌리면 A0 핀의 전압이 0~5V 사이에서 바뀌어요. analogRead()로 이 값을 0~1023 숫자로 읽고, 그 값으로 LED 밝기를 정해요.',
  tips: [
    '`analogRead()`는 0~5V를 0~1023으로 바꿔요 (10비트).',
    '`analogWrite()`는 PWM으로 0~255 밝기를 만들어요. ~ 표시가 있는 핀(3, 5, 6, 9, 10, 11)만 돼요.',
    '"켜기/끄기" 모드로 바꾸면 기준값을 넘을 때만 LED가 켜져요.',
    '시리얼 모니터에서 읽은 값을 확인해 보세요.',
  ],
  params: [
    { key: 'pot', label: '노브 위치', type: 'range', min: 0, max: 1023, step: 1, value: 620, on: 'pot' },
    {
      key: 'mode',
      label: 'LED 제어 방식',
      type: 'choice',
      value: 'dim',
      options: [
        {
          value: 'dim',
          label: '밝기 조절',
          note: '노브를 돌린 만큼 LED가 밝아져요.',
          code: '  analogWrite(LED, value / 4);  // 0-255',
        },
        {
          value: 'threshold',
          label: '켜기/끄기',
          note: '기준값을 넘으면 켜지고, 아니면 꺼져요.',
          code: `  if (value > {{threshold}}) {
    digitalWrite(LED, HIGH);
  } else {
    digitalWrite(LED, LOW);
  }`,
        },
      ],
    },
    {
      key: 'threshold',
      pair: 'led',
      label: '기준값',
      type: 'range',
      min: 0,
      max: 1023,
      step: 1,
      value: 512,
      showIf: { key: 'mode', value: 'threshold' },
    },
  ],
  code: `// 노브 값을 읽어 LED 밝기를 정해요
const int POT = A0;
const int LED = 9;

void setup() {
  Serial.begin(9600);
  pinMode(LED, OUTPUT);
}

void loop() {
  int value = analogRead(POT);  // 0-1023
{{mode}}
  Serial.println(value);
  delay(50);
}`,

  wiring: {
    intro: '노브(가변저항)와 LED, 저항을 브레드보드에 꽂고, 점퍼선 5개로 보드와 이어요.',
    wires: [
      { pin: '5V', to: '노브 왼쪽 다리', color: '#d93b30', colorName: '빨강', note: '노브의 한쪽 끝에 5V를 줘요.', part: 'pot' },
      {
        pin: 'A0',
        to: '노브 가운데 다리',
        color: '#e7c21c',
        colorName: '노랑',
        note: '노브를 돌린 만큼 0~5V 사이의 전압이 나와요. 이 전압을 analogRead()로 읽어요.',
        part: 'pot',
      },
      {
        pin: 'GND.2',
        to: '노브 오른쪽 다리',
        color: '#25272c',
        colorName: '검정',
        note: '노브의 반대쪽 끝은 0V예요.',
        part: 'pot',
      },
      {
        pin: 'D9',
        to: 'LED 긴 다리 (+)',
        color: '#2fa35a',
        colorName: '초록',
        note: 'PWM이 되는 핀(~9)이라 LED 밝기를 조절할 수 있어요.',
        part: 'led',
      },
      {
        pin: 'GND.1',
        to: '저항 → LED 짧은 다리 (−)',
        color: '#25272c',
        colorName: '검정',
        note: '전류가 돌아가는 길이에요. 220Ω 저항이 LED에 흐르는 전류를 줄여 줘요.',
        part: 'led',
      },
    ],
  },
  parts: [
    BOARD,
    BREADBOARD,
    {
      id: 'pot',
      name: '가변저항 (노브)',
      icon: 'knob',
      about: '손잡이를 돌린 만큼 가운데 다리의 전압이 0~5V 사이에서 바뀌어요.',
      detail: '양쪽 끝 다리는 5V와 GND에, 가운데 다리는 A0에 이어요.',
    },
    {
      id: 'led',
      name: 'LED와 저항',
      icon: 'led',
      about: 'LED의 긴 다리가 +예요. 220Ω 저항이 LED에 흐르는 전류를 줄여 줘요.',
    },
  ],

  mount({ stage, values: initial }) {
    const { board, breadboard: bb } = stage;
    const g = new THREE.Group();
    stage.lessonGroup.add(g);

    let values = initial;
    const pot = createPot();
    pot.group.position.copy(bb.hole(6, 'h'));
    pot.setValue(Number(values.pot));

    const led = createLed('#ffb020');
    led.group.position.copy(bb.hole(20, 'e').lerp(bb.hole(21, 'e'), 0.5));
    const resistor = createResistor(220);
    resistor.position.copy(bb.hole(21, 'b').lerp(bb.hole(25, 'b'), 0.5));

    // LED와 저항은 설명 카드 하나로 묶어요.
    const lamp = new THREE.Group();
    lamp.add(led.group, resistor);
    g.add(pot.group, lamp);

    // 배선(wiring)에 적은 순서대로: 5V, A0, GND.2, D9, GND.1
    const jumpers: [pin: string, to: THREE.Vector3, color: string, lift: number][] = [
      ['5V', bb.hole(5, 'j'), '#d93b30', 20],
      ['A0', bb.hole(6, 'j'), '#e7c21c', 14],
      ['GND.2', bb.hole(7, 'j'), '#25272c', 17],
      ['D9', bb.hole(20, 'a'), '#2fa35a', 22],
      ['GND.1', bb.hole(25, 'a'), '#25272c', 28],
    ];
    const wireAnchors = jumpers.map(([pin, to, color, lift]) => {
      g.add(createWire(board.pin(pin), to, color, lift));
      return wireApex(board.pin(pin), to, lift);
    });

    const timeline = new Timeline();
    let io: SimIO | null = null;
    let nextRead = 0;

    return {
      parts: { pot: pot.group, led: lamp },
      wireAnchors,
      setValues(v) {
        values = v;
        pot.setValue(Number(v.pot));
      },
      start(simIO) {
        io = simIO;
        nextRead = 0;
      },
      update(now) {
        if (!io) return;
        timeline.run(now);
        if (now < nextRead) return;
        nextRead = now + READ_INTERVAL;
        const sim = io;

        // 실제 ADC처럼 값이 살짝 흔들려요.
        const noise = Math.round((Math.random() * 2 - 1) * 3);
        const reading = THREE.MathUtils.clamp(Number(values.pot) + noise, 0, 1023);
        sim.pin('A0', reading / 1023, 'analog');
        sim.highlight('analogRead(POT)');

        timeline.at(now + 15, () => {
          if (values.mode === 'dim') {
            const pwm = Math.floor(reading / 4);
            led.setLevel(pwm / 255);
            sim.pin('D9', pwm / 255, 'pwm');
            sim.highlight('analogWrite(LED');
          } else {
            const on = reading > Number(values.threshold);
            led.setLevel(on ? 1 : 0);
            sim.pin('D9', on ? 1 : 0, 'digital');
            sim.highlight(on ? 'digitalWrite(LED, HIGH)' : 'digitalWrite(LED, LOW)');
          }
        });
        timeline.at(now + 30, () => {
          sim.serial(String(reading));
          sim.highlight('Serial.println');
        });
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
