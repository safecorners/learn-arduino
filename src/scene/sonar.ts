import * as THREE from 'three';
import { createTextSprite, keepReadable, overlayMaterial } from './callout';
import { PITCH } from './grid';
import { canvasTexture, mat } from './materials';
import { finish } from './util';

// ───────────────────────── 초음파 센서 HC-SR04 ─────────────────────────

/** 초음파 센서의 핀. 앞에서 볼 때 왼쪽부터 이 순서예요. */
export type SonarPin = 'vcc' | 'trig' | 'echo' | 'gnd';
export const SONAR_PINS: readonly SonarPin[] = ['vcc', 'trig', 'echo', 'gnd'];
const SONAR_LABELS: Record<SonarPin, string> = { vcc: 'Vcc', trig: 'Trig', echo: 'Echo', gnd: 'Gnd' };

const BOARD_W = 45;
const BOARD_H = 20;
const BOARD_T = 1.6;
/** 핀 받침(검은 플라스틱)의 높이 */
const SPACER_H = 2.5;
/** 핀이 받침 아래로 나온 길이 */
const PIN_LEN = 6;
/** 송신기(T)와 수신기(R)의 가운데가 기판 가운데에서 떨어진 거리 */
const CAN_X = 13;
const CAN_R = 8;
const CAN_LEN = 12;
/** 받침 아랫면에서 송수신기의 가운데까지의 높이 */
const CAN_Y = SPACER_H + BOARD_H / 2;
/** 모듈 보기에서 센서를 세우는 높이: 핀 받침 아랫면. 아래로 꽂은 점퍼선 커넥터가 들어갈 만큼 띄워요. */
export const STAND_LIFT = 22;

const pinX = (pin: SonarPin) => (SONAR_PINS.indexOf(pin) - 1.5) * PITCH;

/** 기판 앞면의 흰 글자: 핀 이름, T와 R */
function sonarSilk(): THREE.CanvasTexture {
  return canvasTexture(BOARD_W, BOARD_H, 16, (g, s) => {
    const X = (x: number) => (x + BOARD_W / 2) * s;
    const Y = (y: number) => (BOARD_H - y) * s; // 기판 아래가 0
    g.clearRect(0, 0, BOARD_W * s, BOARD_H * s);
    g.fillStyle = '#e8eef4';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `600 ${1.45 * s}px ui-monospace, Menlo, monospace`;
    for (const pin of SONAR_PINS) g.fillText(SONAR_LABELS[pin], X(pinX(pin)), Y(1.6));
    g.font = `700 ${2 * s}px ui-sans-serif, system-ui, sans-serif`;
    g.fillText('T', X(-CAN_X - CAN_R - 1.6), Y(BOARD_H / 2));
    g.fillText('R', X(CAN_X + CAN_R + 1.6), Y(BOARD_H / 2));
    g.font = `600 ${1.5 * s}px ui-monospace, Menlo, monospace`;
    g.fillText('HC-SR04', X(0), Y(BOARD_H - 2));
  });
}

/** 송수신기 앞면의 쇠 그물 */
function meshFace(): THREE.CanvasTexture {
  const size = CAN_R * 2;
  return canvasTexture(size, size, 24, (g, s) => {
    const c = (size / 2) * s;
    g.fillStyle = '#9aa3ad';
    g.beginPath();
    g.arc(c, c, CAN_R * s, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#6d7680';
    g.lineWidth = 0.18 * s;
    for (let i = -CAN_R; i <= CAN_R; i += 0.9) {
      g.beginPath();
      g.moveTo(c + i * s, 0);
      g.lineTo(c + i * s, size * s);
      g.moveTo(0, c + i * s);
      g.lineTo(size * s, c + i * s);
      g.stroke();
    }
    g.globalCompositeOperation = 'destination-in';
    g.beginPath();
    g.arc(c, c, (CAN_R - 0.9) * s, 0, Math.PI * 2);
    g.fill();
  });
}

export interface SonarModule {
  group: THREE.Group;
  /** 점퍼선 커넥터가 꽂히는 자리: 핀 받침 아랫면, 핀의 자리(월드 좌표). 커넥터는 아래로 서요. */
  socket(pin: SonarPin): THREE.Vector3;
  /** 송신기(T) 앞면 가운데의 월드 좌표 */
  emitter(): THREE.Vector3;
  /** 수신기(R) 앞면 가운데의 월드 좌표 */
  receiver(): THREE.Vector3;
}

/**
 * 초음파 센서 HC-SR04. 앞(+z)을 보고 서 있고, 앞에서 볼 때 왼쪽이 송신기(T), 오른쪽이 수신기(R)예요.
 * 핀 네 개(Vcc, Trig, Echo, Gnd)는 기판 아래로 나와 있어요.
 * 원점은 가운데 두 핀 사이의 아래쪽(핀 받침 아랫면에서 lift만큼 아래)이에요.
 * lift 0: 핀을 브레드보드에 꽂은 모습. STAND_LIFT: 투명한 받침에 세우고 아래에서 점퍼선을 꽂은 모습.
 */
export function createSonarModule(lift = 0): SonarModule {
  const group = new THREE.Group();

  const pcb = new THREE.Mesh(
    new THREE.BoxGeometry(BOARD_W, BOARD_H, BOARD_T),
    new THREE.MeshStandardMaterial({ color: 0x1f5fa8, roughness: 0.6 }),
  );
  pcb.position.set(0, lift + SPACER_H + BOARD_H / 2, 0);
  const silk = new THREE.Mesh(
    new THREE.PlaneGeometry(BOARD_W, BOARD_H),
    new THREE.MeshStandardMaterial({ map: sonarSilk(), transparent: true, roughness: 0.8 }),
  );
  silk.position.set(0, pcb.position.y, BOARD_T / 2 + 0.01);
  silk.userData.noOutline = true;
  group.add(pcb, silk);

  // 송신기와 수신기: 은색 원통과 앞면의 쇠 그물
  const canGeo = new THREE.CylinderGeometry(CAN_R, CAN_R, CAN_LEN, 40, 1, true);
  canGeo.rotateX(Math.PI / 2);
  const faceMat = new THREE.MeshStandardMaterial({ map: meshFace(), roughness: 0.7, metalness: 0.4 });
  for (const x of [-CAN_X, CAN_X]) {
    const can = new THREE.Mesh(canGeo, mat.metal());
    can.position.set(x, lift + CAN_Y, BOARD_T / 2 + CAN_LEN / 2);
    const face = new THREE.Mesh(new THREE.CircleGeometry(CAN_R, 40), faceMat);
    face.position.set(x, lift + CAN_Y, BOARD_T / 2 + CAN_LEN);
    face.userData.noOutline = true;
    group.add(can, face);
  }
  // 가운데 위의 수정 진동자
  const crystal = new THREE.Mesh(new THREE.CapsuleGeometry(1.6, 6, 4, 12), mat.steel());
  crystal.rotation.z = Math.PI / 2;
  crystal.position.set(0, lift + SPACER_H + BOARD_H - 4, BOARD_T / 2 + 1.6);
  group.add(crystal);

  // 핀 받침과 핀
  const spacer = new THREE.Mesh(new THREE.BoxGeometry(PITCH * 4, SPACER_H, PITCH), mat.blackPlastic());
  spacer.position.set(0, lift + SPACER_H / 2, 0);
  group.add(spacer);
  const pinGeo = new THREE.BoxGeometry(0.64, PIN_LEN + SPACER_H + 2, 0.64);
  for (const pin of SONAR_PINS) {
    const post = new THREE.Mesh(pinGeo, mat.gold());
    post.position.set(pinX(pin), lift + (SPACER_H + 2 - PIN_LEN) / 2, 0);
    post.userData.noOutline = true;
    group.add(post);
  }

  if (lift > 0) group.add(createStand(lift));
  finish(group);

  const world = (x: number, y: number, z: number) => {
    group.updateWorldMatrix(true, false);
    return group.localToWorld(new THREE.Vector3(x, y, z));
  };
  return {
    group,
    socket: (pin) => world(pinX(pin), lift, 0),
    emitter: () => world(-CAN_X, lift + CAN_Y, BOARD_T / 2 + CAN_LEN),
    receiver: () => world(CAN_X, lift + CAN_Y, BOARD_T / 2 + CAN_LEN),
  };
}

/** 센서를 세우는 투명한 받침: 기판 뒤를 받치는 판과 바닥에 놓이는 발 */
function createStand(lift: number): THREE.Group {
  const stand = new THREE.Group();
  const acrylic = new THREE.MeshPhysicalMaterial({
    color: 0xdfeff5,
    transparent: true,
    opacity: 0.38,
    roughness: 0.15,
    transmission: 0,
  });
  const height = lift + SPACER_H + BOARD_H - 2;
  const back = new THREE.Mesh(new THREE.BoxGeometry(BOARD_W + 4, height, 2), acrylic);
  back.position.set(0, height / 2, -BOARD_T / 2 - 1);
  const foot = new THREE.Mesh(new THREE.BoxGeometry(BOARD_W + 4, 2, 16), acrylic);
  foot.position.set(0, 1, -BOARD_T / 2 - 9);
  // 기판을 잡는 집게
  const clip = new THREE.Mesh(new THREE.BoxGeometry(BOARD_W + 4, 2.5, 3.6), acrylic);
  clip.position.set(0, lift + SPACER_H + BOARD_H - 1, -0.2);
  stand.add(back, foot, clip);
  return stand;
}

// ───────────────────────── 자와 책 ─────────────────────────

/** 자를 줄여 그린 비율: 실제 1cm를 화면의 몇 mm로 그리는지. 1/5 축척이에요. */
export const RULER_SCALE = 2;
/** 책(폭 30)이 한가운데 올라서고, 오른쪽 띠에 숫자가 보이는 폭 */
const RULER_W = 46;
/** 숫자를 적는 오른쪽 띠의 가운데 (자 가운데에서) */
const LABEL_X = 19;
const RULER_T = 0.8;

/** 센서 앞에 놓는 자. 원점은 0cm 눈금(센서 앞면 아래)이고 +z로 lengthCm까지 뻗어요. */
export function createRuler(lengthCm: number): THREE.Group {
  const group = new THREE.Group();
  const length = lengthCm * RULER_SCALE + 6;
  const face = canvasTexture(RULER_W, length, 20, (g, s) => {
    g.fillStyle = '#f1dfae';
    g.fillRect(0, 0, RULER_W * s, length * s);
    g.fillStyle = g.strokeStyle = '#3a2f22';
    g.lineWidth = 0.16 * s;
    g.textBaseline = 'middle';
    g.font = `600 ${2.1 * s}px ui-sans-serif, system-ui, sans-serif`;
    g.textAlign = 'left';
    for (let cm = 0; cm <= lengthCm; cm++) {
      const y = (cm * RULER_SCALE + 1) * s; // 캔버스 위쪽이 0cm (센서 쪽)
      const tick = cm % 10 === 0 ? 4.2 : cm % 5 === 0 ? 3 : 1.8;
      // 양쪽 가장자리의 눈금
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(tick * s, y);
      g.moveTo(RULER_W * s, y);
      g.lineTo((RULER_W - tick) * s, y);
      g.stroke();
      // 10cm마다는 가로질러 흐린 선을 그어, 책 앞면이 어느 눈금에 닿았는지 보여요.
      if (cm % 10 === 0) {
        g.save();
        g.globalAlpha = 0.35;
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(RULER_W * s, y);
        g.stroke();
        g.restore();
      }
    }
    g.font = `500 ${1.7 * s}px ui-sans-serif, system-ui, sans-serif`;
    g.fillText('cm · 1/5', 5 * s, (lengthCm * RULER_SCALE + 4) * s);
  });
  const ruler = new THREE.Mesh(
    new THREE.BoxGeometry(RULER_W, RULER_T, length),
    [mat.flat('#e4cf98'), mat.flat('#e4cf98'), new THREE.MeshStandardMaterial({ map: face, roughness: 0.8 }), mat.flat('#e4cf98'), mat.flat('#e4cf98'), mat.flat('#e4cf98')],
  );
  // 자의 가운데 줄이 센서가 보는 방향이에요. 책은 그 위에 서요.
  ruler.position.set(0, RULER_T / 2, length / 2 - 1);
  group.add(ruler);
  finish(group);
  return group;
}

/**
 * 자의 10cm마다 숫자. 자와 같은 자리에 놓고 Stage.overlay에 넣어요.
 * 멀리서 볼 때도 읽을 수 있는 크기를 지켜요.
 */
export function createRulerLabels(lengthCm: number): THREE.Group {
  const group = new THREE.Group();
  for (let cm = 10; cm <= lengthCm; cm += 10) {
    const label = createTextSprite(String(cm), 3.4, '#3a2f22');
    label.position.set(LABEL_X, RULER_T + 0.4, cm * RULER_SCALE + 1);
    label.renderOrder = 2;
    keepReadable(label, 15);
    group.add(label);
  }
  return group;
}

const BOOK = { w: 30, h: 38, t: 7 };

/** 센서가 거리를 재는 책. 원점은 센서를 보는 앞면의 아래쪽 가운데예요. */
export function createBook(): THREE.Group {
  const group = new THREE.Group();
  const cover = new THREE.Mesh(new THREE.BoxGeometry(BOOK.w, BOOK.h, BOOK.t), mat.flat('#b5523b'));
  cover.position.set(0, BOOK.h / 2, BOOK.t / 2);
  const pages = new THREE.Mesh(new THREE.BoxGeometry(BOOK.w - 2, BOOK.h - 2.4, BOOK.t - 1.4), mat.ivory());
  pages.position.set(1.2, BOOK.h / 2, BOOK.t / 2);
  const band = new THREE.Mesh(new THREE.BoxGeometry(BOOK.w + 0.2, 5, BOOK.t + 0.2), mat.flat('#e9c46a'));
  band.position.set(0, BOOK.h * 0.72, BOOK.t / 2);
  group.add(cover, pages, band);
  finish(group);
  return group;
}

// ───────────────────────── 초음파 ─────────────────────────

/** 화면에서 초음파가 움직이는 빠르기(mm/ms). 실제보다 아주 느려요: 실제 30cm는 1.7ms에 갔다 와요. */
const WAVE_SPEED = 0.6;
/** 물결 한 줄의 각도(라디안): 정면에서 양쪽으로 */
const WAVE_SPREAD = 0.55;
const WAVE_COLOR = '#2a8fd6';
const ECHO_COLOR = '#d9822b';

interface Wave {
  mesh: THREE.Mesh;
  /** 물결이 나온 곳 (원의 가운데) */
  from: THREE.Vector3;
  /** 가는 방향 (+z 또는 −z) */
  dir: 1 | -1;
  travelled: number;
  /** 이만큼 가면 사라져요 (mm). */
  reach: number;
  /** 다 가면 할 일 (메아리를 보내요) */
  onArrive?(): void;
}

export interface SonarWaves {
  group: THREE.Group;
  /**
   * 한 번 재요. reach: 송신기 앞면에서 반사되는 곳까지의 거리(mm). null이면 돌아오는 것이 없어요.
   * free: 반사되는 것이 없을 때 물결이 사라지는 거리(mm)
   */
  ping(reach: number | null, free: number): void;
  tick(dt: number): void;
  clear(): void;
}

/**
 * 송신기에서 나가 책까지 갔다가 수신기로 돌아오는 초음파 물결. Stage.overlay에 올려요.
 * emitter/receiver: 송신기와 수신기 앞면의 월드 좌표. 물결은 +z로 나가요.
 */
export function createSonarWaves(emitter: THREE.Vector3, receiver: THREE.Vector3): SonarWaves {
  const group = new THREE.Group();
  const waves: Wave[] = [];
  const out = overlayMaterial(WAVE_COLOR, 0.8);
  const back = overlayMaterial(ECHO_COLOR, 0.8);

  function spawn(from: THREE.Vector3, dir: 1 | -1, reach: number, material: THREE.Material, onArrive?: () => void) {
    // 두께가 있는 호: 가운데가 from, +z(또는 −z)를 보는 부채꼴의 테두리
    const geometry = new THREE.RingGeometry(0.92, 1, 32, 1, Math.PI / 2 - WAVE_SPREAD, WAVE_SPREAD * 2);
    geometry.rotateX(-Math.PI / 2); // 바닥과 나란하게: 링의 +y가 −z가 돼요.
    if (dir > 0) geometry.rotateY(Math.PI);
    const mesh = new THREE.Mesh(geometry, material.clone());
    mesh.renderOrder = 6;
    mesh.position.copy(from);
    group.add(mesh);
    waves.push({ mesh, from: from.clone(), dir, travelled: 0, reach, onArrive });
  }

  function remove(wave: Wave) {
    group.remove(wave.mesh);
    wave.mesh.geometry.dispose();
    (wave.mesh.material as THREE.Material).dispose();
  }

  return {
    group,
    ping(reach, free) {
      // 너무 많이 쌓이면 오래된 것부터 지워요 (재는 간격이 짧을 때).
      while (waves.length > 12) remove(waves.shift()!);
      const hit = reach ?? free;
      spawn(emitter, 1, hit, out, () => {
        if (reach === null) return;
        // 책에서 반사되어 수신기 쪽으로 돌아와요.
        const wall = new THREE.Vector3((emitter.x + receiver.x) / 2, emitter.y, emitter.z + reach);
        spawn(wall, -1, reach, back);
      });
    },
    tick(dt) {
      for (const wave of [...waves]) {
        wave.travelled += WAVE_SPEED * dt;
        const r = Math.max(1, wave.travelled);
        wave.mesh.scale.set(r, 1, r);
        const left = 1 - wave.travelled / wave.reach;
        (wave.mesh.material as THREE.MeshBasicMaterial).opacity = 0.25 + 0.6 * Math.max(0, left);
        if (wave.travelled >= wave.reach) {
          waves.splice(waves.indexOf(wave), 1);
          remove(wave);
          wave.onArrive?.();
        }
      }
    },
    clear() {
      for (const wave of waves.splice(0)) remove(wave);
    },
  };
}
