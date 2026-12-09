import * as THREE from 'three';
import { PITCH } from './grid';
import { canvasTexture, mat } from './materials';
import { createPhotocellHead, createSwitchHead, PHOTOCELL_HEAD_H } from './discrete';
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

// ───────────────────────── 조도센서 모듈 ─────────────────────────

/** 조도센서 모듈의 머리핀. 이 순서로 나란히 서 있어요. */
export type LightSensorPin = 'vcc' | 'gnd' | 'do' | 'ao';
const SENSOR_PINS: readonly LightSensorPin[] = ['vcc', 'gnd', 'do', 'ao'];
const SENSOR_LABELS: Record<LightSensorPin, string> = { vcc: 'VCC', gnd: 'GND', do: 'DO', ao: 'AO' };

const SENSOR_W = 36;
const SENSOR_D = 15;
/** 머리핀에서 기판 가운데까지 */
const SENSOR_X = 14;
/** 머리핀에서 CdS, 반고정 저항, 칩까지 */
const CELL_X = 27;
const TRIMMER_X = 15.5;
const CHIP_X = 8;
const CELL_LIFT = 2.4;

const sensorPinZ = (pin: LightSensorPin) => (SENSOR_PINS.indexOf(pin) - 1.5) * PITCH;

function lightSensorSilk(): THREE.CanvasTexture {
  return canvasTexture(SENSOR_W, SENSOR_D, 16, (g, s) => {
    const X = (x: number) => (x - SENSOR_X + SENSOR_W / 2) * s;
    const Z = (z: number) => (z + SENSOR_D / 2) * s;
    g.clearRect(0, 0, SENSOR_W * s, SENSOR_D * s);
    g.fillStyle = g.strokeStyle = '#e4e7ea';
    g.lineWidth = 0.22 * s;
    g.textBaseline = 'middle';
    g.font = `600 ${1.75 * s}px ui-monospace, Menlo, monospace`;
    g.textAlign = 'left';
    for (const pin of SENSOR_PINS) g.fillText(SENSOR_LABELS[pin], X(2.6), Z(sensorPinZ(pin)) + 0.1 * s);
    // CdS 자리
    g.beginPath();
    g.arc(X(CELL_X), Z(0), 3.6 * s, 0, Math.PI * 2);
    g.stroke();
  });
}

export interface LightSensorModule {
  group: THREE.Group;
  /** 머리핀의 가운데가 slot(바닥 위의 점)에 오도록 놓아요. */
  place(slot: THREE.Vector3): void;
  /** 점퍼선을 꽂는 자리(머리핀 받침 윗면)의 월드 좌표 */
  socket(pin: LightSensorPin): THREE.Vector3;
  /** CdS에서 빛을 받는 윗면 가운데의 월드 좌표 */
  cellTop(): THREE.Vector3;
}

/**
 * 수업 키트의 조도센서 모듈: 끝에 CdS 광센서가 있고 머리핀은 VCC, GND, DO, AO예요.
 * AO는 밝기를 전압으로 내보내고, DO는 파란 반고정 저항으로 정한 기준보다 밝은지 어두운지만 내보내요.
 * 바닥에 눕혀 놓은 모습이고, 원점은 머리핀의 가운데(바닥)예요.
 */
export function createLightSensorModule(): LightSensorModule {
  const group = new THREE.Group();

  const pcb = new THREE.Mesh(
    new THREE.BoxGeometry(SENSOR_W, PCB_T, SENSOR_D),
    new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.62 }),
  );
  pcb.position.set(SENSOR_X, PCB_Y + PCB_T / 2, 0);
  const silk = new THREE.Mesh(
    new THREE.PlaneGeometry(SENSOR_W, SENSOR_D),
    new THREE.MeshStandardMaterial({ map: lightSensorSilk(), transparent: true, roughness: 0.8 }),
  );
  silk.rotation.x = -Math.PI / 2;
  silk.position.set(SENSOR_X, PCB_TOP + 0.01, 0);
  group.add(pcb, silk);

  // 머리핀: 검은 받침과 금색 핀 네 개
  const base = new THREE.Mesh(new THREE.BoxGeometry(PITCH, HEADER_H, PITCH * SENSOR_PINS.length), mat.blackPlastic());
  base.position.set(0, PCB_TOP + HEADER_H / 2, 0);
  group.add(base);
  const pinGeo = new THREE.BoxGeometry(0.64, HEADER_H + 6, 0.64);
  for (const pin of SENSOR_PINS) {
    const post = new THREE.Mesh(pinGeo, mat.gold());
    post.position.set(0, PCB_TOP + (HEADER_H + 6) / 2, sensorPinZ(pin));
    group.add(post);
  }

  // CdS: 짧은 다리 두 개 위에 서 있어요.
  const cell = createPhotocellHead();
  cell.position.set(CELL_X, PCB_TOP + CELL_LIFT, 0);
  group.add(cell);
  const legGeo = new THREE.CylinderGeometry(0.22, 0.22, CELL_LIFT, 8);
  for (const z of [-PITCH / 2, PITCH / 2]) {
    const leg = new THREE.Mesh(legGeo, mat.metal());
    leg.position.set(CELL_X, PCB_TOP + CELL_LIFT / 2, z);
    group.add(leg);
  }

  // DO의 기준을 정하는 파란 반고정 저항과 비교기 칩
  const trimmer = new THREE.Mesh(new THREE.BoxGeometry(6.6, 4.6, 6.6), mat.trimmerBlue());
  trimmer.position.set(TRIMMER_X, PCB_TOP + 2.3, 0);
  const screw = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.5, 20), mat.gold());
  screw.position.set(TRIMMER_X, PCB_TOP + 4.6 + 0.25, 0);
  const slot = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.2, 0.45), mat.chip());
  slot.position.set(TRIMMER_X, PCB_TOP + 5.15, 0);
  const chip = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.4, 3.6), mat.chip());
  chip.position.set(CHIP_X, PCB_TOP + 0.7, 0);
  group.add(trimmer, screw, slot, chip);
  finish(group);

  return {
    group,
    place(at) {
      group.position.copy(at);
    },
    socket(pin) {
      group.updateWorldMatrix(true, false);
      return group.localToWorld(new THREE.Vector3(0, PCB_TOP + HEADER_H, sensorPinZ(pin)));
    },
    cellTop() {
      group.updateWorldMatrix(true, false);
      return group.localToWorld(new THREE.Vector3(CELL_X, PCB_TOP + CELL_LIFT + PHOTOCELL_HEAD_H, 0));
    },
  };
}

// ───────────────────────── 버튼 모듈 ─────────────────────────

/** 버튼 모듈의 머리핀. 이 순서로 나란히 서 있어요. */
export type ButtonPin = 's' | 'vcc' | 'gnd';
const BUTTON_PINS: readonly ButtonPin[] = ['s', 'vcc', 'gnd'];
const BUTTON_LABELS: Record<ButtonPin, string> = { s: 'S', vcc: 'VCC', gnd: 'GND' };

const BUTTON_W = 30;
const BUTTON_D = 15;
/** 기판의 가운데 (머리핀에서 x축으로) */
const BUTTON_X = 11;
const SWITCH_X = 17;
const SWITCH_SIZE = 12;

const buttonPinZ = (pin: ButtonPin) => (BUTTON_PINS.indexOf(pin) - 1) * PITCH;

function buttonSilk(): THREE.CanvasTexture {
  return canvasTexture(BUTTON_W, BUTTON_D, 16, (g, s) => {
    const X = (x: number) => (x - BUTTON_X + BUTTON_W / 2) * s;
    const Z = (z: number) => (z + BUTTON_D / 2) * s;
    g.clearRect(0, 0, BUTTON_W * s, BUTTON_D * s);
    g.fillStyle = g.strokeStyle = '#e4e7ea';
    g.lineWidth = 0.22 * s;
    g.textBaseline = 'middle';
    g.font = `600 ${1.75 * s}px ui-monospace, Menlo, monospace`;
    g.textAlign = 'left';
    for (const pin of BUTTON_PINS) g.fillText(BUTTON_LABELS[pin], X(2.6), Z(buttonPinZ(pin)) + 0.1 * s);
    // 스위치 자리
    const half = SWITCH_SIZE / 2 + 0.6;
    g.strokeRect(X(SWITCH_X - half), Z(-half), half * 2 * s, half * 2 * s);
  });
}

export interface ButtonModule {
  group: THREE.Group;
  /** 누를 수 있는 스위치 (몸통과 누름쇠) */
  button: THREE.Object3D;
  /** 머리핀의 가운데가 slot(바닥 위의 점)에 오도록 놓아요. */
  place(slot: THREE.Vector3): void;
  /** 점퍼선을 꽂는 자리(머리핀 받침 윗면)의 월드 좌표 */
  socket(pin: ButtonPin): THREE.Vector3;
  /** 누름쇠를 누르거나 떼요. */
  setPressed(pressed: boolean): void;
}

/**
 * 버튼 모듈: 택트 스위치와 저항이 기판에 붙어 있고 머리핀이 S, VCC, GND 세 개예요.
 * 누르면 S에서 HIGH(5V)가, 떼면 LOW(0V)가 나와요.
 */
export function createButtonModule(): ButtonModule {
  const group = new THREE.Group();

  const pcb = new THREE.Mesh(
    new THREE.BoxGeometry(BUTTON_W, PCB_T, BUTTON_D),
    new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.62 }),
  );
  pcb.position.set(BUTTON_X, PCB_Y + PCB_T / 2, 0);
  const silk = new THREE.Mesh(
    new THREE.PlaneGeometry(BUTTON_W, BUTTON_D),
    new THREE.MeshStandardMaterial({ map: buttonSilk(), transparent: true, roughness: 0.8 }),
  );
  silk.rotation.x = -Math.PI / 2;
  silk.position.set(BUTTON_X, PCB_TOP + 0.01, 0);
  silk.userData.noOutline = true;
  group.add(pcb, silk);

  // 머리핀: 검은 받침과 금색 핀 세 개
  const base = new THREE.Mesh(new THREE.BoxGeometry(PITCH, HEADER_H, PITCH * BUTTON_PINS.length), mat.blackPlastic());
  base.position.set(0, PCB_TOP + HEADER_H / 2, 0);
  group.add(base);
  const pinGeo = new THREE.BoxGeometry(0.64, HEADER_H + 6, 0.64);
  for (const pin of BUTTON_PINS) {
    const post = new THREE.Mesh(pinGeo, mat.gold());
    post.position.set(0, PCB_TOP + (HEADER_H + 6) / 2, buttonPinZ(pin));
    post.userData.noOutline = true;
    group.add(post);
  }

  // 풀다운 저항 (칩 저항)
  const resistor = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.55, 2), mat.chip());
  resistor.position.set(8.4, PCB_TOP + 0.275, 5.4);
  resistor.userData.noOutline = true;
  group.add(resistor);

  const head = createSwitchHead(SWITCH_SIZE);
  head.group.position.set(SWITCH_X, PCB_TOP, 0);
  group.add(head.group);
  finish(group);

  return {
    group,
    button: head.group,
    place(slot) {
      group.position.copy(slot);
    },
    socket(pin) {
      group.updateWorldMatrix(true, false);
      return group.localToWorld(new THREE.Vector3(0, PCB_TOP + HEADER_H, buttonPinZ(pin)));
    },
    setPressed: head.setPressed,
  };
}
