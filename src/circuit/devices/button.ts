import * as THREE from 'three';
import { createTactSwitch } from '../../scene/discrete';
import type { Hole } from '../../scene/grid';
import { createButtonModule, type ButtonPin } from '../../scene/modules';
import { createResistor } from '../../scene/parts';
import type { Values } from '../../lessons/types';
import { bouncedBack, bounceTrain } from '../../sim/bounce';
import { seeded } from '../../sim/random';
import { pinLabel } from '../pins';
import type { BuildEnv, DeviceSpec, Footprint, Lead, Net } from '../types';
import { railHole } from './lamp';

/** 버튼을 읽는 조작 */
export interface Button {
  /** digitalRead(pin)에 해당해요: 눌려 있으면 true(HIGH). 접점이 튀는 동안에는 값이 오가요. */
  read(): boolean;
  /** 지금 손으로 누르고 있는지 (접점 튐과 상관없이) */
  readonly held: boolean;
}

/** 한 번 누르거나 뗄 때 접점이 가장 많이 튀는 횟수. 튀지 않는 때도 있어요. */
export const MOST_BOUNCES = { press: 3, release: 1 } as const;

/** 접점 튐의 씨앗. 정해져 있어서 실행할 때마다, 그리고 테스트에서도 같은 순서로 튀어요. */
const SEED = 20261214;

export interface ButtonOptions {
  /** 브레드보드에서 택트 스위치의 왼쪽 다리가 들어가는 칸 (기본 5). 오른쪽 다리는 두 칸 옆이에요. */
  at?: number;
  /** 누르고 있는지를 담은 실험 값의 이름 (기본 pressed) */
  pressed?: string;
  /** 접점이 튀는 시간(ms)을 담은 실험 값의 이름 (기본 bounceMs). 값이 없으면 튀지 않아요. */
  bounce?: string;
  /**
   * 브레드보드 보기의 GND예요.
   * own(기본): 풀다운 저항이 꽂힌 GND 레일을 보드에 잇는 점퍼선을 이 장치가 가져요.
   * rail: 다른 장치(신호등)가 이미 GND에 이어 둔 레일을 함께 써요. GND 선을 더 꽂지 않아요.
   */
  ground?: 'own' | 'rail';
}

/**
 * 버튼이에요. 누르면 HIGH, 떼면 LOW가 나와요.
 * 모듈 보기에서는 버튼 모듈(S, VCC, GND)을 보드에 바로 잇고,
 * 브레드보드 보기에서는 같은 회로를 택트 스위치와 10kΩ 풀다운 저항으로 꾸며요:
 * 5V → 스위치 → (신호 핀, 10kΩ) → GND. 누르지 않는 동안에는 저항이 신호 핀을 LOW로 잡아 줘요.
 *
 * 택트 스위치는 가운데 홈에 걸쳐 꽂고 대각선의 두 다리를 써요.
 * 대각선의 두 다리는 스위치를 어느 방향으로 꽂아도 눌렀을 때만 이어져요.
 *
 * 3D 화면의 버튼을 누르고 있거나 버튼의 조작 카드에 있는 단추를 누르고 있는 동안 눌려요.
 * 누르는 값(HoldParam)에 on: 부품 id를 적으면 그 단추가 조작 카드에 놓여요.
 */
export function button(
  pins: { s: Net },
  { at = 5, pressed: pressedKey = 'pressed', bounce: bounceKey = 'bounceMs', ground = 'own' }: ButtonOptions = {},
): DeviceSpec<Button> {
  const net = pins.s;
  const hole = (offset: number, row: string): Hole => ({ col: at + offset, row });
  const holes = {
    // 스위치의 다리: 회로에 쓰는 대각선의 둘, 그리고 쓰지 않는 둘
    feed: hole(0, 'f'),
    out: hole(2, 'e'),
    spare: [hole(0, 'e'), hole(2, 'f')],
    // 5V 선은 전원 핀 줄과 가까운 아래쪽 절반에, 신호선은 디지털 핀 줄과 가까운 위쪽 절반에 꽂아요.
    power: hole(0, 'h'),
    signal: hole(2, 'd'),
    // 저항은 신호선의 칸에서 세로로 GND 레일까지 가요. b줄에서 레일까지가 저항 다리 간격(네 칸)과 같아요.
    resistor: [hole(2, 'b'), railHole(at + 2)] as [Hole, Hole],
    // 레일을 GND에 잇는 선. 레일을 함께 쓸 때는 꽂지 않아요.
    ground: ground === 'own' ? railHole(at + 3) : undefined,
  };
  const reads = `보드는 ${pinLabel(net)}에 들어온 이 선이 HIGH(5V)인지 LOW(0V)인지 읽어요.`;

  const moduleFootprint = (): Footprint => ({
    leads: [
      { id: 'vcc', net: '5V', to: '버튼 VCC', note: '모듈에 전원을 줘요.' },
      { id: 'gnd', net: 'GND', to: '버튼 GND', note: '전류가 돌아가는 길이에요. 보드와 모듈의 기준(0V)을 맞춰요.' },
      { id: 's', net, color: 'blue', to: '버튼 S', note: `버튼을 누르면 HIGH, 떼면 LOW가 나오는 신호선이에요. ${reads}` },
    ],
    legs: [],
    intro:
      '버튼 모듈을 점퍼선 3개로 보드에 바로 이어요. 누르지 않는 동안 신호를 LOW로 잡아 주는 저항(풀다운 저항)은 모듈 안에 들어 있어요.',
    // 모듈이 전원 핀 줄 옆에 놓여서 GND도 그쪽에서 받아요.
    ground: 'power',
    card: {
      name: '버튼 모듈',
      icon: 'button',
      about: '누르고 있는 동안 S 핀에 HIGH가 나와요. 3D의 버튼을 누르고 있거나 조작 카드의 단추를 눌러 보세요.',
    },
  });

  const breadboardFootprint = (): Footprint => {
    const leads: Lead[] = [
      {
        id: 'vcc',
        net: '5V',
        hole: holes.power,
        to: '택트 스위치의 왼쪽 아래 다리',
        note: '버튼을 누르면 5V가 스위치를 지나 대각선 맞은편 다리로 이어져요.',
      },
      {
        id: 's',
        net,
        color: 'blue',
        hole: holes.signal,
        to: '스위치의 오른쪽 위 다리와 저항이 만나는 칸',
        note: `${reads} 버튼을 누르면 5V가 이어져 HIGH가 돼요.`,
      },
    ];
    if (holes.ground) {
      leads.push({
        id: 'gnd',
        net: 'GND',
        hole: holes.ground,
        to: 'GND 레일 (−)',
        note: '10kΩ 저항이 꽂힌 레일을 GND에 이어요. 버튼을 누르지 않는 동안 이 저항이 신호선을 LOW로 잡아 줘요.',
      });
    }
    const rail =
      ground === 'own'
        ? '저항의 반대쪽 다리는 GND 레일(−)에 꽂고, 레일을 점퍼선으로 보드의 GND에 이어요.'
        : '저항의 반대쪽 다리는 LED의 저항과 같은 GND 레일(−)에 꽂아요. 레일이 이미 GND에 이어져 있어서 GND 선을 더 꽂지 않아요.';
    return {
      leads,
      legs: [
        { part: '택트 스위치', holes: [holes.feed, holes.out], spare: holes.spare },
        { part: '10kΩ 저항', holes: holes.resistor },
      ],
      card: {
        name: '택트 스위치와 저항',
        icon: 'button',
        about: '누르면 다리가 이어져 5V가 신호선으로 가요. 떼면 10kΩ 저항이 신호선을 LOW로 잡아 줘요.',
      },
      intro: `택트 스위치를 브레드보드 가운데 홈에 걸쳐 꽂고 대각선의 두 다리를 써요. 왼쪽 아래 다리의 칸에 5V 선을, 오른쪽 위 다리의 칸에 ${pinLabel(net)}으로 가는 선과 10kΩ 저항을 꽂아요. ${rail} 스위치의 나머지 두 다리는 쓰지 않아요.`,
    };
  };

  return {
    footprint: (view) => (view === 'module' ? moduleFootprint() : breadboardFootprint()),

    create(env) {
      let held = false;
      let bounceMs = 0;
      let since = 0; // 누르거나 뗀 시각
      let train: number[] = []; // 그 뒤 값이 뒤집히는 시각들 (접점 튐)
      let random = seeded(SEED);
      /** 3D 부품을 만든 뒤에 생겨요: 누른 모습을 부품에 옮겨요. */
      let show: (() => void) | null = null;

      const calm = () => {
        random = seeded(SEED);
        train = [];
      };

      return {
        handle: {
          read() {
            const closed = bouncedBack(train, env.now() - since) ? !held : held;
            env.pin(net, closed ? 1 : 0, 'digital');
            return closed;
          },
          get held() {
            return held;
          },
        },
        start: calm,
        reset: calm,
        setValues(values: Values) {
          bounceMs = Math.max(0, Number(values[bounceKey] ?? 0));
          const next = values[pressedKey] === true;
          if (next === held) return;
          held = next;
          // 코드는 화면이 그린 시각까지 실행돼 있어요. 방금 누른 것은 그 시각에 일어난 일이에요.
          since = env.frame();
          const most = held ? MOST_BOUNCES.press : MOST_BOUNCES.release;
          train = bounceTrain(bounceMs, Math.floor(random() * (most + 1)), random);
          show?.();
        },
        build(view, buildEnv) {
          const placed = view === 'module' ? buildModule(buildEnv) : buildDiscrete(buildEnv);
          show = () => placed.setPressed(held);
          show();
          buildEnv.draggable({
            object: placed.button,
            kind: 'press',
            label: '버튼 · 누르고 있으면 눌려요',
            start: () => buildEnv.setValue(pressedKey, true),
            end: () => buildEnv.setValue(pressedKey, false),
          });
          return { object: placed.object, socket: placed.socket };
        },
      };
    },
  };

  /** 모듈 보기: 전원 핀 줄 옆에 버튼 모듈을 놓아요. */
  function buildModule(buildEnv: BuildEnv) {
    const module = createButtonModule();
    module.place(buildEnv.slot('front'));
    return {
      object: module.group as THREE.Object3D,
      button: module.button,
      setPressed: module.setPressed,
      socket: (lead: string) => module.socket(lead as ButtonPin),
    };
  }

  /** 브레드보드 보기: 택트 스위치를 가운데 홈에 걸쳐 꽂고, 10kΩ 저항을 GND 레일까지 꽂아요. */
  function buildDiscrete(buildEnv: BuildEnv) {
    const object = new THREE.Group();
    const corner = buildEnv.hole(holes.spare[0]); // 왼쪽 위
    const right = buildEnv.hole(holes.out); // 오른쪽 위
    const below = buildEnv.hole(holes.feed); // 왼쪽 아래
    const tact = createTactSwitch(corner.distanceTo(right), corner.distanceTo(below));
    tact.group.position.copy(right).lerp(below, 0.5);
    tact.group.rotation.y = Math.atan2(corner.z - right.z, right.x - corner.x);

    const [from, to] = holes.resistor.map((h) => buildEnv.hole(h));
    const resistor = createResistor(10_000, from.distanceTo(to));
    resistor.position.copy(from).lerp(to, 0.5);
    resistor.rotation.y = Math.atan2(from.z - to.z, to.x - from.x);

    object.add(tact.group, resistor);
    return { object: object as THREE.Object3D, button: tact.group as THREE.Object3D, setPressed: tact.setPressed, socket: undefined };
  }
}
