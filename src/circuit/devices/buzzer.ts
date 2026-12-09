import * as THREE from 'three';
import { BUZZER_SPAN, createBuzzer, createBuzzerModule, createSoundRings, type BuzzerPin } from '../../scene/buzzer';
import type { Hole } from '../../scene/grid';
import type { Values } from '../../lessons/types';
import { pinLabel } from '../pins';
import type { DeviceSpec, Footprint, Lead, Net } from '../types';

/** 능동부저를 쓰는 조작 */
export interface ActiveBuzzer {
  /** pinMode(buzzerPin, OUTPUT). 그 전에는 핀이 입력이라 부저를 움직이지 않아요. */
  output(): void;
  /** digitalWrite(buzzerPin, HIGH 또는 LOW) */
  write(high: boolean): void;
  /** 지금 소리가 나는지 */
  readonly sounding: boolean;
}

/** 모듈이 울리는 신호: HIGH일 때 울리는 모듈과 LOW일 때 울리는 모듈이 있어요. */
export type BuzzerActive = 'high' | 'low';

export interface BuzzerOptions {
  /** 브레드보드에서 + 다리가 꽂히는 칸 (기본 8). − 다리는 세 칸 오른쪽이에요. */
  at?: number;
  /** 모듈의 켜짐 신호(high, low)를 담은 실험 값의 이름 (기본 buzzerActive). 값이 없으면 HIGH일 때 울려요. */
  active?: string;
  /**
   * 모듈 보기의 전원이에요.
   * own(기본): VCC와 GND를 보드의 핀에 바로 이어요.
   * rail: 브레드보드의 전원 레일(앞쪽)에서 받아요. 5V가 필요한 모듈이 둘일 때 써요.
   */
  power?: 'own' | 'rail';
  /** 모듈 보기에서 모듈을 놓는 자리 (머리핀 가운데의 바닥, 월드 좌표 x, z). 없으면 디지털 핀 줄 옆이에요. */
  spot?: [number, number];
  /** power가 rail일 때 VCC와 GND 선을 꽂는 레일의 칸 */
  railAt?: number;
}

/**
 * 능동부저예요. 안에 소리를 만드는 회로가 있어서 켜짐 신호만 주면 정해진 높이의 소리가 나요.
 * 모듈 보기에서는 3핀 능동부저 모듈(GND, VCC, S)을 보드에 바로 잇고,
 * 브레드보드 보기에서는 낱개 능동부저의 + 다리를 신호 핀에, − 다리를 GND에 이어요.
 * 모듈은 HIGH일 때 울리는 것과 LOW일 때 울리는 것이 있어서, 켜짐 신호를 실험 값으로 골라요.
 * 낱개 부저는 + 다리에 HIGH가 들어올 때 울려요.
 */
export function buzzer(
  pins: { s: Net },
  { at = 8, active: activeKey = 'buzzerActive', power = 'own', spot, railAt = 4 }: BuzzerOptions = {},
): DeviceSpec<ActiveBuzzer> {
  const net = pins.s;
  const holes = {
    plus: { col: at, row: 'c' } as Hole,
    minus: { col: at + 3, row: 'c' } as Hole,
    signal: { col: at, row: 'a' } as Hole,
    ground: { col: at + 3, row: 'a' } as Hole,
  };

  const moduleFootprint = (): Footprint => {
    const rail = power === 'rail';
    const leads: Lead[] = [
      {
        id: 's',
        net,
        color: 'orange',
        to: '부저 S',
        note: `보드가 부저를 켜고 끄는 신호선이에요. ${pinLabel(net)}에 켜짐 신호를 쓰면 울려요.`,
      },
      {
        id: 'vcc',
        net: '5V',
        from: rail ? { col: railAt, row: 'bot+' } : undefined,
        to: '부저 VCC',
        note: rail ? '+ 레일에서 5V를 받아요. 보드의 5V 핀은 하나라서 레일로 나눠 써요.' : '모듈에 전원을 줘요. 소리를 내는 힘은 이 선에서 와요.',
      },
      {
        id: 'gnd',
        net: 'GND',
        from: rail ? { col: railAt + 1, row: 'bot-' } : undefined,
        to: '부저 GND',
        note: rail ? '− 레일로 이어요. 레일이 보드의 GND와 이어져 있어요.' : '전류가 돌아가는 길이에요. 보드와 모듈의 기준(0V)을 맞춰요.',
      },
    ];
    return {
      leads,
      legs: [],
      intro: `3핀 능동부저 모듈을 점퍼선 3개로 이어요. 머리핀의 순서가 아니라 모듈에 적힌 S, VCC, GND 표시를 보고 꽂아요. 이 모듈은 GND, VCC, S 순서예요.${
        rail ? ' VCC와 GND는 브레드보드의 전원 레일에서 받아요.' : ''
      }`,
      card: {
        name: '능동부저 모듈',
        icon: 'buzzer',
        about: '켜짐 신호를 주면 정해진 높이의 소리가 나요. 모듈마다 HIGH에 울리는 것과 LOW에 울리는 것이 있어요.',
      },
    };
  };

  const breadboardFootprint = (): Footprint => ({
    leads: [
      {
        id: 's',
        net,
        color: 'orange',
        hole: holes.signal,
        to: '부저 + 다리의 칸',
        note: `${pinLabel(net)}이 HIGH가 되면 + 다리에 5V가 걸려 부저가 울려요.`,
      },
      { id: 'gnd', net: 'GND', hole: holes.ground, to: '부저 − 다리의 칸', note: '부저를 지난 전류가 GND로 돌아가요.' },
    ],
    legs: [{ part: '능동부저', holes: [holes.plus, holes.minus] }],
    intro:
      '능동부저를 브레드보드에 꽂아요. 긴 다리(윗면에 + 표시가 있는 쪽)가 + 다리예요. + 다리의 칸에 신호선을, − 다리의 칸에 GND 선을 꽂아요.',
    card: {
      name: '능동부저',
      icon: 'buzzer',
      about: '+ 다리에 HIGH가 들어오면 정해진 높이의 소리가 나요. 다리에 극성이 있어서 방향을 맞춰 꽂아요.',
    },
  });

  return {
    sound: true,
    footprint: (view) => (view === 'module' ? moduleFootprint() : breadboardFootprint()),

    create(env) {
      let activeHigh = true; // 모듈의 켜짐 신호
      let isOutput = false;
      let high = false;
      let sounding = false;
      /** 3D 부품을 만든 뒤에 생겨요. */
      let clearRings: (() => void) | null = null;

      const update = () => {
        // 낱개 부저는 + 다리에 HIGH가 들어와야 울려요.
        const wanted = env.view === 'breadboard' ? true : activeHigh;
        const next = isOutput && high === wanted;
        if (next === sounding) return;
        sounding = next;
        env.tone(net, sounding);
      };

      return {
        handle: {
          output() {
            isOutput = true;
            update();
          },
          write(level) {
            high = level;
            if (isOutput) env.pin(net, level ? 1 : 0, 'digital');
            update();
          },
          get sounding() {
            return sounding;
          },
        },
        reset() {
          isOutput = false;
          high = false;
          update();
          clearRings?.();
        },
        setValues(values: Values) {
          activeHigh = values[activeKey] !== 'low';
          update();
        },
        build(builtView, buildEnv) {
          const object = new THREE.Group();
          let top: THREE.Vector3;
          let socket: ((lead: string) => THREE.Vector3) | undefined;
          if (builtView === 'module') {
            const module = createBuzzerModule();
            module.place(spot ? new THREE.Vector3(spot[0], 0, spot[1]) : buildEnv.slot('back'));
            object.add(module.group);
            top = module.top();
            socket = (lead) => module.socket(lead as BuzzerPin);
          } else {
            const part = createBuzzer();
            const plus = buildEnv.hole(holes.plus);
            part.group.position.copy(plus).add(new THREE.Vector3(BUZZER_SPAN / 2, 0, 0));
            object.add(part.group);
            top = part.top();
          }
          const rings = createSoundRings();
          rings.group.position.copy(top);
          buildEnv.overlay(rings.group);
          clearRings = () => rings.clear();
          return { object, socket, tick: (dt) => rings.tick(dt, sounding) };
        },
      };
    },
  };
}
