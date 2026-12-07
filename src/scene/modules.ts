import * as THREE from 'three';
import { PITCH } from './grid';
import { canvasTexture, mat } from './materials';
import { createLed, type Led } from './parts';
import { finish } from './util';

// ───────────────────────── 신호등 모듈 ─────────────────────────

/** 신호등 모듈의 머리핀. 이 순서로 나란히 서 있어요. */
export type TrafficPin = 'gnd' | 'r' | 'y' | 'g';
const TRAFFIC_PINS: readonly TrafficPin[] = ['gnd', 'r', 'y', 'g'];
const PIN_LABELS: Record<TrafficPin, string> = { gnd: 'GND', r: 'R', y: 'Y', g: 'G' };

export const TRAFFIC_COLORS = { r: '#ff3b30', y: '#ffcc00', g: '#30d158' } as const;

const PCB_W = 48;
const PCB_D = 18;
const PCB_T = 1.6;
/** 바닥에서 기판 아랫면까지 (납땜 자국만큼 떠 있어요) */
const PCB_Y = 0.8;
const PCB_TOP = PCB_Y + PCB_T;
/** 머리핀에서 기판 가운데까지 */
const PCB_X = 20;
const HEADER_H = 2.5;
/** 머리핀에서 각 LED까지. 머리핀 쪽이 신호등의 아래(초록)예요. */
const LIGHT_X = { g: 12, y: 24, r: 36 } as const;

const pinZ = (pin: TrafficPin) => (TRAFFIC_PINS.indexOf(pin) - 1.5) * PITCH;

/** 기판 윗면의 흰 글자와 부품 자리 표시 */
function trafficSilk(): THREE.CanvasTexture {
  return canvasTexture(PCB_W, PCB_D, 16, (g, s) => {
    // 기판 가운데를 원점으로 한 좌표(mm) → 캔버스
    const X = (x: number) => (x - PCB_X + PCB_W / 2) * s;
    const Z = (z: number) => (z + PCB_D / 2) * s;
    g.clearRect(0, 0, PCB_W * s, PCB_D * s);
    g.fillStyle = g.strokeStyle = '#e4e7ea';
    g.lineWidth = 0.22 * s;
    g.textBaseline = 'middle';

    g.font = `600 ${1.75 * s}px ui-monospace, Menlo, monospace`;
    g.textAlign = 'left';
    for (const pin of TRAFFIC_PINS) g.fillText(PIN_LABELS[pin], X(2.6), Z(pinZ(pin)) + 0.1 * s);

    g.textAlign = 'center';
    for (const [name, x] of Object.entries(LIGHT_X)) {
      g.beginPath();
      g.arc(X(x), Z(0), 3.7 * s, 0, Math.PI * 2);
      g.stroke();
      g.fillText(name.toUpperCase(), X(x), Z(6.6));
      // 내장 저항 자리
      g.strokeRect(X(x) - 1.4 * s, Z(-6.4) - 0.95 * s, 2.8 * s, 1.9 * s);
    }
  });
}

export interface TrafficModule {
  group: THREE.Group;
  lights: Record<keyof typeof TRAFFIC_COLORS, Led>;
  /** 머리핀의 가운데가 slot(바닥 위의 점)에 오도록 놓아요. */
  place(slot: THREE.Vector3): void;
  /** 점퍼선을 꽂는 자리(머리핀 받침 윗면)의 월드 좌표 */
  socket(pin: TrafficPin): THREE.Vector3;
}

/**
 * 수업 키트의 신호등 모듈: 빨강, 노랑, 초록 LED와 저항이 한 기판에 있고 머리핀은 GND, R, Y, G예요.
 * 바닥에 눕혀 놓은 모습이고, 원점은 머리핀의 가운데(바닥)예요.
 */
export function createTrafficModule(): TrafficModule {
  const group = new THREE.Group();

  const pcb = new THREE.Mesh(
    new THREE.BoxGeometry(PCB_W, PCB_T, PCB_D),
    new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.62 }),
  );
  pcb.position.set(PCB_X, PCB_Y + PCB_T / 2, 0);
  const silk = new THREE.Mesh(
    new THREE.PlaneGeometry(PCB_W, PCB_D),
    new THREE.MeshStandardMaterial({ map: trafficSilk(), transparent: true, roughness: 0.8 }),
  );
  silk.rotation.x = -Math.PI / 2;
  silk.position.set(PCB_X, PCB_TOP + 0.01, 0);
  silk.userData.noOutline = true;
  group.add(pcb, silk);

  // 머리핀: 검은 받침과 금색 핀 네 개
  const base = new THREE.Mesh(new THREE.BoxGeometry(PITCH, HEADER_H, PITCH * TRAFFIC_PINS.length), mat.blackPlastic());
  base.position.set(0, PCB_TOP + HEADER_H / 2, 0);
  group.add(base);
  const pinGeo = new THREE.BoxGeometry(0.64, HEADER_H + 6, 0.64);
  for (const pin of TRAFFIC_PINS) {
    const post = new THREE.Mesh(pinGeo, mat.gold());
    post.position.set(0, PCB_TOP + (HEADER_H + 6) / 2, pinZ(pin));
    post.userData.noOutline = true;
    group.add(post);
  }

  const lights = {} as TrafficModule['lights'];
  const chipGeo = new THREE.BoxGeometry(2, 0.55, 1.25);
  for (const [name, x] of Object.entries(LIGHT_X) as [keyof typeof LIGHT_X, number][]) {
    const led = createLed(TRAFFIC_COLORS[name]);
    led.group.position.set(x, PCB_TOP, 0);
    lights[name] = led;
    const resistor = new THREE.Mesh(chipGeo, mat.chip());
    resistor.position.set(x, PCB_TOP + 0.275, -6.4);
    resistor.userData.noOutline = true;
    group.add(led.group, resistor);
  }
  finish(group);

  return {
    group,
    lights,
    place(slot) {
      group.position.copy(slot);
    },
    socket(pin) {
      group.updateWorldMatrix(true, false);
      return group.localToWorld(new THREE.Vector3(0, PCB_TOP + HEADER_H, pinZ(pin)));
    },
  };
}
