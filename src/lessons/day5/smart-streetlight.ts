import { createProgram } from '../../sim/program';
import { AMBIENT, COVER } from '../day4/sketch';
import { circuitLesson } from '../types';
import { COMPARE, INTERVAL, streetlightCircuit, switchLamp, THRESHOLD } from './circuit';

/**
 * 5일차 셋째 단계: 측정 → 판단 → 동작이 이어진 가로등을 완성하고 검증해요 (원본 smart_streetlight.ino, 참고 예제).
 * 기준값과 부등호를 바꿔 원본 표의 문제 상황(반대로 동작, 계속 켜짐, 기준 근처에서 흔들림)을 만들어 볼 수 있어요.
 */
export const smartStreetlight = circuitLesson({
  id: 'smart-streetlight',
  title: '스스로 켜지는 가로등 만들기',
  tag: '자동화',
  summary:
    '측정 코드에 조건문을 넣어 스스로 켜지는 가로등을 완성해요. 가리면 켜지고, 가림판을 치우면 꺼지고, 빛을 비춰도 꺼진 채인지 차례로 확인해요. 코드에서 측정, 판단, 출력이 각각 어디인지도 찾아봐요.',
  tips: [
    '가림판으로 센서를 다 가리면 빨간불이 켜지고, 치우면 꺼져요. 주변 밝기를 "손전등"으로 바꿔도 꺼진 채인지 확인해요.',
    '이 스케치는 어두울 때 200, 밝을 때 800을 측정했다고 가정한 예시라서 기준값 500과 `<`를 써요. 내 측정값에 맞게 기준값과 부등호를 모두 검토해요.',
    '측정은 `analogRead()`, 판단은 `if`의 조건식, 출력은 `digitalWrite()`예요. "읽는 간격"을 늘려서 실행 줄이 이 순서로 지나가는지 보세요.',
    '시리얼 모니터에는 센서값과 기준값이 한 줄에 나와요. `"\\tthreshold:"`의 `\\t`는 탭 문자라서 두 값 사이가 벌어져요.',
    '밝을 때 켜지고 어두울 때 꺼진다면, 값이 변하는 방향과 부등호의 방향을 확인해요. 부등호를 `>`로 바꾸면 이 문제를 직접 만들어 볼 수 있어요.',
    '계속 켜져 있거나 꺼져 있다면, 센서값이 변하는지, 기준값이 두 값 사이에 있는지, LED 배선이 맞는지 차례로 확인해요. 기준값을 100이나 900으로 바꿔 보세요.',
    '가림판을 반쯤(50%) 덮으면 센서값이 기준값 500을 오가서 불빛이 흔들려요. 시리얼 모니터에서 값이 기준을 오가는지 확인해요.',
    '실제 조도센서 가운데는 어두울 때 값이 커지는 모듈도 있어요. 그때는 스케치의 주석대로 `>`로 바꿔요.',
  ],
  checks: [
    { id: 'streetlight-1', label: '내 조건문으로 가리면 켜지고 손을 떼면 꺼지는지 확인했어요.' },
    { id: 'streetlight-2', label: '반대로 동작할 때 센서값·기준값·부등호를 확인했어요.' },
    { id: 'streetlight-3', label: '측정 → 판단 → 동작에 해당하는 코드를 설명했어요.' },
  ],
  source: { day: 5, step: 'streetlight', file: 'smart_streetlight.ino' },
  params: [THRESHOLD, COMPARE, AMBIENT, COVER, INTERVAL],
  code: `// 5일차: 측정 → 조건 판단 → LED 동작
// 조도센서 S 또는 AO-A0, VCC-5V, GND-GND
// 신호등 모듈 R-D11, GND-GND
const int lightSensorPin = A0;
const int redPin = 11;

// 예시: 어두울 때 200, 밝을 때 800인 경우입니다.
// 반드시 내가 측정한 값 사이의 기준값으로 바꿔보세요.
const int threshold = {{threshold}};

void setup() {
  Serial.begin(115200);
  pinMode(redPin, OUTPUT);
}

void loop() {
  int lightValue = analogRead(lightSensorPin);

  // 어두울 때 값이 커지는 모듈이라면 > 로 바꿉니다.
  if (lightValue {{compare}} threshold) {
    digitalWrite(redPin, HIGH);
  } else {
    digitalWrite(redPin, LOW);
  }

  Serial.print("light:");
  Serial.print(lightValue);
  Serial.print("\\tthreshold:");
  Serial.println(threshold);
  delay({{intervalMs}});
}`,

  circuit: streetlightCircuit(),

  program(ctx) {
    const { sensor, lamp } = ctx.devices;
    return createProgram(ctx, {
      setup(a) {
        a.line('Serial.begin(115200)');
        a.serial.begin(115200);
        a.line('pinMode(redPin, OUTPUT)');
      },
      *loop(a) {
        a.line('analogRead(lightSensorPin)');
        const lightValue = sensor.read();

        switchLamp(a, lamp, lightValue);

        a.line('Serial.print("light:")');
        a.serial.print('light:');
        a.line('Serial.print(lightValue)');
        a.serial.print(lightValue);
        a.line('Serial.print("\\tthreshold:")');
        a.serial.print('\tthreshold:');
        a.line('Serial.println(threshold)');
        a.serial.println(Number(a.values.threshold));
        yield* a.delay(Number(a.values.intervalMs), 'delay(', 0);
      },
    });
  },
});
