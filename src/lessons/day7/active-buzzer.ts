import { buzzer } from '../../circuit/devices/buzzer';
import { createProgram } from '../../sim/program';
import { circuitLesson } from '../types';
import { BUZZER_ACTIVE, BUZZER_ON, BUZZER_PIN, buzzerOff, writeBuzzer } from './circuit';

/**
 * 7일차 둘째 단계: 능동부저를 켜고 끄며 울리는 시간과 쉬는 시간을 바꿔요 (원본 active_buzzer.ino).
 * 스케치에 Serial이 없어서, 핀이 바뀐 것을 실행 기록에 남겨요.
 */
export const activeBuzzer = circuitLesson({
  id: 'active-buzzer',
  title: '능동부저로 신호 보내기',
  tag: '소리 출력',
  summary:
    '능동부저에는 소리를 만드는 회로가 들어 있어서, 켜짐 신호를 주면 소리가 나요. digitalWrite()로 켜고 끄며, 이번 예제는 0.3초 울리고 0.7초 쉬어요. 울리는 시간과 쉬는 시간을 바꿔 반복되는 소리를 비교해요.',
  tips: [
    '능동부저 모듈의 S는 6번 핀, VCC는 5V, GND는 GND에 이어요. 핀의 순서가 아니라 모듈에 적힌 S·VCC·GND 표시를 보고 연결해요. 이 모듈은 GND, VCC, S 순서예요.',
    '`soundTime`은 소리가 나는 시간, `pauseTime`은 쉬는 시간이에요. 단위는 ms예요. 한 번에 하나씩 바꿔 보세요: 300과 700(기본), 100과 700(소리의 길이), 300과 200(쉬는 간격).',
    '여기서는 소리의 길이와 반복 간격을 조절해요. 능동부저의 음높이는 바뀌지 않아요.',
    '예제는 HIGH일 때 켜지는 모듈 기준이에요. 부저의 조작 카드에서 "LOW일 때 울림"으로 바꾸면 쉬는 시간에 울려요. 그때는 스케치의 `BUZZER_ON`을 LOW로 바꿔요. `BUZZER_OFF`도 함께 HIGH로 바뀌어요.',
    '`setup()`에서 `pinMode()`보다 먼저 `BUZZER_OFF`를 써 두는 것은, 출력으로 바뀌는 순간 부저가 잠깐 울리지 않게 하려는 거예요.',
    '소리가 시끄러우면 3D 화면 아래 도구 막대의 "소리" 단추로 끌 수 있어요. 꺼도 부저 위의 물결과 6번 핀 표시로 울리는 때를 볼 수 있어요.',
  ],
  checks: [
    { id: 'sound-active-1', label: '능동부저 모듈의 S·VCC·GND 연결과 켜짐 신호를 확인했어요.' },
    { id: 'sound-active-2', label: '울리는 시간과 쉬는 시간을 바꿔 소리의 반복을 비교했어요.' },
  ],
  source: { day: 7, step: 'sound', file: 'active_buzzer.ino' },
  params: [
    BUZZER_ON,
    { key: 'soundTime', label: '울리는 시간 soundTime', pair: 'buzzer', type: 'range', min: 50, max: 1000, step: 50, value: 300, unit: 'ms' },
    { key: 'pauseTime', label: '쉬는 시간 pauseTime', pair: 'buzzer', type: 'range', min: 100, max: 2000, step: 100, value: 700, unit: 'ms' },
    BUZZER_ACTIVE,
  ],
  derive: (v) => ({ buzzerOff: buzzerOff(v) }),
  code: `// 7일차: 3핀 능동부저 모듈 켜고 끄기
// 능동부저: S-D6, VCC-5V, GND-GND
const int buzzerPin = 6;

// HIGH일 때 소리가 나는 모듈 기준입니다.
// LOW일 때 켜지는 모듈이면 아래 두 값을 서로 바꾸세요.
const int BUZZER_ON = {{buzzerOn}};
const int BUZZER_OFF = {{buzzerOff}};

const unsigned long soundTime = {{soundTime}};  // 소리가 나는 시간(ms)
const unsigned long pauseTime = {{pauseTime}};  // 쉬는 시간(ms)

void setup() {
  // 출력으로 바꾸기 전에 꺼짐 신호를 준비합니다.
  digitalWrite(buzzerPin, BUZZER_OFF);
  pinMode(buzzerPin, OUTPUT);
}

void loop() {
  digitalWrite(buzzerPin, BUZZER_ON);
  delay(soundTime);
  digitalWrite(buzzerPin, BUZZER_OFF);
  delay(pauseTime);
}`,

  circuit: { buzzer: buzzer({ s: BUZZER_PIN }) },

  program(ctx) {
    const { buzzer: part } = ctx.devices;
    return createProgram(ctx, {
      setup(a) {
        a.line('digitalWrite(buzzerPin, BUZZER_OFF)', 0);
        writeBuzzer(a, part, false);
        a.line('pinMode(buzzerPin, OUTPUT)');
        part.output();
      },
      *loop(a) {
        a.line('digitalWrite(buzzerPin, BUZZER_ON)');
        writeBuzzer(a, part, true, true);
        yield* a.delay(Number(a.values.soundTime), 'delay(soundTime)');
        a.line('digitalWrite(buzzerPin, BUZZER_OFF)', 1);
        writeBuzzer(a, part, false, true);
        yield* a.delay(Number(a.values.pauseTime), 'delay(pauseTime)');
      },
    });
  },
});
