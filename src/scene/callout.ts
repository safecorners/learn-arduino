import * as THREE from 'three';
import { FX_LAYER } from './outlinePass';

/**
 * 3D 화면 위에 덮어 그리는 안내 표시들이에요.
 * 윤곽선 합성이 끝난 뒤에 그려서 항상 맨 위에 보이고, 색이 톤 매핑으로 바뀌지 않아요.
 */

const FONT = `system-ui, -apple-system, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif`;

/** 덮어 그리는 표시용 재질. 모두 투명 목록에 넣어 renderOrder 순서대로만 쌓이게 해요. */
function overlayMaterial(color: string, opacity = 1): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color,
    opacity,
    transparent: true,
    side: THREE.DoubleSide,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
}

/** 글자 길이에 맞춘 둥근 이름표 그림 */
function pillCanvas(text: string, background: string, color: string): HTMLCanvasElement {
  const scale = 4;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  const font = `700 ${14 * scale}px ${FONT}`;
  ctx.font = font;
  const w = Math.ceil(ctx.measureText(text).width + 28 * scale);
  const h = 30 * scale;
  canvas.width = w;
  canvas.height = h;
  ctx.font = font; // 크기를 바꾸면 설정이 초기화돼요.
  ctx.fillStyle = background;
  ctx.beginPath();
  ctx.roundRect(0, 0, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, h / 2 + scale);
  return canvas;
}

export interface Callout {
  group: THREE.Group;
  /** 상자를 감싸는 고리와, 그 위로 올린 이름표를 보여 줘요. label이 비어 있으면 고리만 보여요. */
  show(box: THREE.Box3, label: string): void;
  dispose(): void;
}

/** 부품이나 핀을 가리키는 표시: 바닥 고리 + 세로 선 + 이름표 */
export function createCallout(color: string, renderOrder: number): Callout {
  const group = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.88, 1, 48), overlayMaterial(color, 0.95));
  ring.rotation.x = -Math.PI / 2;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1, 8), overlayMaterial(color));
  const label = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
  label.center.set(0.5, 0);
  for (const o of [ring, stem, label]) o.renderOrder = renderOrder;
  group.add(ring, stem, label);

  return {
    group,
    show(box, text) {
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      const top = box.max.y;
      ring.scale.setScalar(Math.max(size.x, size.z) / 2 + 2.5);
      ring.position.set(center.x, top + 0.3, center.z);
      stem.visible = label.visible = text !== '';
      if (!text) return;
      const stemTop = top + 16;
      stem.scale.y = stemTop - top;
      stem.position.set(center.x, (top + stemTop) / 2, center.z);

      // 글자 길이에 따라 캔버스 크기가 바뀌니 텍스처를 새로 만들어요.
      const canvas = pillCanvas(text, color, '#ffffff');
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      label.material.map?.dispose();
      label.material.map = texture;
      label.material.needsUpdate = true;
      const height = 5.5;
      label.scale.set((height * canvas.width) / canvas.height, height, 1);
      label.position.set(center.x, stemTop, center.z);
    },
    dispose() {
      ring.geometry.dispose();
      ring.material.dispose();
      stem.geometry.dispose();
      stem.material.dispose();
      label.material.map?.dispose();
      label.material.dispose();
    },
  };
}

export interface Frame {
  group: THREE.Group;
  /** 상자의 윗면 높이에서 상자를 둘러싸는 둥근 테두리를 보여 줘요. */
  show(box: THREE.Box3): void;
  dispose(): void;
}

/**
 * 고른 부품을 둘러싸는 테두리. 부품의 크기에 맞춰 모양을 새로 만들어요.
 * hidden: 다른 것에 가려지면 가려진 만큼 감춰요(보드 위의 부분처럼 키 큰 부품의 뒤쪽 테두리가 부품을 가로지르지 않게).
 * 이때는 본 장면에 넣고, 윤곽선이 생기지 않게 효과 레이어(FX_LAYER)에 둬요.
 */
export function createFrame(color: string, renderOrder: number, hidden = false): Frame {
  const group = new THREE.Group();
  const material = overlayMaterial(color, 0.95);
  if (hidden) {
    material.depthTest = true;
    material.polygonOffset = true;
    material.polygonOffsetFactor = -2;
    material.polygonOffsetUnits = -2;
  }
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
  if (hidden) mesh.layers.set(FX_LAYER);
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = renderOrder;
  group.add(mesh);

  const rounded = (w: number, d: number, r: number, into: THREE.Shape | THREE.Path) => {
    const x = -w / 2;
    const y = -d / 2;
    into.moveTo(x + r, y);
    into.lineTo(x + w - r, y);
    into.quadraticCurveTo(x + w, y, x + w, y + r);
    into.lineTo(x + w, y + d - r);
    into.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
    into.lineTo(x + r, y + d);
    into.quadraticCurveTo(x, y + d, x, y + d - r);
    into.lineTo(x, y + r);
    into.quadraticCurveTo(x, y, x + r, y);
  };

  return {
    group,
    show(box) {
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      const pad = 2.4;
      const thick = 0.9;
      const w = size.x + pad * 2;
      const d = size.z + pad * 2;
      const r = Math.min(3, w / 2, d / 2);
      const shape = new THREE.Shape();
      rounded(w, d, r, shape);
      const hole = new THREE.Path();
      rounded(w - thick * 2, d - thick * 2, Math.max(0.1, r - thick), hole);
      shape.holes.push(hole);
      mesh.geometry.dispose();
      mesh.geometry = new THREE.ShapeGeometry(shape, 8);
      // 부품이 놓인 바닥에 그려요. 부품의 꼭대기 높이에 그리면 테두리가 공중에 떠 보여요.
      mesh.position.set(center.x, box.min.y + 0.4, center.z);
    },
    dispose() {
      mesh.geometry.dispose();
      mesh.material.dispose();
    },
  };
}
