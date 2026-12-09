import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { ACCENT, createBadge, createTextSprite, keepReadable, overlayMaterial } from './callout';
import { canvasTexture, mat } from './materials';
import { wireTube } from './parts';
import { finish } from './util';

/** 서보 전선 색: 갈색 = GND, 빨강 = 5V, 주황 = 신호 */
export const SERVO_WIRES = {
  gnd: { color: '#7a4a2a', name: '갈색' },
  vcc: { color: '#d8372b', name: '빨강' },
  sig: { color: '#f08a24', name: '주황' },
} as const;
export type ServoWire = keyof typeof SERVO_WIRES;

// 9g 마이크로 서보의 대략적인 치수(mm). 원점은 축 중심의 바닥이고, 몸통은 +x로 길어요.
const BODY = { length: 22.5, width: 12.2, height: 22.5 };
const NEAR = -6; // 몸통의 축 쪽 끝. 전선이 여기서 나와요.
const FAR = NEAR + BODY.length;
const MID = (NEAR + FAR) / 2;
const FLANGE_Y = 15.6; // 고정 날개 아랫면
const TURRET_H = 4.4; // 기어 덮개
const HORN_Y = BODY.height + TURRET_H + 0.8; // 혼(팔) 아랫면
const HORN_H = 4.1;
const ARM = 19.5; // 축에서 혼 끝까지
const TIP_R = 1.9;
const TIP_X = ARM - TIP_R;
const HUB_R = 3.2;

// 커넥터: 3핀, 2.54mm 간격. 신호선이 보드의 디지털 핀 쪽(-z)에 오도록 놓아요.
const SLOT: Record<ServoWire, number> = { sig: -1, vcc: 0, gnd: 1 };
const ORDER: ServoWire[] = ['sig', 'vcc', 'gnd'];
const PITCH = 2.54;
const CONNECTOR_X = NEAR - 24; // 커넥터에서 서보를 보는 면
const CONNECTOR_L = 14;
const PLUG_L = 13; // 커넥터에 눕혀 꽂은 점퍼선 끝
const PLUG_X = CONNECTOR_X - CONNECTOR_L - 0.3;
const TAIL_X = PLUG_X - PLUG_L - 2.4;
const WIRE_Y = PITCH / 2;

export interface Servo {
  group: THREE.Group;
  /** 몸통과 혼 (리본선과 커넥터는 빼요). 설명 카드의 점과 고른 테두리가 여기에 붙어요. */
  shell: THREE.Group;
  /** 혼(팔)을 0~180°로 돌려요. 0°는 +x, 90°는 -z, 180°는 -x 방향이에요. */
  setAngle(deg: number): void;
  /** 스티커가 붙은 앞면의 가운데 (월드 좌표). 팔이 지나가지 않는 곳이에요. */
  face(): THREE.Vector3;
  /** 혼 윗면에서 축이 지나는 점 (월드 좌표) */
  hubTop(): THREE.Vector3;
  /** 커넥터에 눕혀 꽂은 점퍼선에서 전선이 나오는 점 (월드 좌표) */
  tail(wire: ServoWire): THREE.Vector3;
  /** 커넥터의 구멍 (월드 좌표). 점퍼선 끝을 따로 그릴 때 여기에 -x 방향으로 꽂아요. */
  socket(wire: ServoWire): THREE.Vector3;
  /** 신호가 점퍼선 끝에서 커넥터와 리본선을 지나 몸통까지 가는 길 (월드 좌표) */
  signalRoute(): THREE.Vector3[];
}

/** 고정 날개: 둥근 직사각형에 나사 구멍 두 개 */
function flangeGeometry(): THREE.BufferGeometry {
  const x0 = NEAR - 4.9;
  const x1 = FAR + 4.9;
  const hw = BODY.width / 2;
  const r = 1.4;
  const s = new THREE.Shape();
  s.moveTo(x0 + r, -hw);
  s.lineTo(x1 - r, -hw);
  s.absarc(x1 - r, -hw + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x1, hw - r);
  s.absarc(x1 - r, hw - r, r, 0, Math.PI / 2, false);
  s.lineTo(x0 + r, hw);
  s.absarc(x0 + r, hw - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x0, -hw + r);
  s.absarc(x0 + r, -hw + r, r, Math.PI, Math.PI * 1.5, false);
  for (const x of [x0 + 2.45, x1 - 2.45]) {
    const hole = new THREE.Path();
    hole.absarc(x, 0, 1.15, 0, Math.PI * 2, true);
    s.holes.push(hole);
  }
  return new THREE.ExtrudeGeometry(s, { depth: 2.4, bevelEnabled: false, curveSegments: 10 }).rotateX(-Math.PI / 2);
}

/** 혼의 x 위치에서 반쪽 너비: 축에서 끝으로 갈수록 좁아져요. */
const armHalfWidth = (x: number) => HUB_R - (HUB_R - TIP_R) * (x / TIP_X);

/** 혼의 팔. from > 0이면 끝부분만 만들어요 (색 표시용, grow만큼 살짝 크게). */
function armGeometry(thickness: number, from = 0, grow = 0): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const h0 = armHalfWidth(from) + grow;
  s.moveTo(from, h0);
  s.lineTo(TIP_X, TIP_R + grow);
  s.absarc(TIP_X, 0, TIP_R + grow, Math.PI / 2, -Math.PI / 2, true);
  s.lineTo(from, -h0);
  if (from === 0) {
    s.absarc(0, 0, HUB_R, -Math.PI / 2, Math.PI / 2, true);
    for (const x of [6.5, 9.5, 12.5]) {
      const hole = new THREE.Path();
      hole.absarc(x, 0, 0.55, 0, Math.PI * 2, true);
      s.holes.push(hole);
    }
  } else {
    s.closePath();
  }
  return new THREE.ExtrudeGeometry(s, { depth: thickness, bevelEnabled: false, curveSegments: 12 }).rotateX(-Math.PI / 2);
}

function sticker(): THREE.Mesh {
  const w = 15;
  const h = 8.4;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({
      map: canvasTexture(w, h, 24, (c, s) => {
        c.fillStyle = '#f6f8fb';
        c.beginPath();
        c.roundRect(0, 0, w * s, h * s, 0.9 * s);
        c.fill();
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = '#1d2a44';
        c.font = `800 ${2.05 * s}px system-ui, sans-serif`;
        c.fillText('MICRO SERVO', (w / 2) * s, 3.1 * s, (w - 1.6) * s);
        c.fillStyle = '#5a6884';
        c.font = `600 ${1.5 * s}px system-ui, sans-serif`;
        c.fillText('9g · 0–180°', (w / 2) * s, 5.9 * s);
      }),
      roughness: 0.6,
    }),
  );
  mesh.position.set(MID, 10.3, BODY.width / 2 + 0.03);
  return mesh;
}

/**
 * 9g 마이크로 서보(SG90 계열). 전선 세 가닥이 3핀 커넥터로 이어지고,
 * 커넥터 반대쪽에는 보드로 갈 점퍼선 세 개가 눕혀 꽂혀 있어요.
 * plugs가 false이면 점퍼선 끝은 그리지 않아요 (회로 계층이 점퍼선을 통째로 그릴 때).
 */
export function createServo({ plugs = true }: { plugs?: boolean } = {}): Servo {
  const group = new THREE.Group();
  // 몸통과 혼만 담아요. 리본선과 커넥터는 group에 따로 있어요.
  const shell = new THREE.Group();
  group.add(shell);
  const blue = mat.servoBlue();
  const { length, width, height } = BODY;

  // 몸통: 실제 케이스처럼 세 조각이라 이음매에 선이 생겨요.
  const sections: [number, number][] = [
    [0, 5],
    [5, FLANGE_Y],
    [FLANGE_Y, height],
  ];
  for (const [y0, y1] of sections) {
    const part = new THREE.Mesh(new RoundedBoxGeometry(length, y1 - y0, width, 2, 0.6), blue);
    part.position.set(MID, (y0 + y1) / 2, 0);
    shell.add(part);
  }
  const flange = new THREE.Mesh(flangeGeometry(), blue);
  flange.position.y = FLANGE_Y;
  const turret = new THREE.Mesh(new THREE.CylinderGeometry(5.9, 5.9, TURRET_H, 40), blue);
  turret.position.y = height + TURRET_H / 2;
  const idler = new THREE.Mesh(new THREE.CylinderGeometry(2.9, 2.9, TURRET_H, 28), blue);
  idler.position.set(7.4, height + TURRET_H / 2, 0);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 2.4, 24), mat.white());
  shaft.position.y = height + TURRET_H + 1.2;
  const relief = new THREE.Mesh(new RoundedBoxGeometry(1.4, 2.2, 4.6, 2, 0.3), mat.blackPlastic());
  relief.position.set(NEAR - 0.4, 3.2, 0);
  shell.add(flange, turret, idler, shaft, relief, sticker());

  // 혼: 축에 끼우는 흰 팔. 끝의 주황 표시로 각도를 읽기 쉬워요.
  const horn = new THREE.Group();
  horn.position.y = HORN_Y;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, HORN_H, 32), mat.white());
  hub.position.y = HORN_H / 2;
  const arm = new THREE.Mesh(armGeometry(1.5), mat.white());
  arm.position.y = HORN_H - 1.5;
  const tip = new THREE.Mesh(armGeometry(1.8, 13.6, 0.12), mat.flat(ACCENT));
  tip.position.y = HORN_H - 1.65;
  const screw = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.6, 20), mat.steel());
  screw.position.y = HORN_H + 0.3;
  horn.add(hub, arm, tip, screw);
  for (const turn of [0, Math.PI / 2]) {
    const slot = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 0.45), mat.chip());
    slot.position.y = HORN_H + 0.6;
    slot.rotation.y = turn;
    horn.add(slot);
  }
  shell.add(horn);

  // 리본선: 몸통에서 나와 바닥을 따라 커넥터로 들어가요. 커넥터 앞에서 핀 간격만큼 벌어져요.
  const ribbon = {} as Record<ServoWire, THREE.Vector3[]>;
  for (const key of ORDER) {
    const z0 = SLOT[key] * 1.3;
    const z1 = SLOT[key] * PITCH;
    ribbon[key] = [
      new THREE.Vector3(NEAR + 0.8, 3.2, z0),
      new THREE.Vector3(NEAR - 3.5, 3.0, z0),
      new THREE.Vector3(NEAR - 8.5, 1.35, z0),
      new THREE.Vector3(NEAR - 13.5, 0.75, z0),
      new THREE.Vector3(NEAR - 18.5, 0.85, (z0 + z1) / 2),
      new THREE.Vector3(CONNECTOR_X + 1.8, WIRE_Y, z1),
      new THREE.Vector3(CONNECTOR_X - 0.8, WIRE_Y, z1),
    ];
    group.add(wireTube(ribbon[key], SERVO_WIRES[key].color, 0.6).mesh);
  }

  // 3핀 커넥터(암)와, 반대쪽에 눕혀 꽂은 점퍼선 끝(수)
  const connector = new THREE.Mesh(new RoundedBoxGeometry(CONNECTOR_L, PITCH, PITCH * 3, 2, 0.3), mat.blackPlastic());
  connector.position.set(CONNECTOR_X - CONNECTOR_L / 2, WIRE_Y, 0);
  group.add(connector);
  for (const key of ORDER) {
    const z = SLOT[key] * PITCH;
    const contact = new THREE.Mesh(new THREE.BoxGeometry(2, 0.1, 1.2), mat.metal());
    contact.position.set(CONNECTOR_X - CONNECTOR_L + 3, PITCH + 0.02, z);
    group.add(contact);
    if (!plugs) continue;
    const plug = new THREE.Mesh(new RoundedBoxGeometry(PLUG_L, 2.5, 2.5, 2, 0.35), mat.blackPlastic());
    plug.position.set(PLUG_X - PLUG_L / 2, WIRE_Y, z);
    const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.1, 2.4, 16), mat.wire(SERVO_WIRES[key].color));
    boot.rotation.z = Math.PI / 2; // 좁은 쪽이 전선 쪽(-x)을 봐요.
    boot.position.set(PLUG_X - PLUG_L - 1.2, WIRE_Y, z);
    group.add(plug, boot);
  }
  finish(group);

  const world = (p: THREE.Vector3) => group.localToWorld(p.clone());
  return {
    group,
    shell,
    setAngle(deg) {
      horn.rotation.y = THREE.MathUtils.degToRad(deg);
    },
    hubTop: () => world(new THREE.Vector3(0, HORN_Y + HORN_H, 0)),
    face: () => world(new THREE.Vector3(MID, BODY.height * 0.55, BODY.width / 2)),
    tail: (wire) => world(new THREE.Vector3(TAIL_X, WIRE_Y, SLOT[wire] * PITCH)),
    socket: (wire) => world(new THREE.Vector3(PLUG_X + 0.3, WIRE_Y, SLOT[wire] * PITCH)),
    signalRoute: () => [new THREE.Vector3(TAIL_X, WIRE_Y, SLOT.sig * PITCH), ...[...ribbon.sig].reverse()].map(world),
  };
}

// ───────────────────────── 각도판 ─────────────────────────

const R_IN = 21.6;
const R_OUT = 23.6;
const R_LABEL = 30;
const R_BADGE = 39;

export interface ServoDial {
  group: THREE.Group;
  /** 움직일 범위(시작~끝 각도)를 색으로 칠해요. */
  setRange(from: number, to: number): void;
  /** 지금 각도를 바늘과 숫자로 보여 줘요. */
  setAngle(deg: number): void;
}

/**
 * 혼 둘레에 띄우는 반원 각도판 (0~180°). 실제 부품이 아니라 안내 표시라서
 * Stage.overlay에 넣어 맨 위에 그려요. 원점은 축, 0°는 +x, 90°는 -z예요.
 */
export function createServoDial(): ServoDial {
  const group = new THREE.Group();
  const rad = THREE.MathUtils.degToRad;
  /** 고리 조각을 바닥에 눕혀요: 각도가 서보 각도와 같아져요. */
  const sector = (inner: number, outer: number, start: number, length: number, segments = 48) =>
    new THREE.RingGeometry(inner, outer, segments, 1, start, length).rotateX(-Math.PI / 2);
  const at = (deg: number, r: number) => new THREE.Vector3(Math.cos(rad(deg)) * r, 0, -Math.sin(rad(deg)) * r);

  const track = new THREE.Mesh(sector(R_IN, R_OUT, 0, Math.PI, 72), overlayMaterial('#64748b', 0.3));
  track.renderOrder = 1;
  group.add(track);
  const tickMaterial = overlayMaterial('#64748b', 0.75);
  for (let deg = 0; deg <= 180; deg += 30) {
    const major = deg % 90 === 0;
    const tick = new THREE.Mesh(sector(R_OUT + 0.8, R_OUT + (major ? 3 : 2.1), rad(deg) - 0.011, 0.022, 1), tickMaterial);
    tick.renderOrder = 1;
    group.add(tick);
  }
  const labels = [0, 90, 180].map((deg) => {
    const label = createTextSprite(`${deg}°`, 5);
    label.position.copy(at(deg, R_LABEL));
    label.renderOrder = 3;
    keepReadable(label, 11);
    group.add(label);
    return { deg, label };
  });

  const range = new THREE.Mesh(new THREE.BufferGeometry(), overlayMaterial(ACCENT, 0.9));
  range.renderOrder = 2;
  const needle = new THREE.Mesh(sector(R_IN - 1.5, R_OUT + 1.5, -0.028, 0.056, 2), overlayMaterial('#1d2a44'));
  needle.renderOrder = 4;
  const badge = createBadge(5.2);
  badge.sprite.renderOrder = 6;
  keepReadable(badge.sprite, 16);
  group.add(range, needle, badge.sprite);

  return {
    group,
    setRange(from, to) {
      range.geometry.dispose();
      range.geometry = sector(R_IN - 0.4, R_OUT + 0.4, rad(from), rad(to - from));
    },
    setAngle(deg) {
      needle.rotation.y = rad(deg);
      badge.sprite.position.copy(at(deg, R_BADGE));
      badge.set(`${Math.round(deg)}°`);
      // 꼬리표가 눈금 글자 바로 위에 오면 같은 숫자가 두 번 보여요. 그때는 눈금 글자를 숨겨요.
      for (const { deg: at, label } of labels) label.visible = Math.abs(at - deg) > 14;
    },
  };
}
