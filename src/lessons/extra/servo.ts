import * as THREE from 'three';
import { wirePlug, wireTube } from '../../scene/parts';
import { createServo, createServoDial, SERVO_WIRES, type ServoWire } from '../../scene/servo';
import { finish } from '../../scene/util';
import { BOARD } from '../board-parts';
import type { SceneLesson, SimIO, Values } from '../types';

/** 서보 전선이 꽂히는 보드 핀 */
const PIN: Record<ServoWire, string> = { gnd: 'GND.2', vcc: '5V', sig: 'D9' };
/** 점퍼선이 떠오르는 높이(mm): 서로 겹치지 않게 조금씩 달라요. */
const LIFT: Record<ServoWire, number> = { gnd: 6, vcc: 10, sig: 9 };

const MIN_GAP = 10; // 시작과 끝 각도 사이의 최소 간격(°)
const MAX_SPEED = 0.6; // 서보가 낼 수 있는 가장 빠른 속도(°/ms): 0.1초에 60°
const SETUP_MS = 450; // setup() 줄을 보여 주는 시간
const LINE_MS = 240; // 실행 줄 강조가 바뀌는 간격
const LOG_MS = 450; // 로그를 남기는 최소 간격
const BEAD_GAP = 18; // 신호 구슬 사이 거리(mm)
const BEAD_SPEED = 0.075; // 구슬 속도(mm/ms)

/** Servo 라이브러리가 각도마다 보내는 펄스 길이(ms): 0° = 0.544, 180° = 2.4 */
const pulseMs = (deg: number) => 0.544 + (deg / 180) * 1.856;

export const servo: SceneLesson = {
  id: 'servo',
  title: '서보모터 움직이기',
  // "더 해 보기"의 수업은 진도에 넣지 않아요.
  optional: true,
  view: 'direct',
  summary:
    '서보모터는 각도를 알려 주면 그 자리로 돌아가서 버티는 모터예요. 0°에서 180° 사이를 왔다 갔다 하는 Sweep 예제로 팔(혼)을 움직여 봐요.',
  tips: [
    '`#include <Servo.h>`로 서보 라이브러리를 불러와요.',
    '`servo.attach(9)`는 9번 핀으로 신호(펄스)를 보내기 시작해요.',
    '`servo.write(각도)`로 팔의 위치를 정해요. 신호선 위를 지나는 구슬이 펄스예요. 각도가 클수록 펄스가 길어져요.',
    '`WAIT_MS`가 작을수록 빨리 움직여요.',
  ],
  params: [
    { key: 'from', label: '시작 각도', type: 'range', min: 0, max: 180 - MIN_GAP, step: 5, value: 0, unit: '°' },
    { key: 'to', label: '끝 각도', type: 'range', min: MIN_GAP, max: 180, step: 5, value: 180, unit: '°' },
    { key: 'wait', label: '1°마다 쉬는 시간', type: 'range', min: 2, max: 40, step: 1, value: 15, unit: 'ms' },
  ],
  /** for 문이 돌 수 있게 시작 각도가 끝 각도보다 항상 작아야 해요. */
  constrain(v, changed) {
    const from = Number(v.from);
    const to = Number(v.to);
    if (to - from >= MIN_GAP) return;
    if (changed === 'to') v.from = Math.max(0, to - MIN_GAP);
    else v.to = Math.min(180, from + MIN_GAP);
  },
  code: `#include <Servo.h>

// 범위(도)와 1°마다 쉬는 시간(ms)
const int FROM = {{from}};
const int TO = {{to}};
const int WAIT_MS = {{wait}};

Servo servo;

void setup() {
  servo.attach(9);  // 신호선: 9번 핀
}

void loop() {
  for (int a = FROM; a <= TO; a++) {
    servo.write(a);
    delay(WAIT_MS);
  }
  for (int a = TO; a >= FROM; a--) {
    servo.write(a);
    delay(WAIT_MS);
  }
}`,
  wiring: {
    intro: '서보에서 나온 선 세 가닥을 점퍼선(수-수) 3개로 보드에 바로 꽂아요. 브레드보드는 필요 없어요.',
    wires: [
      {
        pin: PIN.gnd,
        to: '서보 GND (−)',
        color: SERVO_WIRES.gnd.color,
        colorName: SERVO_WIRES.gnd.name,
        note: '0V 기준선이에요. 보드와 서보의 GND가 이어져야 서보가 신호를 알아들어요.',
        part: 'servo',
      },
      {
        pin: PIN.vcc,
        to: '서보 전원 (+)',
        color: SERVO_WIRES.vcc.color,
        colorName: SERVO_WIRES.vcc.name,
        note: '모터를 돌리는 전원이에요. 작은 서보 하나는 보드의 5V로 충분하지만, 여러 개를 쓸 때는 따로 전원을 연결해요.',
        part: 'servo',
      },
      {
        pin: PIN.sig,
        to: '서보 신호',
        color: SERVO_WIRES.sig.color,
        colorName: SERVO_WIRES.sig.name,
        note: '각도를 알려 주는 선이에요. 20ms마다 0.5~2.4ms 길이의 펄스를 보내고, 펄스가 길수록 각도가 커져요.',
        part: 'servo',
      },
    ],
  },
  parts: [
    BOARD,
    {
      id: 'servo',
      name: '서보모터',
      icon: 'servo',
      about: '신호선으로 각도를 알려 주면 팔을 그 자리까지 돌리고 버텨요.',
      detail: '선 세 가닥 가운데 빨간 선이 전원, 갈색 선이 GND, 주황 선이 신호예요.',
      connector: {
        title: '서보 커넥터의 핀 순서',
        caption: '가운데 빨간 선이 항상 5V예요. 갈색(또는 검정) 선이 GND, 주황(또는 노랑, 흰색) 선이 신호예요.',
        pins: [
          { label: 'GND', color: SERVO_WIRES.gnd.color },
          { label: '5V', color: SERVO_WIRES.vcc.color },
          { label: '신호', color: SERVO_WIRES.sig.color },
        ],
      },
    },
  ],

  mount({ stage, values: initial }) {
    const g = new THREE.Group();
    stage.lessonGroup.add(g);

    const motor = createServo();
    motor.group.position.set(64, 0, 0);
    g.add(motor.group);

    // 점퍼선 3개: 보드 핀에 세워 꽂고, 커넥터에 눕혀 꽂은 끝까지 이어요.
    let signalWire!: THREE.Curve<THREE.Vector3>;
    const apex = {} as Record<ServoWire, THREE.Vector3>;
    for (const key of Object.keys(PIN) as ServoWire[]) {
      const color = SERVO_WIRES[key].color;
      const tail = motor.tail(key);
      const top = wirePlug(g, stage.board.pin(PIN[key]), color);
      const mid = top.clone().lerp(tail, 0.5).setY(top.y + LIFT[key]);
      apex[key] = mid;
      const { mesh, curve } = wireTube(
        [top, top.clone().add(new THREE.Vector3(0, 5, 0)), mid, tail.clone().add(new THREE.Vector3(-5, 0.5, 0)), tail],
        color,
      );
      g.add(mesh);
      if (key === 'sig') signalWire = curve;
    }
    finish(g);

    // 신호가 지나는 길: 9번 핀 → 점퍼선 → 커넥터 → 리본선 → 서보
    const route = motor.signalRoute();
    const signal = new THREE.CurvePath<THREE.Vector3>();
    signal.add(signalWire);
    signal.add(new THREE.LineCurve3(route[0], route[1]));
    signal.add(new THREE.CatmullRomCurve3(route.slice(1), false, 'centripetal'));
    const signalLength = signal.getLength();
    const beadGeometry = new THREE.SphereGeometry(1.15, 16, 12);
    const beadMaterial = new THREE.MeshBasicMaterial({ color: '#ffe7a3' });
    const beads = Array.from({ length: Math.ceil(signalLength / BEAD_GAP) }, () => {
      const bead = new THREE.Mesh(beadGeometry, beadMaterial);
      bead.visible = false;
      g.add(bead);
      return bead;
    });
    const X = new THREE.Vector3(1, 0, 0);
    const point = new THREE.Vector3();
    const tangent = new THREE.Vector3();

    // 각도판은 안내 표시라서 맨 위에 덮어 그려요.
    const dial = createServoDial();
    dial.group.position.copy(motor.hubTop()).y += 0.25;
    stage.overlay.add(dial.group);

    let values: Values = initial;
    let io: SimIO | null = null;
    let actual = Number(values.from); // 팔의 실제 각도
    let target = actual; // 스케치가 servo.write()로 정한 각도
    let dir = 1;
    let stepTime = 0; // 다음 1° 걸음까지 모은 시간
    let flow = 0; // 구슬이 흘러간 거리
    let startAt = -1;
    let turnAt = -Infinity;
    let logAt = -Infinity;
    let shownAngle = -1;
    let shownLine = '';

    const pose = (deg: number) => {
      motor.setAngle(deg);
      dial.setAngle(deg);
    };
    const hideBeads = () => beads.forEach((b) => (b.visible = false));
    pose(actual);
    dial.setRange(Number(values.from), Number(values.to));

    return {
      parts: { servo: motor.group },
      // 배선(wiring)에 적은 순서대로: GND, 전원, 신호
      wireAnchors: [apex.gnd, apex.vcc, apex.sig],
      setValues(v, changed) {
        values = v;
        dial.setRange(Number(v.from), Number(v.to));
        // 멈춰 있을 때는 방금 바꾼 각도로 팔을 옮겨 미리 보여 줘요.
        if (!io && changed !== 'wait') {
          actual = target = Number(changed === 'to' ? v.to : v.from);
          pose(actual);
        }
      },
      start(simIO) {
        io = simIO;
        target = Number(values.from);
        dir = 1;
        stepTime = 0;
        flow = 0;
        startAt = -1;
        turnAt = logAt = -Infinity;
        shownAngle = -1;
        shownLine = '';
      },
      update(now, dt) {
        if (!io) return;
        const sim = io;
        const line = (snippet: string, nth = 0) => {
          const key = `${snippet}#${nth}`;
          if (key === shownLine) return;
          shownLine = key;
          sim.highlight(snippet, nth);
        };
        const lo = Number(values.from);
        const hi = Number(values.to);

        if (startAt < 0) {
          startAt = now;
          sim.log('servo.attach(9) · 9번 핀으로 신호를 보내요');
        }
        const running = now - startAt >= SETUP_MS;
        if (!running) {
          // setup(): 신호가 시작되면 서보가 시작 각도로 가요.
          line('servo.attach(9)');
          target = lo;
        } else {
          // loop(): WAIT_MS마다 1°씩 걸어가고, 끝에 닿으면 방향을 바꿔요.
          stepTime += dt;
          const wait = Math.max(1, Number(values.wait));
          let arrived: number | null = null; // 이번 프레임에 닿은 끝 각도
          while (stepTime >= wait) {
            stepTime -= wait;
            target += dir;
            if (target >= hi) {
              target = hi;
              if (dir > 0) arrived = hi;
              dir = -1;
            } else if (target <= lo) {
              target = lo;
              if (dir < 0) arrived = lo;
              dir = 1;
            }
          }
          const loop = dir > 0 ? 0 : 1; // 첫 번째 for = 올라가기, 두 번째 = 내려가기
          if (arrived !== null) {
            turnAt = logAt = now;
            sim.log(`${arrived}°에 도착 · 이제 ${dir > 0 ? '올라가요' : '내려가요'}`);
          } else if (now - logAt >= LOG_MS) {
            logAt = now;
            sim.log(`servo.write(${target}) · 펄스 ${pulseMs(target).toFixed(2)} ms`);
          }
          if (now - turnAt < LINE_MS) line(dir > 0 ? 'for (int a = FROM' : 'for (int a = TO');
          else if (Math.floor((now - startAt) / LINE_MS) % 2) line('delay(WAIT_MS)', loop);
          else line('servo.write(a)', loop);
        }

        if (target !== shownAngle) {
          shownAngle = target;
          sim.pin(PIN.sig, target / 180, 'servo');
        }

        // 팔은 낼 수 있는 속도 안에서 명령한 각도를 따라가요.
        const reach = MAX_SPEED * dt;
        actual += THREE.MathUtils.clamp(target - actual, -reach, reach);
        pose(actual);

        // 신호 구슬: 펄스가 길수록(각도가 클수록) 구슬도 길어져요.
        if (!running) return;
        flow = (flow + BEAD_SPEED * dt) % BEAD_GAP;
        const stretch = 1 + 1.6 * (target / 180);
        beads.forEach((bead, i) => {
          const at = flow + i * BEAD_GAP;
          bead.visible = at < signalLength;
          if (!bead.visible) return;
          const u = at / signalLength;
          signal.getPoint(u, point);
          signal.getTangent(u, tangent);
          bead.position.copy(point);
          bead.quaternion.setFromUnitVectors(X, tangent);
          const edge = Math.min(1, at / 4, (signalLength - at) / 4); // 양 끝에서 작아져요.
          bead.scale.set(stretch * edge, edge, edge);
        });
      },
      stop() {
        io = null;
        hideBeads();
      },
      dispose() {
        hideBeads();
      },
    };
  },
};
