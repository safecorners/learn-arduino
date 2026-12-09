import * as THREE from 'three';
import { overlayMaterial } from './callout';
import { PITCH } from './grid';
import { canvasTexture, mat } from './materials';
import { finish } from './util';

/** 부저의 몸통: 검은 원통 */
const CAN_R = 6;
const CAN_H = 8;

/** 부저 윗면: 가운데 소리 구멍과 + 표시 */
function buzzerTop(): THREE.CanvasTexture {
  const size = CAN_R * 2;
  return canvasTexture(size, size, 32, (g, s) => {
    const c = (size / 2) * s;
    g.clearRect(0, 0, size * s, size * s);
    g.fillStyle = '#121316';
    g.beginPath();
    g.arc(c, c, 1.1 * s, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#d8dbe0';
    g.font = `700 ${2.6 * s}px ui-sans-serif, system-ui, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    // + 다리 쪽(−x)에 + 표시
    g.fillText('+', c - 3.6 * s, c);
  });
}

/** 부저 몸통. 원점은 아랫면의 가운데이고, + 다리 쪽이 −x예요. */
function createBuzzerCan(): THREE.Group {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(CAN_R, CAN_R, CAN_H, 40), mat.blackPlastic());
  body.position.y = CAN_H / 2;
  const top = new THREE.Mesh(
    new THREE.CircleGeometry(CAN_R - 0.15, 40),
    new THREE.MeshStandardMaterial({ map: buzzerTop(), transparent: true, roughness: 0.6 }),
  );
  top.rotation.x = -Math.PI / 2;
  top.position.y = CAN_H + 0.01;
  top.userData.noOutline = true;
  group.add(body, top);
  return group;
}

// ───────────────────────── 3핀 능동부저 모듈 ─────────────────────────

/** 능동부저 모듈의 머리핀. 이 순서로 나란히 서 있어요 (버튼 모듈과 순서가 달라요). */
export type BuzzerPin = 'gnd' | 'vcc' | 's';
const BUZZER_PINS: readonly BuzzerPin[] = ['gnd', 'vcc', 's'];
const BUZZER_LABELS: Record<BuzzerPin, string> = { gnd: 'GND', vcc: 'VCC', s: 'S' };

const PCB_W = 28;
const PCB_D = 15;
const PCB_T = 1.6;
const PCB_Y = 0.8;
const PCB_TOP = PCB_Y + PCB_T;
const HEADER_H = 2.5;
/** 머리핀에서 기판 가운데와 부저까지 */
const PCB_X = 10;
const CAN_X = 17;

const pinZ = (pin: BuzzerPin) => (BUZZER_PINS.indexOf(pin) - 1) * PITCH;

function moduleSilk(): THREE.CanvasTexture {
  return canvasTexture(PCB_W, PCB_D, 16, (g, s) => {
    const X = (x: number) => (x - PCB_X + PCB_W / 2) * s;
    const Z = (z: number) => (z + PCB_D / 2) * s;
    g.clearRect(0, 0, PCB_W * s, PCB_D * s);
    g.fillStyle = '#e4e7ea';
    g.textBaseline = 'middle';
    g.font = `600 ${1.75 * s}px ui-monospace, Menlo, monospace`;
    g.textAlign = 'left';
    for (const pin of BUZZER_PINS) g.fillText(BUZZER_LABELS[pin], X(2.6), Z(pinZ(pin)) + 0.1 * s);
  });
}

export interface BuzzerModule {
  group: THREE.Group;
  /** 머리핀의 가운데가 slot(바닥 위의 점)에 오도록 놓아요. */
  place(slot: THREE.Vector3): void;
  /** 점퍼선을 꽂는 자리(머리핀 받침 윗면)의 월드 좌표 */
  socket(pin: BuzzerPin): THREE.Vector3;
  /** 부저 윗면 가운데의 월드 좌표 */
  top(): THREE.Vector3;
}

/**
 * 3핀 능동부저 모듈: 부저와 구동 트랜지스터가 기판에 붙어 있고 머리핀은 GND, VCC, S예요.
 * 바닥에 눕혀 놓은 모습이고, 원점은 머리핀의 가운데(바닥)예요.
 */
export function createBuzzerModule(): BuzzerModule {
  const group = new THREE.Group();
  const pcb = new THREE.Mesh(
    new THREE.BoxGeometry(PCB_W, PCB_T, PCB_D),
    new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.62 }),
  );
  pcb.position.set(PCB_X, PCB_Y + PCB_T / 2, 0);
  const silk = new THREE.Mesh(
    new THREE.PlaneGeometry(PCB_W, PCB_D),
    new THREE.MeshStandardMaterial({ map: moduleSilk(), transparent: true, roughness: 0.8 }),
  );
  silk.rotation.x = -Math.PI / 2;
  silk.position.set(PCB_X, PCB_TOP + 0.01, 0);
  silk.userData.noOutline = true;
  group.add(pcb, silk);

  const base = new THREE.Mesh(new THREE.BoxGeometry(PITCH, HEADER_H, PITCH * BUZZER_PINS.length), mat.blackPlastic());
  base.position.set(0, PCB_TOP + HEADER_H / 2, 0);
  group.add(base);
  const pinGeo = new THREE.BoxGeometry(0.64, HEADER_H + 6, 0.64);
  for (const pin of BUZZER_PINS) {
    const post = new THREE.Mesh(pinGeo, mat.gold());
    post.position.set(0, PCB_TOP + (HEADER_H + 6) / 2, pinZ(pin));
    post.userData.noOutline = true;
    group.add(post);
  }

  // 구동 트랜지스터 (작은 검은 칩)
  const transistor = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.1, 1.6), mat.chip());
  transistor.position.set(7.5, PCB_TOP + 0.55, -4.6);
  transistor.userData.noOutline = true;
  group.add(transistor);

  const can = createBuzzerCan();
  can.position.set(CAN_X, PCB_TOP, 0);
  group.add(can);
  finish(group);

  return {
    group,
    place(slot) {
      group.position.copy(slot);
    },
    socket(pin) {
      group.updateWorldMatrix(true, false);
      return group.localToWorld(new THREE.Vector3(0, PCB_TOP + HEADER_H, pinZ(pin)));
    },
    top() {
      group.updateWorldMatrix(true, false);
      return group.localToWorld(new THREE.Vector3(CAN_X, PCB_TOP + CAN_H, 0));
    },
  };
}

// ───────────────────────── 낱개 능동부저 ─────────────────────────

/** 다리 사이의 거리: 브레드보드 세 칸 */
export const BUZZER_SPAN = PITCH * 3;
/** 몸통이 브레드보드 위로 뜬 높이 */
const LIFT = 1.2;

export interface Buzzer {
  group: THREE.Group;
  /** 윗면 가운데의 월드 좌표 */
  top(): THREE.Vector3;
}

/** 낱개 능동부저(지름 12mm). 다리 두 개가 x축으로 세 칸 떨어져 있고 −x가 + 다리예요. 원점은 두 구멍의 가운데(구멍 윗면)예요. */
export function createBuzzer(): Buzzer {
  const group = new THREE.Group();
  const can = createBuzzerCan();
  can.position.y = LIFT;
  group.add(can);
  const legGeo = new THREE.CylinderGeometry(0.25, 0.25, LIFT + 4, 8);
  for (const x of [-BUZZER_SPAN / 2, BUZZER_SPAN / 2]) {
    const leg = new THREE.Mesh(legGeo, mat.metal());
    leg.position.set(x, (LIFT - 4) / 2, 0);
    group.add(leg);
  }
  finish(group);
  return {
    group,
    top() {
      group.updateWorldMatrix(true, false);
      return group.localToWorld(new THREE.Vector3(0, LIFT + CAN_H, 0));
    },
  };
}

// ───────────────────────── 소리 물결 ─────────────────────────

const RING_COUNT = 3;
/** 물결 하나가 다 퍼지는 시간(ms) */
const RING_MS = 600;
const RING_FROM = CAN_R * 0.9;
const RING_TO = CAN_R * 2.6;

export interface SoundRings {
  group: THREE.Group;
  /** 소리가 나는 동안 물결이 퍼져요. 그치면 퍼지던 물결이 사라져요. */
  tick(dt: number, sounding: boolean): void;
  clear(): void;
}

/** 부저 위로 퍼지는 소리 물결. Stage.overlay에 올리고, 원점을 부저 윗면에 맞춰요. */
export function createSoundRings(): SoundRings {
  const group = new THREE.Group();
  const rings = Array.from({ length: RING_COUNT }, () => {
    const geometry = new THREE.RingGeometry(0.88, 1, 48);
    geometry.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geometry, overlayMaterial('#d9822b', 0));
    mesh.renderOrder = 6;
    mesh.visible = false;
    group.add(mesh);
    return mesh;
  });
  let phase = 0;
  let fade = 0; // 0~1: 소리가 그치면 줄어들어요.

  const draw = () => {
    rings.forEach((ring, i) => {
      const t = (phase / RING_MS + i / RING_COUNT) % 1;
      const r = RING_FROM + (RING_TO - RING_FROM) * t;
      ring.scale.set(r, 1, r);
      ring.position.y = 1 + t * 2;
      (ring.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - t) * fade;
      ring.visible = fade > 0;
    });
  };

  return {
    group,
    tick(dt, sounding) {
      fade = sounding ? 1 : Math.max(0, fade - dt / 120);
      if (sounding || fade > 0) phase = (phase + dt) % RING_MS;
      draw();
    },
    clear() {
      fade = 0;
      phase = 0;
      draw();
    },
  };
}
