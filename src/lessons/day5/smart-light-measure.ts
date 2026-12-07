import { createProgram } from '../../sim/program';
import { AMBIENT, COVER, MEASURE_HINT, readLight, SITUATIONS, situationOf } from '../day4/sketch';
import { circuitLesson } from '../types';
import { INTERVAL, streetlightCircuit } from './circuit';

/**
 * 5일차 첫 단계: 센서와 빨간불을 함께 잇고, 조건을 정하기 전에 지금 자리의 값을 다시 읽어요
 * (원본 smart_light_measure.ino). 빨간불은 꺼 둔 채예요.
 */
export const smartLightMeasure = circuitLesson({
  id: 'smart-light-measure',
  title: '측정값과 배선 다시 확인하기',
  tag: '준비하기',
  summary:
    '조건을 만들기 전에 지금 자리에서 센서값을 다시 측정해요. 조도센서와 신호등의 빨간불을 한 보드에 함께 잇고, 빨간불은 꺼 둔 채로 값만 읽어요. 자리나 조명이 바뀌면 값도 달라져서, 4일차에 정한 기준값을 그대로 쓰기 전에 확인이 필요해요.',
  tips: [
    '조도센서는 4일차처럼 5V, GND, A0에 잇고, 신호등의 R은 11번 핀에, GND는 GND에 이어요. 보드에는 GND 핀이 여러 개라서 두 GND 선을 서로 다른 GND 핀에 꽂아요.',
    '`setup()`의 `digitalWrite(redPin, LOW)`가 빨간불을 꺼 둬요. 이 스케치에는 불을 켜는 줄이 없어서, 센서를 가려도 불은 켜지지 않아요.',
    '`loop()` 가운데의 주석 자리에 다음 수업에서 조건문을 넣어요. 지금은 측정만 해요.',
    '주변 밝기와 가림판을 바꾸며 값을 다시 읽어 보세요. "측정 기록" 표에 상황마다 읽은 횟수와 범위가 모여요.',
    '어두울 때 값이 작아지는지 커지는지 다시 확인해요. 다음 수업에서 부등호의 방향을 정하는 근거가 돼요.',
    '0.1초마다 읽어서 값이 빠르게 올라와요. 실행 줄을 눈으로 따라가고 싶으면 "읽는 간격"을 늘려 보세요.',
    '브레드보드 보기에서는 빨간 LED와 220Ω 저항을 위쪽 절반에, CdS 광센서와 10kΩ 저항을 아래쪽 절반에 꽂아요.',
  ],
  checks: [
    { id: 'prepare-1', label: '조도센서 A0와 빨간불 D11을 함께 연결했어요.' },
    { id: 'prepare-2', label: '현재 자리에서 밝을 때·어두울 때 값을 다시 기록했어요.' },
  ],
  source: { day: 5, step: 'prepare', file: 'smart_light_measure.ino' },
  params: [AMBIENT, COVER, INTERVAL],
  code: `// 5일차: 자동화 전에 센서값부터 확인하기
const int lightSensorPin = A0;
const int redPin = 11;

void setup() {
  Serial.begin(115200);
  pinMode(redPin, OUTPUT);
  digitalWrite(redPin, LOW);
}

void loop() {
  int lightValue = analogRead(lightSensorPin);

  // 측정한 값으로 정한 조건문을 이 위치에 추가해 보세요.

  Serial.print("light:");
  Serial.println(lightValue);
  delay({{intervalMs}});
}`,
  measure: { rows: SITUATIONS, row: situationOf, read: readLight, hint: MEASURE_HINT },

  circuit: streetlightCircuit(),

  program(ctx) {
    const { sensor, lamp } = ctx.devices;
    return createProgram(ctx, {
      setup(a) {
        a.line('Serial.begin(115200)');
        a.serial.begin(115200);
        a.line('pinMode(redPin, OUTPUT)');
        a.line('digitalWrite(redPin, LOW)');
        lamp.r.set(false);
      },
      *loop(a) {
        a.line('analogRead(lightSensorPin)');
        const lightValue = sensor.read();

        a.line('Serial.print("light:")');
        a.serial.print('light:');
        a.line('Serial.println(lightValue)');
        a.serial.println(lightValue);
        yield* a.delay(Number(a.values.intervalMs), 'delay(', 0);
      },
    });
  },
});
