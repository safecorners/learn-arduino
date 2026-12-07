import type { LightSensor } from '../../circuit/devices/light-sensor';
import type { Behaviour, CircuitContext, DeviceSpec } from '../../circuit/types';
import { createProgram } from '../../sim/program';
import type { Param } from '../types';

/** 4일차의 두 수업이 함께 쓰는 회로의 모양: 조도센서 하나 */
type SensorCircuit = { sensor: DeviceSpec<LightSensor> };

/** 조도센서의 아날로그 출력을 잇는 핀 */
export const SENSOR_PIN = 'A0';

/**
 * 4일차의 스케치 (원본 light_sensor_read.ino). 둘째 수업은 원본대로 첫 수업의 코드를 그대로 써요.
 * 읽는 간격만 실험 값으로 바꿀 수 있어요.
 */
export const LIGHT_READ_SKETCH = `// 4일차: 조도센서의 아날로그 값을 읽기
// 모듈 VCC-5V, GND-GND, S 또는 AO-A0
const int lightSensorPin = A0;

void setup() {
  Serial.begin(115200);
}

void loop() {
  int lightValue = analogRead(lightSensorPin);

  Serial.print("light:");
  Serial.println(lightValue);
  delay({{intervalMs}});
}`;

/** 가림판으로 센서를 가린 정도. 3D 화면의 가림판을 끌어도 이 값이 바뀌어요. */
export const COVER: Param = {
  key: 'cover',
  label: '가림판으로 가린 정도',
  type: 'range',
  min: 0,
  max: 100,
  step: 5,
  value: 0,
  unit: '%',
};

export const INTERVAL: Param = {
  key: 'intervalMs',
  label: '읽는 간격',
  type: 'range',
  min: 100,
  max: 2000,
  step: 100,
  value: 500,
  unit: 'ms',
};

/** 시리얼 모니터의 한 줄에서 센서값을 꺼내요: "light:690" → 690 */
export function readLight(line: string): number | null {
  const found = /^light:(\d+)$/.exec(line);
  return found ? Number(found[1]) : null;
}

/** 스케치를 옮겨 쓴 동작: 센서를 읽고, 이름과 값을 한 줄로 보내고, 기다려요. */
export function lightReadProgram(ctx: CircuitContext<SensorCircuit>): Behaviour {
  const { sensor } = ctx.devices;
  return createProgram(ctx, {
    setup(a) {
      a.line('Serial.begin(115200)');
      a.serial.begin(115200);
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
}
