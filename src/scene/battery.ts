import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { PITCH } from './grid';
import { canvasTexture, mat } from './materials';
import { finish } from './util';

/** 건전지 팩의 단자. 점퍼선을 꽂는 머리핀 두 개예요. */
export type BatteryPin = 'plus' | 'minus';

// AA 건전지 4개를 2단 2열로 넣고 뚜껑을 닫은 상자(mm). 원점은 바닥 가운데이고, 건전지는 z 방향으로 누워 있어요.
const BOX = { w: 32, h: 30, d: 58 };
const LID_T = 1.2;

// 단자: 상자의 −x 옆(브레드보드 쪽)에 붙은 작은 블록 위에 머리핀 두 개 (−z 쪽이 +)
const BLOCK = { w: 7, h: 12, d: 10 };
const BLOCK_X = -BOX.w / 2 - BLOCK.w / 2;
const BLOCK_Z = -BOX.d / 2 + BLOCK.d / 2 + 3;
const PIN_X = BLOCK_X + 1;
const PIN_Z: Record<BatteryPin, number> = { plus: BLOCK_Z - PITCH / 2, minus: BLOCK_Z + PITCH / 2 };

/** 뚜껑 윗면: 건전지 수, 전압, 켜고 끄는 스위치 자리 */
function lidLabel(): THREE.CanvasTexture {
  const w = BOX.w - 3;
  const d = BOX.d - 3;
  return canvasTexture(w, d, 16, (g, s) => {
    g.clearRect(0, 0, w * s, d * s);
    g.save();
    // 글자는 상자의 긴 쪽을 따라 써요. 단자가 앞을 보게 90° 돌려 놓았을 때 앞에서 바로 읽혀요.
    g.translate((w / 2) * s, (d / 2) * s);
    g.rotate(Math.PI / 2);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    // 스위치(한쪽 끝)와 설명 카드의 점(가운데)을 피해 반대쪽 끝에 두 줄로 써요.
    g.fillStyle = '#e8eaee';
    g.font = `800 ${5.4 * s}px system-ui, sans-serif`;
    g.fillText('AA × 4', 14 * s, -5.5 * s);
    g.fillStyle = '#f2b23a';
    g.font = `800 ${6.6 * s}px system-ui, sans-serif`;
    g.fillText('6V', 14 * s, 5.5 * s);
    g.restore();
  });
}

/** 단자 블록 윗면의 + − 표시 */
function blockSilk(): THREE.CanvasTexture {
  return canvasTexture(BLOCK.w, BLOCK.d, 32, (g, s) => {
    g.clearRect(0, 0, BLOCK.w * s, BLOCK.d * s);
    g.font = `800 ${3 * s}px system-ui, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const z = (pin: BatteryPin) => (PIN_Z[pin] - BLOCK_Z + BLOCK.d / 2) * s;
    const x = (PIN_X - BLOCK_X + BLOCK.w / 2 - 3) * s;
    g.fillStyle = '#ff6b5e';
    g.fillText('+', x, z('plus'));
    g.fillStyle = '#e8eaee';
    g.fillText('−', x, z('minus'));
  });
}

export interface BatteryPack {
  group: THREE.Group;
  /** 머리핀 받침 윗면의 월드 좌표: 점퍼선을 꽂는 곳 */
  socket(pin: BatteryPin): THREE.Vector3;
}

/**
 * AA 건전지 4개짜리 건전지 팩(6V). 뚜껑을 닫은 검은 상자이고,
 * 브레드보드 쪽 옆면의 단자 블록에 머리핀 두 개(+, −)가 서 있어요.
 */
export function createBatteryPack(): BatteryPack {
  const group = new THREE.Group();

  const body = new THREE.Mesh(new RoundedBoxGeometry(BOX.w, BOX.h - LID_T, BOX.d, 3, 1.2), mat.blackPlastic());
  body.position.y = (BOX.h - LID_T) / 2;
  const lid = new THREE.Mesh(new RoundedBoxGeometry(BOX.w - 1, LID_T * 2, BOX.d - 1, 2, 0.6), mat.darkPlastic());
  lid.position.y = BOX.h - LID_T;
  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(BOX.w - 3, BOX.d - 3),
    new THREE.MeshStandardMaterial({ map: lidLabel(), transparent: true, roughness: 0.8 }),
  );
  label.rotation.x = -Math.PI / 2;
  label.position.y = BOX.h + 0.02;
  label.userData.noOutline = true;
  // 켜고 끄는 미끄럼 스위치 (뒤쪽 끝)
  const slot = new THREE.Mesh(new THREE.BoxGeometry(5, 0.6, 9), mat.chip());
  slot.position.set(0, BOX.h + 0.3, -BOX.d / 2 + 7);
  const knob = new THREE.Mesh(new RoundedBoxGeometry(3.4, 2, 3.4, 2, 0.4), mat.white());
  knob.position.set(0, BOX.h + 1, -BOX.d / 2 + 5);
  group.add(body, lid, label, slot, knob);

  // 단자 블록과 머리핀
  const block = new THREE.Mesh(new THREE.BoxGeometry(BLOCK.w, BLOCK.h, BLOCK.d), mat.darkPlastic());
  block.position.set(BLOCK_X, BLOCK.h / 2, BLOCK_Z);
  const silk = new THREE.Mesh(
    new THREE.PlaneGeometry(BLOCK.w, BLOCK.d),
    new THREE.MeshStandardMaterial({ map: blockSilk(), transparent: true, roughness: 0.8 }),
  );
  silk.rotation.x = -Math.PI / 2;
  silk.position.set(BLOCK_X, BLOCK.h + 0.01, BLOCK_Z);
  silk.userData.noOutline = true;
  group.add(block, silk);
  const pinGeo = new THREE.BoxGeometry(0.64, 6, 0.64);
  for (const pin of ['plus', 'minus'] as const) {
    const post = new THREE.Mesh(pinGeo, mat.gold());
    post.position.set(PIN_X, BLOCK.h + 3, PIN_Z[pin]);
    post.userData.noOutline = true;
    group.add(post);
  }
  finish(group);

  return {
    group,
    socket(pin) {
      group.updateWorldMatrix(true, false);
      return group.localToWorld(new THREE.Vector3(PIN_X, BLOCK.h, PIN_Z[pin]));
    },
  };
}
