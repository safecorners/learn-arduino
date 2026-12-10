import * as THREE from 'three';
import { createServo, createServoDial, type ServoWire } from '../../scene/servo';
import type { Values } from '../../lessons/types';
import { pinLabel } from '../pins';
import type { DeviceSpec, Footprint, Net } from '../types';

/** 서보를 쓰는 조작: 스케치의 Servo 라이브러리 */
export interface ServoMotor {
  /** myServo.attach(pin): 신호(펄스)를 보내기 시작해요. 라이브러리의 기본 펄스(1.5ms)대로 90°로 가요. */
  attach(): void;
  /** myServo.write(각도): 0~180으로 자른 정수 각도로 가라고 알려요. attach() 전에는 신호가 없어요. */
  write(deg: number): void;
  /** 스케치가 마지막으로 보낸 각도. attach() 전이면 null이에요. */
  readonly angle: number | null;
}

/** attach() 직후의 각도: 기본 펄스 1.5ms */
export const ATTACH_ANGLE = 90;
/** 팔이 낼 수 있는 가장 빠른 속도(°/ms): 0.1초에 60° */
export const SERVO_SPEED = 0.6;

export interface ServoOptions {
  /** 서보의 전원 선과 GND 선을 꽂는 뒤쪽 레일의 칸 (기본 9) */
  railAt?: number;
  /** 서보를 놓는 자리 (축, 월드 좌표 x, z) */
  spot?: [number, number];
  /** 각도판에 칠할 범위를 담은 실험 값 두 개의 이름 (작은 쪽과 큰 쪽은 상관없어요) */
  range?: [string, string];
}

/**
 * 9g 마이크로 서보예요. 신호선(주황)은 보드의 디지털 핀에, 전원(빨강)과 GND(갈색)는
 * 건전지 팩이 꽂힌 브레드보드 뒤쪽 전원 레일에 이어요. 브레드보드에 꽂는 부품이 아니라서 두 보기에서 같아요.
 * 팔은 낼 수 있는 빠르기 안에서 명령한 각도를 따라가고, 둘레의 각도판에 쓸 범위와 지금 각도가 보여요.
 */
export function servo(pins: { sig: Net }, { railAt = 9, spot = [30, -70], range }: ServoOptions = {}): DeviceSpec<ServoMotor> {
  const footprint: Footprint = {
    leads: [
      {
        id: 'sig',
        net: pins.sig,
        color: 'orange',
        to: '서보 신호',
        note: `서보의 주황 선에 꽂아요. 각도를 알려 주는 선이에요. ${pinLabel(pins.sig)}이 20ms마다 0.5~2.4ms 길이의 펄스를 보내고, 펄스가 길수록 각도가 커져요.`,
      },
      {
        id: 'vcc',
        net: 'BAT',
        from: { col: railAt, row: 'top+' },
        to: '서보 전원',
        note: '서보의 빨간 선에 꽂아요. + 레일에서 건전지 팩의 6V를 받아요. 모터는 전류를 많이 써서 보드의 5V 대신 따로 전원을 줘요.',
      },
      {
        id: 'gnd',
        net: 'GND',
        // 전원선과 한 칸 떨어뜨려 꽂아요. 두 선의 끝이 겹치지 않아요.
        from: { col: railAt + 4, row: 'top-' },
        to: '서보 GND',
        note: '서보의 갈색 선에 꽂아요. − 레일로 이어요. 레일이 건전지 팩의 −와 보드의 GND에 함께 이어져 있어요.',
      },
    ],
    legs: [],
    intro:
      '서보의 주황(신호) 선은 9번 핀에, 빨강(전원)과 갈색(GND) 선은 뒤쪽 전원 레일에 이어요. 선 색은 제품마다 달라서 표시를 먼저 확인해요.',
    card: { name: '서보모터', icon: 'servo', about: '신호선으로 각도를 알려 주면 팔을 그 자리까지 돌리고 버텨요.' },
    standalone: true,
  };

  return {
    footprint: () => footprint,
    create(env) {
      let attached = false;
      let target = ATTACH_ANGLE;
      /** 3D 부품을 만든 뒤에 생겨요. */
      let showRange: ((values: Values) => void) | null = null;
      let last: Values = {};

      const send = () => env.pin(pins.sig, target / 180, 'servo');

      return {
        handle: {
          attach() {
            attached = true;
            target = ATTACH_ANGLE;
            send();
          },
          write(deg) {
            if (!attached) return;
            target = Math.min(180, Math.max(0, Math.trunc(deg)));
            send();
          },
          get angle() {
            return attached ? target : null;
          },
        },
        // 멈추면 신호가 끊겨요. 팔은 그 자리에 남아요.
        reset() {
          attached = false;
        },
        setValues(values) {
          last = values;
          showRange?.(values);
        },
        build(_view, buildEnv) {
          const motor = createServo({ plugs: false });
          motor.group.position.set(spot[0], 0, spot[1]);
          // 설명 카드와 배선 카드가 각도판과 각도 꼬리표를 가리지 않도록, 부품의 자리에 각도판까지 넣어요 (보이지 않는 상자).
          // 점과 고른 테두리는 몸통(body)에 붙어요.
          const dialRoom = new THREE.Mesh(new THREE.BoxGeometry(100, 24, 70));
          dialRoom.position.set(spot[0], 40, spot[1] - 26);
          dialRoom.visible = false;
          dialRoom.userData.noOutline = true;
          // 각도 꼬리표는 이 수업에서 지켜봐야 할 표시라서, 어느 카드도 덮지 않게 해요.
          dialRoom.userData.vital = true;
          const object = new THREE.Group();
          object.add(motor.group, dialRoom);
          object.updateMatrixWorld(true);
          // 설명 카드의 점은 팔을 가리지 않게 앞면에 찍어요.
          motor.shell.userData.anchor = motor.face();
          const dial = createServoDial();
          dial.group.position.copy(motor.hubTop()).y += 0.25;

          let actual = ATTACH_ANGLE;
          const pose = () => {
            motor.setAngle(actual);
            dial.setAngle(actual);
          };
          pose();
          showRange = (values) => {
            if (!range) return dial.setRange(0, 0);
            const [a, b] = range.map((key) => Math.min(180, Math.max(0, Number(values[key]) || 0)));
            dial.setRange(Math.min(a, b), Math.max(a, b));
          };
          showRange(last);

          // 각도판은 안내 표시라서 맨 위에 덮어 그려요.
          buildEnv.overlay(dial.group);
          return {
            object,
            body: motor.shell,
            socket: (lead) => motor.socket(lead as ServoWire),
            socketDir: () => new THREE.Vector3(-1, 0, 0),
            // 멈추면 reset()이 신호를 끊어서 팔이 멈춰요. 스케치 없이 attach()한 수업(9일차 상태 전이도)에서만 움직여요.
            idle: true,
            tick(dt) {
              if (!attached) return;
              const reach = SERVO_SPEED * dt;
              actual += THREE.MathUtils.clamp(target - actual, -reach, reach);
              pose();
            },
          };
        },
      };
    },
  };
}
