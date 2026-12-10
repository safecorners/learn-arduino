import type { DoorStateName, Transition } from '../../circuit/devices/state-diagram';
import { createProgram } from '../../sim/program';
import type { Behaviour, CircuitContext } from '../../circuit/types';
import { type DoorCircuit, diagramFeed, FIRED_MS, liveDiagram, pressedLevel, writeDoor } from './circuit';

/**
 * 두 자동문 수업의 동작이에요 (원본 door_basic.ino, door_extend.ino).
 * extend: 시간 연장 규칙. 열린 동안의 새 눌림으로 openedAt을 갱신하고, 새 눌림이 시간 만료보다 먼저예요(else if).
 * 두 스케치는 버튼 처리의 모양이 달라서(함수 readButtonPressed() / loop() 안) 실행 줄의 이름이 달라요.
 */
export function doorProgram(ctx: CircuitContext<DoorCircuit>, extend: boolean): Behaviour {
  const { button, servo: motor, diagram } = ctx.devices;
  const feed = diagramFeed(diagram);
  const reading = extend ? 'currentReading' : 'reading';
  // 스케치의 전역 변수예요. 실행할 때마다 setup()에서 처음 값으로 돌려요.
  let doorState: DoorStateName = 'CLOSED';
  let openedAt = 0;
  let lastReading = false;
  let stableButtonState = false;
  let lastChangeTime = 0;
  // 전이도에 밝힐 화살표와 그 시각
  let fired: Transition | null = null;
  let firedAt = 0;
  let running = false;

  /** 실행하지 않는 동안의 전이도: 마지막 상태를 칠하고, 실행하면 CLOSED에서 시작한다고 적어요. */
  const idle = (duration: number) =>
    feed({
      ...liveDiagram(extend, doorState, null, 0, 0, duration),
      note: { text: '실행하면 doorState = CLOSED에서 시작해요', color: '#463d34' },
    });

  const behaviour = createProgram(ctx, {
    setup(a) {
      doorState = 'CLOSED';
      openedAt = 0;
      lastChangeTime = 0;
      fired = null;
      a.line('Serial.begin(115200)');
      a.serial.begin(115200);
      a.line('pinMode(buttonPin, INPUT)');
      a.line('lastReading = digitalRead(buttonPin)');
      lastReading = button.read();
      a.line('stableButtonState = lastReading');
      stableButtonState = lastReading;
      a.line(extend ? 'doorServo.attach(servoPin)' : 'doorServo.attach(9)');
      motor.attach();
      a.line('doorServo.write(closedAngle)', 0);
      writeDoor(a, motor, Number(a.values.closedAngle));
      if (extend) {
        a.line('Serial.println("STATE:CLOSED")');
        a.serial.println('STATE:CLOSED');
      }
      feed(liveDiagram(extend, doorState, null, 0, 0, Number(a.values.openDuration)));
    },
    loop(a) {
      const PRESSED = pressedLevel(a.values);
      const debounceTime = Number(a.values.debounceMs);
      const openDuration = Number(a.values.openDuration);

      a.line('unsigned long now = millis()');
      const now = a.millis();
      if (!extend) a.line('bool buttonPressed = readButtonPressed(now)');
      // 버튼 처리: 기본은 readButtonPressed(now) 안, 확장은 loop() 안이에요.
      a.line(`int ${reading} = digitalRead(buttonPin)`);
      const value = button.read();
      let buttonPressed = false;
      if (extend) a.line('bool buttonPressed = false');
      a.line(`if (${reading} != lastReading)`);
      if (value !== lastReading) {
        a.line('lastChangeTime = now');
        lastChangeTime = now;
      }
      a.line('if (now - lastChangeTime >= debounceTime');
      if (now - lastChangeTime >= debounceTime && value !== stableButtonState) {
        a.line(`stableButtonState = ${reading}`);
        stableButtonState = value;
        a.line(extend ? 'buttonPressed = (stableButtonState == PRESSED)' : 'pressed = (stableButtonState == PRESSED)');
        buttonPressed = stableButtonState === PRESSED;
      }
      a.line(`lastReading = ${reading}`);
      lastReading = value;

      a.line('switch (doorState)');
      if (doorState === 'CLOSED') {
        a.line('if (buttonPressed)', 0);
        if (buttonPressed) {
          a.line('doorServo.write(openAngle)');
          writeDoor(a, motor, Number(a.values.openAngle));
          a.line('openedAt = now', 0);
          openedAt = now;
          a.line('doorState = OPEN');
          doorState = 'OPEN';
          a.line('Serial.println("CLOSED -> OPEN")');
          a.serial.println('CLOSED -> OPEN');
          fired = 'open';
          firedAt = now;
        }
      } else if (extend && (a.line('if (buttonPressed)', 1), buttonPressed)) {
        a.line('openedAt = now', 1);
        openedAt = now;
        a.line('Serial.println("OPEN -> OPEN (timer reset)")');
        a.serial.println('OPEN -> OPEN (timer reset)');
        fired = 'extend';
        firedAt = now;
      } else {
        a.line(extend ? 'else if (now - openedAt >= openDuration)' : 'if (now - openedAt >= openDuration)');
        if (now - openedAt >= openDuration) {
          a.line('doorServo.write(closedAngle)', 1);
          writeDoor(a, motor, Number(a.values.closedAngle));
          // 전역 변수의 처음 값(DoorState doorState = CLOSED)이 첫째 줄이에요.
          a.line('doorState = CLOSED', 1);
          doorState = 'CLOSED';
          a.line('Serial.println("OPEN -> CLOSED")');
          a.serial.println('OPEN -> CLOSED');
          fired = 'close';
          firedAt = now;
        }
      }
      if (fired && now - firedAt >= FIRED_MS) fired = null;
      feed(liveDiagram(extend, doorState, fired, now, openedAt, openDuration));
    },
  });

  return {
    ...behaviour,
    setValues(values, changed) {
      behaviour.setValues?.(values, changed);
      if (!running) idle(Number(values.openDuration));
    },
    start(io) {
      running = true;
      behaviour.start?.(io);
    },
    stop() {
      running = false;
      behaviour.stop?.();
      idle(Number(ctx.values.openDuration));
    },
  };
}
