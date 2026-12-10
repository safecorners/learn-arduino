import * as THREE from 'three';
import { FX_LAYER } from './outlinePass';

/**
 * 3D 화면 위에 덮어 그리는 안내 표시들이에요 (Stage.overlay에 넣어요).
 * 윤곽선 합성이 끝난 뒤에 그려서 항상 맨 위에 보이고, 색이 톤 매핑으로 바뀌지 않아요.
 */

export const FONT = `system-ui, -apple-system, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif`;
export const ACCENT = '#ff7a1a';

/** 덮어 그리는 표시용 재질. 모두 투명 목록에 넣어 renderOrder 순서대로만 쌓이게 해요. */
export function overlayMaterial(color: string, opacity = 1): THREE.MeshBasicMaterial {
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

function spriteMaterial(texture: THREE.Texture): THREE.SpriteMaterial {
  texture.colorSpace = THREE.SRGBColorSpace;
  return new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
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
export function createCallout(color = ACCENT, renderOrder = 10): Callout {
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
export function createFrame(color = ACCENT, renderOrder = 10, hidden = false): Frame {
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

export interface Badge {
  sprite: THREE.Sprite;
  set(text: string): void;
}

/**
 * 글자가 자주 바뀌는 둥근 이름표 (예: 현재 각도).
 * 캔버스 크기가 고정이라 텍스처를 다시 만들지 않고 그림만 고쳐요.
 */
export function createBadge(height: number, background = ACCENT, color = '#ffffff'): Badge {
  const canvas = document.createElement('canvas');
  canvas.width = 248;
  canvas.height = 104;
  const ctx = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(spriteMaterial(texture));
  sprite.scale.set((height * canvas.width) / canvas.height, height, 1);
  let shown: string | null = null;
  return {
    sprite,
    set(text) {
      if (text === shown) return;
      shown = text;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = background;
      ctx.beginPath();
      ctx.roundRect(0, 0, canvas.width, canvas.height, canvas.height / 2);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.font = `800 58px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 4);
      texture.needsUpdate = true;
    },
  };
}

/**
 * 화면에서 글자가 minPx(픽셀)보다 작아지지 않게 해요. 멀리서 볼 때(작은 화면, 줄인 화면)만 커지고,
 * 가까이 볼 때는 원래 크기 그대로예요.
 */
export function keepReadable(sprite: THREE.Sprite, minPx: number): void {
  const base = sprite.scale.clone();
  const size = new THREE.Vector2();
  sprite.onBeforeRender = (renderer, _scene, camera) => {
    if (!(camera instanceof THREE.OrthographicCamera)) return;
    renderer.getSize(size);
    if (!size.y) return;
    const perPx = (camera.top - camera.bottom) / camera.zoom / size.y;
    const k = Math.max(1, (minPx * perPx) / base.y);
    if (Math.abs(sprite.scale.y - base.y * k) < 1e-6) return;
    sprite.scale.set(base.x * k, base.y * k, 1);
    // 이번 그림에 바로 쓰이도록 행렬을 다시 계산해요.
    sprite.updateMatrixWorld();
  };
}

/**
 * 배경 없는 작은 글자 (눈금 숫자). 종이색 테두리로 어디서나 읽히게 해요.
 * tail: 글자 끝에 다른 색으로 이어 적는 글자
 */
export function createTextSprite(
  text: string,
  height: number,
  color = '#5a5145',
  tail?: { text: string; color: string },
): THREE.Sprite {
  const scale = 4;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  const font = `700 ${16 * scale}px ${FONT}`;
  ctx.font = font;
  const head = ctx.measureText(text).width;
  const whole = head + (tail ? ctx.measureText(tail.text).width : 0);
  canvas.width = Math.ceil(whole + 12 * scale);
  canvas.height = 24 * scale;
  ctx.font = font;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 5 * scale;
  ctx.strokeStyle = 'rgba(251, 246, 234, 0.94)';
  const left = 6 * scale;
  const y = canvas.height / 2 + scale;
  ctx.strokeText(text + (tail?.text ?? ''), left, y);
  ctx.fillStyle = color;
  ctx.fillText(text, left, y);
  if (tail) {
    ctx.fillStyle = tail.color;
    ctx.fillText(tail.text, left + head, y);
  }
  const sprite = new THREE.Sprite(spriteMaterial(new THREE.CanvasTexture(canvas)));
  sprite.scale.set((height * canvas.width) / canvas.height, height, 1);
  return sprite;
}
