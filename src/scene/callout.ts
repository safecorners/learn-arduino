import * as THREE from 'three';
import { FX_LAYER } from './outlinePass';

const FONT = `system-ui, -apple-system, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif`;

const SORTED_BY_RENDER_ORDER_ALONE = true;

function overlayMaterial(color: string, opacity = 1): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color,
    opacity,
    transparent: SORTED_BY_RENDER_ORDER_ALONE,
    side: THREE.DoubleSide,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
}

function resizeResettingContext(canvas: HTMLCanvasElement, width: number, height: number): void {
  canvas.width = width;
  canvas.height = height;
}

function pillSizedToText(text: string, background: string, color: string): HTMLCanvasElement {
  const scale = 4;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  const font = `700 ${14 * scale}px ${FONT}`;
  ctx.font = font;
  const w = Math.ceil(ctx.measureText(text).width + 28 * scale);
  const h = 30 * scale;
  resizeResettingContext(canvas, w, h);
  ctx.font = font;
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
  show(box: THREE.Box3, label: string): void;
  dispose(): void;
}

export function createCallout(color: string, renderOrder: number): Callout {
  const group = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.88, 1, 48), overlayMaterial(color, 0.95));
  ring.rotation.x = -Math.PI / 2;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1, 8), overlayMaterial(color));
  const label = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: SORTED_BY_RENDER_ORDER_ALONE, depthTest: false, depthWrite: false, toneMapped: false }));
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

      const canvas = pillSizedToText(text, color, '#ffffff');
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
  show(box: THREE.Box3): void;
  dispose(): void;
}

export function createFrame(color: string, renderOrder: number, occludable = false): Frame {
  const group = new THREE.Group();
  const material = overlayMaterial(color, 0.95);
  if (occludable) {
    material.depthTest = true;
    material.polygonOffset = true;
    material.polygonOffsetFactor = -2;
    material.polygonOffsetUnits = -2;
  }
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
  if (occludable) mesh.layers.set(FX_LAYER);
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
      mesh.position.set(center.x, box.min.y + 0.4, center.z);
    },
    dispose() {
      mesh.geometry.dispose();
      mesh.material.dispose();
    },
  };
}
