import * as THREE from 'three';
import { createBeam, createPhotocell, createShade, createTorch } from '../../scene/discrete';
import type { Hole } from '../../scene/grid';
import { createLightSensorModule, type LightSensorPin } from '../../scene/modules';
import { createResistor } from '../../scene/parts';
import type { Values } from '../../lessons/types';
import { seeded } from '../../sim/random';
import { pinLabel } from '../pins';
import type { BuildEnv, DeviceSpec, Footprint, Net } from '../types';

/** 조도센서를 읽는 조작 */
export interface LightSensor {
  /** analogRead(pin)에 해당해요: 0~1023. 밝을수록 커요. */
  read(): number;
  /** 지금 센서에 닿는 빛 (0~1) */
  readonly light: number;
}

/** 주변 밝기: 센서를 가리지 않았을 때 닿는 빛 (0~1) */
export const AMBIENT = { room: 0.5, window: 0.8, torch: 1 } as const;
export type Ambient = keyof typeof AMBIENT;

/** 가림판을 다 덮어도 옆으로 새어 들어오는 빛의 비율 */
const LEAK = 0.1;
/** 읽는 값이 흔들리는 폭 (±) */
export const NOISE = 5;

/** 센서에 닿는 빛: 주변 밝기에서 가린 만큼 줄어요. cover는 0~1이에요. */
export function lightOn(ambient: number, cover: number): number {
  const covered = Math.min(1, Math.max(0, cover));
  return Math.min(1, Math.max(0, ambient)) * (1 - (1 - LEAK) * covered);
}

/**
 * 빛(0~1)을 흔들림 없는 센서값으로 바꿔요. 분압 회로처럼 어두운 쪽에서 값이 빨리 변해요.
 * 실제 값은 모듈과 자리마다 달라요. 여기서는 방향(밝을수록 큼)과 크기만 그럴듯하게 맞췄어요.
 */
export const levelOf = (light: number) => Math.round(1010 * Math.min(1, Math.max(0, light)) ** 0.55);

/** 흔들림의 씨앗. 정해져 있어서 테스트에서도 같은 흔들림이 나와요. */
const SEED = 20261208;

export interface LightSensorOptions {
  /** 브레드보드에서 시작하는 칸 (기본 12). 여기서부터 오른쪽으로 여섯 칸을 써요. */
  at?: number;
  /** 가린 정도(0~100%)를 담은 실험 값의 이름 (기본 cover) */
  cover?: string;
  /** 주변 밝기(room, window, torch)를 담은 실험 값의 이름 (기본 ambient). 값이 없으면 교실이에요. */
  ambient?: string;
  /** 모듈 보기에서 모듈을 놓는 자리 (머리핀 가운데, 월드 좌표 x, z). 없으면 보드 옆의 앞쪽 자리예요. */
  spot?: [number, number];
}

/** 가림판이 센서 옆에서 센서 위까지 움직이는 거리(mm) */
const TRAVEL = 14;
/** 가림판이 센서 윗면에서 떠 있는 높이(mm) */
const HOVER = 3;
/** 설명 카드의 점을 센서 머리에서 가림판의 반대쪽으로 옮기는 거리 */
const ANCHOR_SHIFT = 9;
/** 손전등이 센서 윗면에서 떠 있는 높이(mm) */
const TORCH_AT = 24;
/** 실험 값의 간격(%). 끌어서 바꾼 값도 여기에 맞춰요. */
const COVER_STEP = 5;

/**
 * 조도센서예요. 모듈 보기에서는 조도센서 모듈(VCC, GND, DO, AO)을 보드에 바로 잇고,
 * 브레드보드 보기에서는 같은 회로를 CdS 광센서와 10kΩ 저항으로 꾸며요:
 * 5V → CdS → (A0, 10kΩ) → GND. 밝을수록 CdS의 저항이 줄어 A0의 전압이 올라가요.
 * 3D 화면의 가림판을 끌면 가린 정도가 바뀌어요.
 */
export function lightSensor(
  pins: { ao: Net },
  { at = 12, cover: coverKey = 'cover', ambient: ambientKey = 'ambient', spot }: LightSensorOptions = {},
): DeviceSpec<LightSensor> {
  const net = pins.ao;
  const hole = (offset: number, row: string): Hole => ({ col: at + offset, row });
  // 아날로그 핀과 전원 핀은 보드 앞쪽 줄에 있어서 브레드보드의 아래쪽 절반(f~j)을 써요.
  // 점퍼선은 안쪽 줄(f)에, CdS는 맨 앞줄(j)에 꽂아요. 그래야 선이 센서와 가림판을 가리지 않아요.
  const holes = {
    power: hole(0, 'f'),
    cell: [hole(0, 'j'), hole(1, 'j')] as [Hole, Hole],
    signal: hole(1, 'f'),
    resistor: [hole(1, 'h'), hole(5, 'h')] as [Hole, Hole],
    ground: hole(5, 'f'),
  };
  const reads = `보드는 ${pinLabel(net)}에 들어온 이 선의 전압을 0~1023의 숫자로 읽어요. 밝을수록 전압이 높아요.`;

  return {
    footprint(view): Footprint {
      if (view === 'module') {
        return {
          leads: [
            { id: 'vcc', net: '5V', to: '조도센서 VCC', note: '모듈에 전원을 줘요.' },
            { id: 'gnd', net: 'GND', to: '조도센서 GND', note: '전류가 돌아가는 길이에요. 보드와 모듈의 기준(0V)을 맞춰요.' },
            { id: 'ao', net, color: 'blue', to: '조도센서 AO', note: `밝기를 전압으로 내보내는 아날로그 출력이에요. ${reads}` },
          ],
          legs: [],
          intro:
            '조도센서 모듈을 점퍼선 3개로 보드에 바로 이어요. 머리핀 가운데 DO는 잇지 않아요. DO는 밝은지 어두운지만 알려 주는 켜짐·꺼짐 신호예요.',
          card: {
            name: '조도센서 모듈',
            icon: 'sensor',
            about: '빛의 밝기를 전압으로 바꿔요. 밝을수록 큰 값이 읽혀요. 가림판을 끌어 가려 보세요.',
          },
        };
      }
      return {
        leads: [
          { id: 'vcc', net: '5V', hole: holes.power, to: 'CdS 한쪽 다리', note: '5V에서 나온 전류가 CdS로 들어가요.' },
          {
            id: 'ao',
            net,
            color: 'blue',
            hole: holes.signal,
            to: 'CdS 다른 쪽 다리와 저항이 만나는 칸',
            note: `CdS와 10kΩ 저항이 5V를 나눠 가져요. ${reads}`,
          },
          {
            id: 'gnd',
            net: 'GND',
            hole: holes.ground,
            to: '10kΩ 저항의 반대쪽 다리',
            note: '저항을 지난 전류가 GND로 돌아가요. 이 저항이 없으면 값이 제멋대로 흔들려요.',
          },
        ],
        legs: [
          { part: 'CdS 광센서', holes: holes.cell },
          { part: '10kΩ 저항', holes: holes.resistor },
        ],
        intro:
          'CdS 광센서와 10kΩ 저항을 브레드보드에 꽂아요. CdS의 한쪽 다리는 5V에, 다른 쪽 다리는 A0로 가는 선과 저항이 만나는 칸에 꽂아요. CdS는 극성이 없어서 어느 쪽으로 꽂아도 돼요.',
        card: {
          name: 'CdS 광센서와 저항',
          icon: 'sensor',
          about: '빛을 받으면 저항이 줄어드는 부품이에요. 밝을수록 큰 값이 읽혀요. 가림판을 끌어 가려 보세요.',
        },
      };
    },

    create(env) {
      let cover = 0;
      let ambient: number = AMBIENT.room;
      let torch = false;
      let noise = seeded(SEED);
      /** 3D 부품을 만든 뒤에 생겨요: 지금 값을 부품에 옮겨요. */
      let show: (() => void) | null = null;

      const light = () => lightOn(ambient, cover);

      return {
        handle: {
          read() {
            const jitter = Math.round((noise() * 2 - 1) * NOISE);
            const value = Math.min(1023, Math.max(0, levelOf(light()) + jitter));
            env.pin(net, value / 1023, 'analog');
            return value;
          },
          get light() {
            return light();
          },
        },
        reset() {
          noise = seeded(SEED);
        },
        setValues(values: Values) {
          cover = Math.min(100, Math.max(0, Number(values[coverKey] ?? 0))) / 100;
          const name = String(values[ambientKey] ?? 'room');
          ambient = AMBIENT[name as Ambient] ?? AMBIENT.room;
          torch = name === 'torch';
          show?.();
        },
        build(view, buildEnv) {
          const object = new THREE.Group();
          const placed = view === 'module' ? buildModule(buildEnv) : buildDiscrete(buildEnv);
          object.add(placed.object);

          // 가림판은 센서 옆(0%)에서 센서 위(100%)까지 한 방향으로만 움직여요.
          const top = placed.top;
          const away = placed.away;
          const shade = createShade();
          object.add(shade);
          const torchBody = createTorch();
          torchBody.position.copy(top).add(new THREE.Vector3(0, TORCH_AT, 0));
          object.add(torchBody);
          const beam = createBeam(TORCH_AT);
          beam.position.copy(top);
          buildEnv.overlay(beam);

          show = () => {
            shade.position.copy(top).addScaledVector(away, (1 - cover) * TRAVEL);
            shade.position.y += HOVER;
            torchBody.visible = beam.visible = torch;
          };
          show();

          let grabbed = 0; // 잡았을 때 가림판이 센서에서 떨어져 있던 거리
          buildEnv.draggable({
            object: shade,
            label: '가림판 · 끌어서 센서를 가려요',
            start() {
              grabbed = (1 - cover) * TRAVEL;
            },
            drag(delta) {
              const offset = Math.min(TRAVEL, Math.max(0, grabbed + delta.dot(away)));
              const percent = Math.round(((1 - offset / TRAVEL) * 100) / COVER_STEP) * COVER_STEP;
              if (percent !== Math.round(cover * 100)) buildEnv.setValue(coverKey, percent);
            },
          });

          // 설명 카드의 점은 가림판이 덮는 센서 머리가 아니라 그 반대쪽에 찍어요. 가린 모습이 점에 묻히지 않아요.
          placed.object.userData.anchor = top.clone().addScaledVector(away, -ANCHOR_SHIFT);
          return { object, body: placed.object, socket: placed.socket };
        },
      };
    },
  };

  /** 모듈 보기: 전원 핀 줄 옆에 모듈을 놓아요. 가림판은 모듈 끝 바깥쪽으로 빠져요. */
  function buildModule(buildEnv: BuildEnv) {
    const module = createLightSensorModule();
    module.place(spot ? new THREE.Vector3(spot[0], 0, spot[1]) : buildEnv.slot('front'));
    return {
      object: module.group,
      top: module.cellTop(),
      away: new THREE.Vector3(1, 0, 0),
      socket: (lead: string) => module.socket(lead as LightSensorPin),
    };
  }

  /** 브레드보드 보기: CdS와 10kΩ 저항을 꽂아요. 가림판은 부품이 없는 왼쪽으로 빠져요. */
  function buildDiscrete(buildEnv: BuildEnv) {
    const object = new THREE.Group();
    const [a, b] = holes.cell.map((h) => buildEnv.hole(h));
    const cell = createPhotocell(a.distanceTo(b));
    cell.group.position.copy(a).lerp(b, 0.5);
    cell.group.rotation.y = Math.atan2(a.z - b.z, b.x - a.x);

    const [from, to] = holes.resistor.map((h) => buildEnv.hole(h));
    const resistor = createResistor(10_000, from.distanceTo(to));
    resistor.position.copy(from).lerp(to, 0.5);
    resistor.rotation.y = Math.atan2(from.z - to.z, to.x - from.x);

    object.add(cell.group, resistor);
    // 아직 장면에 넣기 전이라, 놓은 자리에서 윗면의 좌표를 구해요.
    object.updateMatrixWorld(true);
    return { object, top: cell.top(), away: new THREE.Vector3(-1, 0, 0), socket: undefined };
  }
}
