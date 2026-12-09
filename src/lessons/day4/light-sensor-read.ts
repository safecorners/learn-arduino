import { lightSensor } from '../../circuit/devices/light-sensor';
import { circuitLesson } from '../types';
import { COVER, INTERVAL, LIGHT_READ_SKETCH, lightReadProgram, SENSOR_PIN } from './sketch';

/**
 * 4일차 첫 단계: 조도센서의 값을 analogRead()로 읽어 시리얼 모니터로 봐요 (원본 light_sensor_read.ino).
 * 원본의 "센서를 손으로 가렸다가 열어보세요"는 3D 화면의 가림판을 끌어서 해 봐요.
 */
export const lightSensorRead = circuitLesson({
  id: 'light-sensor-read',
  title: '조도센서의 값 읽기',
  tag: '아날로그 입력',
  summary:
    '조도센서는 빛의 변화를 전기 신호로 바꿔요. 빛이 바뀌면 센서의 저항이 바뀌고, 저항이 바뀌면 전압이 바뀌고, 아두이노는 그 전압을 0부터 1023까지의 숫자로 읽어요. 가림판으로 센서를 가렸다 열면서 숫자가 어떻게 바뀌는지 보세요.',
  tips: [
    '3D 화면의 가림판(주황 손잡이)을 끌어 센서를 가려 보세요. 센서를 누르면 뜨는 조작 카드의 "가림판으로 가린 정도"로도 똑같이 움직일 수 있어요.',
    '`analogRead(lightSensorPin)`은 A0에 들어온 전압(0~5V)을 0~1023의 숫자로 바꿔요. 핀 표시의 전압과 시리얼 모니터의 숫자를 함께 보세요.',
    '`Serial.print()`는 이어서 출력하고, `Serial.println()`은 출력한 뒤 줄을 바꿔요. 그래서 `light:690`처럼 이름과 값이 한 줄에 나와요.',
    '`Serial.begin(115200)`은 통신 속도예요. 실제 Arduino IDE의 시리얼 모니터도 115200 baud로 맞춰야 글자가 깨지지 않아요.',
    '이 숫자가 곧 lux는 아니에요. 센서의 출력 전압을 숫자로 바꾼 값이라, 따로 보정하지 않으면 조도 단위로 읽지 않아요.',
    '여기서는 밝을수록 숫자가 커져요. 실제 모듈 가운데는 반대로 움직이는 것도 있어서, 밝을 때 커지는지 작아지는지는 내 모듈로 직접 확인해야 해요.',
    '같은 밝기에서도 숫자가 조금씩 흔들려요. 실제 센서도 그래요.',
    '모듈에 AO와 DO가 함께 있으면 AO를 써요. DO는 밝기 전체가 아니라, 모듈의 기준에 따른 켜짐·꺼짐 신호만 내보내요.',
    '브레드보드 보기에서는 같은 회로를 CdS 광센서와 10kΩ 저항으로 꾸며요. 두 부품이 5V를 나눠 갖고, 밝아지면 A0의 전압이 올라가요.',
  ],
  checks: [
    { id: 'light-1', label: '센서의 아날로그 신호를 A0에 연결했어요.' },
    { id: 'light-2', label: '시리얼 모니터를 115200으로 맞추고 값의 변화를 확인했어요.' },
  ],
  source: { day: 4, step: 'light', file: 'light_sensor_read.ino' },
  params: [COVER, INTERVAL],
  code: LIGHT_READ_SKETCH,

  circuit: { sensor: lightSensor({ ao: SENSOR_PIN }) },
  program: lightReadProgram,
});
