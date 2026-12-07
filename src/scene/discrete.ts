import * as THREE from 'three';
import { overlayMaterial } from './callout';
import { PITCH } from './grid';
import { canvasTexture, mat } from './materials';
import { finish } from './util';

// ───────────────────────── CdS 광센서 ─────────────────────────

const CELL_R = 2.5;
const CELL_H = 1.8;

/** CdS 윗면: 빛을 받는 구불구불한 띠와 양쪽의 전극 */
function photocellFace(): THREE.CanvasTexture {
  const size = CELL_R * 2;
  return canvasTexture(size, size, 40, (g, s) => {
    const c = (size / 2) * s;
    g.clearRect(0, 0, size * s, size * s);
    g.fillStyle = '#eadfc6';
    g.beginPath();
    g.arc(c, c, CELL_R * s, 0, Math.PI * 2);
    g.fill();
    g.save();
    g.beginPath();
    g.arc(c, c, (CELL_R - 0.35) * s, 0, Math.PI * 2);
    g.clip();
    // 띠가 좌우를 오가며 위에서 아래로 내려와요.
    g.strokeStyle = '#c4532b';
    g.lineWidth = 0.34 * s;
    g.lineJoin = 'round';
    g.beginPath();
    const rows = 6;
    const reach = 1.55 * s;
    for (let i = 0; i <= rows; i++) {
      const y = c + (i / rows - 0.5) * 3.5 * s;
      const x = i % 2 ? c + reach : c - reach;
      if (i === 0) g.moveTo(-x + 2 * c, y);
      g.lineTo(x, y);
      if (i < rows) g.lineTo(x, y + (3.5 / rows) * s);
    }
    g.stroke();
    g.restore();
  });
}

/** CdS의 머리(원판). 원점은 아랫면의 가운데이고 윗면이 빛을 받아요. */
export function createPhotocellHead(): THREE.Group {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(CELL_R, CELL_R, CELL_H, 40),
    new THREE.MeshStandardMaterial({ color: 0xe6dcc6, roughness: 0.6 }),
  );
  body.position.y = CELL_H / 2;
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(CELL_R * 2, CELL_R * 2),
    new THREE.MeshStandardMaterial({ map: photocellFace(), transparent: true, roughness: 0.45 }),
  );
  face.rotation.x = -Math.PI / 2;
  face.position.y = CELL_H + 0.01;
  group.add(body, face);
  return group;
}

/** 머리 윗면의 높이 (머리의 원점에서) */
export const PHOTOCELL_HEAD_H = CELL_H;

export interface Photocell {
  group: THREE.Group;
  /** 빛을 받는 윗면 가운데의 월드 좌표 */
  top(): THREE.Vector3;
}

/**
 * 낱개 CdS 광센서. 다리 두 개가 x축으로 span만큼 떨어져 있고, 극성이 없어서 어느 쪽으로 꽂아도 돼요.
 * 원점은 두 구멍 사이의 가운데(구멍 윗면)예요.
 */
export function createPhotocell(span = PITCH): Photocell {
  const group = new THREE.Group();
  const lift = 5; // 브레드보드 위로 뜬 높이
  const head = createPhotocellHead();
  head.position.y = lift;
  group.add(head);

  // 다리: 머리 밑에서 내려와 구멍으로 들어가요.
  for (const sign of [-1, 1]) {
    const leg = new THREE.Mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(sign * 0.9, lift, 0),
          new THREE.Vector3(sign * (span / 2), lift - 1.6, 0),
          new THREE.Vector3(sign * (span / 2), -0.6, 0),
        ]),
        12,
        0.22,
        8,
      ),
      mat.metal(),
    );
    group.add(leg);
  }
  finish(group);

  return {
    group,
    top() {
      group.updateWorldMatrix(true, false);
      return group.localToWorld(new THREE.Vector3(0, lift + CELL_H, 0));
    },
  };
}

// ───────────────────────── 가림판과 손전등 ─────────────────────────

/** 가림판 한 변의 길이. 센서(지름 5mm)를 넉넉히 덮어요. */
export const SHADE_SIZE = 12;

/** 센서를 가리는 검은 판. 가운데에 잡는 손잡이가 있어요. 원점은 판 아랫면의 가운데예요. */
export function createShade(): THREE.Group {
  const group = new THREE.Group();
  const card = new THREE.Mesh(
    new THREE.BoxGeometry(SHADE_SIZE, 0.9, SHADE_SIZE),
    new THREE.MeshStandardMaterial({ color: 0x2c3037, roughness: 0.85 }),
  );
  card.position.y = 0.45;
  const knob = new THREE.Mesh(
    new THREE.CylinderGeometry(1.7, 2, 3.6, 24),
    new THREE.MeshStandardMaterial({ color: 0xff7a1a, roughness: 0.5 }),
  );
  knob.position.y = 0.9 + 1.8;
  group.add(card, knob);
  finish(group);
  return group;
}

/** 손전등. 아래를 비추고, 원점은 빛이 나오는 앞면의 가운데예요. */
export function createTorch(): THREE.Group {
  const group = new THREE.Group();
  const head = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.4, 5, 28), mat.flat('#3b4048'));
  head.position.y = 2.5;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 13, 24), mat.flat('#f2b632'));
  body.position.y = 5 + 6.5;
  const lens = new THREE.Mesh(
    new THREE.CircleGeometry(3.9, 28),
    new THREE.MeshStandardMaterial({ color: 0xfff3b0, emissive: 0xffe680, emissiveIntensity: 1.2 }),
  );
  lens.rotation.x = Math.PI / 2;
  lens.position.y = -0.02;
  group.add(head, body, lens);
  finish(group);
  return group;
}

/**
 * 손전등의 빛줄기. Stage.overlay에 올려요 (윤곽선 없이 덮어 그려요).
 * 원점은 빛이 닿는 아래쪽 가운데이고, 위로 height만큼 올라가며 좁아져요.
 */
export function createBeam(height: number): THREE.Mesh {
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(3.6, 5.4, height, 32, 1, true),
    overlayMaterial('#ffd84a', 0.2),
  );
  beam.geometry.translate(0, height / 2, 0);
  beam.renderOrder = 5;
  return beam;
}
