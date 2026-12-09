import { sonar } from '../../circuit/devices/sonar';
import { createProgram } from '../../sim/program';
import { circuitLesson } from '../types';
import { DISTANCE, DISTANCE_LOG, distanceOf, ECHO_PIN, INTERVAL, pulse, sendDistance, TARGET, TEMPERATURE, TRIG_PIN } from './circuit';

/**
 * 7일차 첫 단계: 초음파가 갔다 돌아오는 시간으로 거리를 재요 (원본 sonar.ino).
 * 센서 앞의 책을 옮기며 10, 20, 30cm에서 측정값과 실제 거리를 비교해요.
 */
export const sonarLesson = circuitLesson({
  id: 'sonar',
  title: '초음파 센서로 거리 재기',
  tag: '거리 측정',
  summary:
    '초음파를 보내고, 물체에 부딪혀 돌아오는 데 걸린 시간을 재요. 소리의 속력이 약 0.034cm/μs이므로 거리(cm)는 시간(μs) × 0.034 ÷ 2로 계산해요. 센서 앞의 책을 옮겨 가며 자로 잰 거리와 센서가 잰 거리를 비교해요.',
  tips: [
    'HC-SR04의 VCC는 5V, Trig는 2번 핀, Echo는 3번 핀, GND는 GND에 이어요. 시리얼 모니터의 속도는 115200 baud예요.',
    'Trig에 10μs 동안 HIGH를 주면 센서가 초음파를 보내요. `pulseIn(echoPin, HIGH, 30000UL)`은 Echo가 HIGH인 시간(μs)을 재요. 초음파가 갔다 돌아온 시간이에요.',
    '왕복 시간이라서 2로 나눠요. 센서에서 책까지 갔다가 다시 센서로 돌아온 거리를 반으로 나눠야 책까지의 거리예요.',
    '책을 끌어 10, 20, 30cm에 두고 측정값과 실제 거리의 차이를 기록해요. 자는 실제 길이의 1/5로 줄여 그렸어요. "측정 기록" 표에 거리마다 읽은 값의 범위가 모여요.',
    '측정값이 실제 거리보다 조금 작게 나와요. 스케치의 0.034cm/μs는 약 15°C의 소리 속력이고, 20°C에서는 소리가 조금 더 빨라요. 센서의 "공기 온도"를 바꿔 보세요.',
    '책을 "비스듬히" 돌리거나 치우면 `NO_ECHO`가 나와요. 30ms 안에 응답이 돌아오지 않았다는 뜻이고, 0cm라는 뜻이 아니에요.',
    '응답이 없을 때 `pulseIn`은 30ms를 꽉 채워 기다려요. 반사면의 재질이나 온도에 따라서도 측정값이 달라질 수 있어요.',
  ],
  checks: [
    { id: 'distance-1', label: 'Trig·Echo 핀과 시리얼 속도 115200을 확인했어요.' },
    { id: 'distance-2', label: '10·20·30cm에서 실제 거리와 측정값을 비교했어요.' },
    { id: 'distance-3', label: '왕복 시간을 2로 나누는 이유를 설명할 수 있어요.' },
  ],
  source: { day: 7, step: 'distance', file: 'sonar.ino' },
  params: [DISTANCE, TARGET, TEMPERATURE, INTERVAL],
  code: `// 7일차: 초음파 센서로 거리 측정하기
// HC-SR04: VCC-5V, Trig-D2, Echo-D3, GND-GND
const int trigPin = 2;
const int echoPin = 3;

void setup() {
  Serial.begin(115200);
  pinMode(trigPin, OUTPUT);
  pinMode(echoPin, INPUT);
}

void loop() {
  digitalWrite(trigPin, LOW);
  delayMicroseconds(2);
  digitalWrite(trigPin, HIGH);
  delayMicroseconds(10);
  digitalWrite(trigPin, LOW);

  // 최대 30ms 동안 기다립니다. 응답이 없으면 0입니다.
  unsigned long duration = pulseIn(echoPin, HIGH, 30000UL);

  if (duration == 0) {
    Serial.println("NO_ECHO");
  } else {
    // 왕복 시간이므로 2로 나눕니다. 단위는 cm입니다.
    float distance = duration * 0.034 / 2.0;
    Serial.print("distance:");
    Serial.println(distance, 1);
  }

  delay({{intervalMs}});
}`,
  measure: DISTANCE_LOG,

  circuit: { sonar: sonar({ trig: TRIG_PIN, echo: ECHO_PIN }) },

  program(ctx) {
    const { sonar: sensor } = ctx.devices;
    return createProgram(ctx, {
      setup(a) {
        a.line('Serial.begin(115200)');
        a.serial.begin(115200);
        a.line('pinMode(trigPin, OUTPUT)');
        a.line('pinMode(echoPin, INPUT)');
      },
      *loop(a) {
        const duration = yield* pulse(a, sensor);
        a.line('if (duration == 0)');
        if (duration === 0) {
          a.line('Serial.println("NO_ECHO")');
          a.serial.println('NO_ECHO');
        } else {
          a.line('float distance');
          sendDistance(a, distanceOf(duration));
        }
        yield* a.delay(Number(a.values.intervalMs), 'delay(', 0);
      },
    });
  },
});
