import { createProgram } from '../../sim/program';
import { AMBIENT, COVER, MEASURE_HINT, readLight, SITUATIONS, situationOf } from '../day4/sketch';
import { circuitLesson } from '../types';
import { COMPARE, INTERVAL, streetlightCircuit, switchLamp, THRESHOLD } from './circuit';

/**
 * 5일차 둘째 단계: 측정값을 근거로 기준값과 부등호를 정해 조건문을 만들어요.
 * 원본 단계에 스케치는 없고, 글의 순서대로(기준값을 setup() 위에 저장 → 비교식 → if/else)
 * 앞 수업의 측정 스케치에 조건문을 더한 스케치를 실험 값에서 만들어요.
 */
export const smartLightCondition = circuitLesson({
  id: 'smart-light-condition',
  title: '내가 쓸 조건 정하기',
  tag: '조건문',
  summary:
    '"만약 어둡다면 켠다. 아니라면 끈다."를 내 센서에 맞는 코드로 바꿔요. if는 조건이 참일 때 실행할 명령을, else는 그렇지 않을 때 실행할 명령을 담아요. 밝을 때와 어두울 때의 측정값 사이에서 기준값을 정하고, 어두울 때 값이 변하는 방향에 맞춰 부등호를 골라요.',
  tips: [
    '기준값과 부등호를 고르면 스케치의 `threshold`와 `if`의 조건식이 따라 바뀌어요. 실제 스케치에서는 이 두 곳을 직접 써요.',
    '먼저 실행해서 평소 밝기와 가렸을 때의 값을 세 번 이상씩 읽어요. "측정 기록"이 기준값이 두 범위 사이에 있는지 알려 줘요.',
    '기준값은 `setup()` 위에 `const int threshold = 500;`처럼 이름을 붙여 저장해요. 설명 글이 아니라 실제 숫자를 적어요.',
    '어두울 때 값이 작아지면 `<`, 커지면 `>`가 필요해요. 이 화면의 센서는 어두울 때 값이 작아져요.',
    '조건이 참이면 `digitalWrite(redPin, HIGH)`가, 아니면 `else`의 `digitalWrite(redPin, LOW)`가 실행돼요. "읽는 간격"을 늘리고 가림판을 움직이며 실행 줄이 어느 쪽을 지나는지 보세요.',
    '센서값이 기준값과 정확히 같으면 어느 쪽이 실행될까요? `<`도 `>`도 "같다"일 때는 참이 아니라서 `else` 쪽이 실행돼요.',
    '부등호를 반대로 바꿔 보세요. 밝을 때 켜지고 가리면 꺼지는, 거꾸로 도는 가로등이 돼요.',
    '모두에게 같은 정답 숫자는 없어요. 친구의 코드를 그대로 쓰기 전에, 두 센서가 밝기에 따라 같은 방향으로 변하는지 먼저 확인해요.',
  ],
  checks: [
    { id: 'condition-1', label: '내가 정한 기준값과 그 이유를 적었어요.' },
    { id: 'condition-2', label: '어두울 때 값이 변하는 방향에 맞춰 조건을 작성했어요.' },
  ],
  source: { day: 5, step: 'condition' },
  params: [THRESHOLD, COMPARE, AMBIENT, COVER, INTERVAL],
  // 조건문 위의 주석은 고른 부등호를 말로 풀어 줘요.
  derive: (v) => ({ rule: v.compare === 'gt' ? '크면' : '작으면' }),
  code: `// 5일차: 내가 정한 조건으로 빨간불 켜고 끄기
const int lightSensorPin = A0;
const int redPin = 11;

// 밝을 때와 어두울 때의 측정값 사이에서 정한 기준값
const int threshold = {{threshold}};

void setup() {
  Serial.begin(115200);
  pinMode(redPin, OUTPUT);
  digitalWrite(redPin, LOW);
}

void loop() {
  int lightValue = analogRead(lightSensorPin);

  // 센서값이 기준값보다 {{rule}} 켜고, 아니면 꺼요.
  if (lightValue {{compare}} threshold) {
    digitalWrite(redPin, HIGH);
  } else {
    digitalWrite(redPin, LOW);
  }

  Serial.print("light:");
  Serial.println(lightValue);
  delay({{intervalMs}});
}`,
  measure: {
    rows: SITUATIONS,
    row: situationOf,
    read: readLight,
    hint: MEASURE_HINT,
    threshold: { key: 'threshold', between: ['covered', 'room'] },
  },

  circuit: streetlightCircuit(),

  program(ctx) {
    const { sensor, lamp } = ctx.devices;
    return createProgram(ctx, {
      setup(a) {
        a.line('Serial.begin(115200)');
        a.serial.begin(115200);
        a.line('pinMode(redPin, OUTPUT)');
        a.line('digitalWrite(redPin, LOW)', 0);
        lamp.r.set(false);
      },
      *loop(a) {
        a.line('analogRead(lightSensorPin)');
        const lightValue = sensor.read();

        // setup()에도 LOW로 쓰는 줄이 있어서, else 쪽은 둘째 줄이에요.
        switchLamp(a, lamp, lightValue, 1);

        a.line('Serial.print("light:")');
        a.serial.print('light:');
        a.line('Serial.println(lightValue)');
        a.serial.println(lightValue);
        yield* a.delay(Number(a.values.intervalMs), 'delay(', 0);
      },
    });
  },
});
