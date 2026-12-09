import * as THREE from 'three';
import type { Hole } from '../../scene/grid';
import {
  createBook,
  createRuler,
  createRulerLabels,
  createSonarModule,
  createSonarWaves,
  RULER_SCALE,
  STAND_LIFT,
  type SonarPin,
} from '../../scene/sonar';
import type { Values } from '../../lessons/types';
import { seeded } from '../../sim/random';
import { pinLabel } from '../pins';
import type { DeviceSpec, Footprint, Lead, Net } from '../types';

/** 초음파 센서를 쓰는 조작 */
export interface Sonar {
  /**
   * Trig로 초음파를 보내고 Echo가 HIGH인 시간(µs)을 재요: pulseIn(echoPin, HIGH, 30000UL).
   * 30ms 안에 응답이 없으면 0이에요.
   */
  ping(): number;
}

/** pulseIn이 기다리는 가장 긴 시간(µs). 스케치의 30000UL이에요. */
export const TIMEOUT_US = 30_000;
/** 거리의 범위(cm). HC-SR04는 2cm보다 가까우면 잴 수 없어요. */
export const DISTANCE = { min: 2, max: 50 } as const;
/** 한 번 잴 때마다 왕복 시간이 흔들리는 폭(µs, ±). 약 ±0.1cm예요. */
export const JITTER_US = 6;
/** 초음파 물결을 그리는 높이: 자 윗면 바로 위 */
const WAVE_LIFT = 1.4;

/** 책을 놓는 방법. 비스듬하거나 치우면 초음파가 센서로 돌아오지 않아요. */
export type SonarTarget = 'face' | 'tilted' | 'none';

/** 공기 온도(°C)에서 소리의 속력(cm/µs). 20°C에서 약 0.0343이에요. */
export const speedOfSound = (celsius: number) => (331.3 + 0.606 * celsius) / 10_000;

/** 거리(cm)까지 갔다 돌아오는 시간(µs). 흔들림은 넣지 않아요. */
export const roundTrip = (cm: number, celsius: number) => (2 * cm) / speedOfSound(celsius);

/** 자의 축척 안내. 조작 카드와 배선 안내에 나와요. */
const SCALE_NOTE = '센서 앞의 자는 실제 길이의 1/5로 줄여 그렸어요. 자의 숫자가 실제 거리(cm)예요.';

/** 흔들림의 씨앗. 정해져 있어서 실행할 때마다, 그리고 테스트에서도 같은 값이 나와요. */
const SEED = 20261215;

export interface SonarOptions {
  /** 브레드보드에서 Vcc 다리가 꽂히는 칸 (기본 20). 오른쪽으로 네 칸을 써요. */
  at?: number;
  /** 거리(cm)를 담은 실험 값의 이름 (기본 distance) */
  distance?: string;
  /** 책을 놓는 방법(face, tilted, none)을 담은 실험 값의 이름 (기본 target) */
  target?: string;
  /** 공기 온도(°C)를 담은 실험 값의 이름 (기본 temperature). 값이 없으면 20°C예요. */
  temperature?: string;
  /**
   * 모듈 보기의 전원이에요.
   * own(기본): VCC와 GND를 보드의 핀에 바로 이어요.
   * rail: 브레드보드의 전원 레일(앞쪽)에서 받아요. 5V가 필요한 모듈이 둘일 때 써요.
   */
  power?: 'own' | 'rail';
  /** 모듈 보기에서 센서를 세우는 자리 (가운데 두 핀 사이의 바닥, 월드 좌표 x, z) */
  spot?: [number, number];
  /** power가 rail일 때 VCC와 GND 선을 꽂는 레일의 칸 */
  railAt?: number;
}

/**
 * 초음파 센서 HC-SR04예요. Trig에 10µs 펄스를 주면 초음파를 보내고,
 * 돌아온 초음파를 받을 때까지 Echo가 HIGH예요. Echo가 HIGH인 시간이 왕복 시간이에요.
 * 모듈 보기에서는 받침에 세운 센서를 점퍼선 4개로 보드에 바로 잇고,
 * 브레드보드 보기에서는 센서를 브레드보드의 맨 앞줄(j)에 꽂고 같은 칸에 점퍼선을 꽂아요.
 * 센서 앞에는 1/5로 줄인 자와 책이 있어요. 책을 끌면 거리가 바뀌어요.
 */
export function sonar(
  pins: { trig: Net; echo: Net },
  {
    at = 20,
    distance: distanceKey = 'distance',
    target: targetKey = 'target',
    temperature: temperatureKey = 'temperature',
    power = 'own',
    spot = [36, 6],
    railAt = 22,
  }: SonarOptions = {},
): DeviceSpec<Sonar> {
  const column = (pin: SonarPin) => at + ['vcc', 'trig', 'echo', 'gnd'].indexOf(pin);
  const legHoles: Hole[] = (['vcc', 'trig', 'echo', 'gnd'] as const).map((pin) => ({ col: column(pin), row: 'j' }));
  // 점퍼선은 다리와 같은 칸의 안쪽 줄에 꽂아요. 이웃한 선의 커넥터가 부딪히지 않게 줄을 엇갈려요.
  const wireHole = (pin: SonarPin): Hole => ({ col: column(pin), row: pin === 'vcc' || pin === 'echo' ? 'g' : 'h' });
  const timing = `HC-SR04는 Trig에 10µs 동안 HIGH가 들어오면 초음파를 보내요.`;

  const moduleLeads = (): Lead[] => {
    const rail = power === 'rail';
    return [
      {
        id: 'vcc',
        net: '5V',
        from: rail ? { col: railAt, row: 'bot+' } : undefined,
        to: '초음파 센서 Vcc',
        note: rail ? '+ 레일에서 5V를 받아요. 보드의 5V 핀은 하나라서 레일로 나눠 써요.' : '센서에 전원을 줘요.',
      },
      {
        id: 'trig',
        net: pins.trig,
        color: 'yellow',
        to: '초음파 센서 Trig',
        note: `보드가 초음파를 보내라고 알리는 선이에요. ${timing}`,
      },
      {
        id: 'echo',
        net: pins.echo,
        color: 'blue',
        to: '초음파 센서 Echo',
        note: `초음파가 갔다 돌아오는 동안 HIGH가 되는 선이에요. 보드는 ${pinLabel(pins.echo)}에서 HIGH인 시간을 재요(pulseIn).`,
      },
      {
        id: 'gnd',
        net: 'GND',
        from: rail ? { col: railAt + 1, row: 'bot-' } : undefined,
        to: '초음파 센서 Gnd',
        note: rail ? '− 레일로 이어요. 레일이 보드의 GND와 이어져 있어요.' : '전류가 돌아가는 길이에요. 보드와 센서의 기준(0V)을 맞춰요.',
      },
    ];
  };
  const card = {
    name: '초음파 센서',
    icon: 'sonar' as const,
    about: '초음파가 갔다 돌아오는 시간으로 거리를 재요. 앞의 책을 끌어 거리를 바꿔 보세요.',
  };

  return {
    footprint(view): Footprint {
      if (view === 'module') {
        return {
          leads: moduleLeads(),
          legs: [],
          intro:
            power === 'rail'
              ? `초음파 센서를 받침에 세우고, 아래로 나온 핀 네 개에 점퍼선을 꽂아요. Trig와 Echo는 보드의 핀에, Vcc와 Gnd는 브레드보드의 전원 레일에 이어요. ${SCALE_NOTE}`
              : `초음파 센서를 받침에 세우고, 아래로 나온 핀 네 개(Vcc, Trig, Echo, Gnd)에 점퍼선을 꽂아 보드에 바로 이어요. ${SCALE_NOTE}`,
          card,
        };
      }
      const [vcc, trig, echo, gnd] = moduleLeads().map((lead) => ({ ...lead, from: undefined }));
      return {
        leads: [
          { ...vcc, hole: wireHole('vcc'), to: 'Vcc 다리의 칸', note: '센서에 전원을 줘요.' },
          { ...trig, hole: wireHole('trig'), to: 'Trig 다리의 칸' },
          { ...echo, hole: wireHole('echo'), to: 'Echo 다리의 칸' },
          { ...gnd, hole: wireHole('gnd'), to: 'Gnd 다리의 칸', note: '전류가 돌아가는 길이에요. 보드와 센서의 기준(0V)을 맞춰요.' },
        ],
        legs: [{ part: '초음파 센서', holes: legHoles }],
        intro: `초음파 센서를 브레드보드의 맨 앞줄에 꽂아 앞을 보게 세워요. 다리 네 개가 서로 다른 칸에 들어가요. 같은 칸의 안쪽 구멍에 점퍼선을 꽂아 보드에 이어요. ${SCALE_NOTE}`,
        card,
      };
    },

    create() {
      let distance = 20;
      let target: SonarTarget = 'face';
      let celsius = 20;
      let jitter = seeded(SEED);
      /** 3D 부품을 만든 뒤에 생겨요. */
      let show: (() => void) | null = null;
      let ping3d: ((hitMm: number | null) => void) | null = null;
      let clear3d: (() => void) | null = null;

      return {
        handle: {
          ping() {
            const echo = target === 'face';
            const micros = Math.round(roundTrip(distance, celsius) + (jitter() * 2 - 1) * JITTER_US);
            ping3d?.(echo ? distance * RULER_SCALE : null);
            if (!echo || micros > TIMEOUT_US) return 0;
            return micros;
          },
        },
        start() {
          jitter = seeded(SEED);
        },
        reset() {
          jitter = seeded(SEED);
          clear3d?.();
        },
        setValues(values: Values) {
          const cm = Number(values[distanceKey] ?? 20);
          distance = Math.min(DISTANCE.max, Math.max(DISTANCE.min, Number.isFinite(cm) ? cm : 20));
          const named = String(values[targetKey] ?? 'face');
          target = named === 'tilted' || named === 'none' ? named : 'face';
          const t = Number(values[temperatureKey] ?? 20);
          celsius = Number.isFinite(t) ? t : 20;
          show?.();
        },
        build(view, buildEnv) {
          const object = new THREE.Group();
          const sensor = createSonarModule(view === 'module' ? STAND_LIFT : 0);
          if (view === 'module') {
            sensor.group.position.set(spot[0], 0, spot[1]);
          } else {
            // 가운데 두 다리(Trig, Echo) 사이에 원점이 있어요.
            sensor.group.position.copy(buildEnv.hole({ col: column('trig'), row: 'j' })).lerp(buildEnv.hole({ col: column('echo'), row: 'j' }), 0.5);
          }
          object.add(sensor.group);
          object.updateMatrixWorld(true);

          // 자와 책: 0cm는 송수신기 앞면이에요.
          const emitter = sensor.emitter();
          const front = emitter.z;
          const ruler = createRuler(DISTANCE.max);
          // 자는 센서가 보는 방향을 따라 놓이고, 책은 그 한가운데에 서요. 책 앞면이 닿은 눈금이 곧 거리예요.
          ruler.position.set(sensor.group.position.x, 0, front);
          const rulerLabels = createRulerLabels(DISTANCE.max);
          rulerLabels.position.copy(ruler.position);
          buildEnv.overlay(rulerLabels);
          const book = createBook();
          // 카드가 책을 덮으면 거리를 읽을 수 없어요.
          book.userData.vital = true;
          object.add(ruler, book);

          // 물결은 자 바로 위로 퍼져요. 공중에 그리면 자에서 비껴 보여요.
          const onRuler = (p: THREE.Vector3) => new THREE.Vector3(p.x, WAVE_LIFT, p.z);
          const waves = createSonarWaves(onRuler(emitter), onRuler(sensor.receiver()));
          buildEnv.overlay(waves.group);
          ping3d = (hit) => waves.ping(hit, (DISTANCE.max + 4) * RULER_SCALE);
          clear3d = () => waves.clear();

          show = () => {
            book.position.set(sensor.group.position.x, 0, front + distance * RULER_SCALE);
            book.rotation.y = target === 'tilted' ? 0.6 : 0;
            book.visible = target !== 'none';
          };
          show();

          let grabbed = 0;
          buildEnv.draggable({
            object: book,
            label: '책 · 끌어서 거리를 바꿔요',
            start() {
              grabbed = distance;
            },
            drag(delta) {
              const cm = Math.round(Math.min(DISTANCE.max, Math.max(DISTANCE.min, grabbed + delta.z / RULER_SCALE)));
              if (cm !== distance) buildEnv.setValue(distanceKey, cm);
            },
          });

          return {
            object,
            body: sensor.group,
            socket: (lead) => sensor.socket(lead as SonarPin),
            socketDir: () => new THREE.Vector3(0, -1, 0),
            tick: (dt) => waves.tick(dt),
          };
        },
      };
    },
  };
}

