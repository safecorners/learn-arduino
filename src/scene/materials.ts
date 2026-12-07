import * as THREE from 'three';

/**
 * 여러 부품이 함께 쓰는 재질이에요. userData.shared가 true면
 * Stage.clearLesson()이 해제하지 않아요.
 */
const cache = new Map<string, THREE.Material>();

function shared<T extends THREE.Material>(key: string, make: () => T): T {
  let m = cache.get(key) as T | undefined;
  if (!m) {
    m = make();
    m.userData.shared = true;
    cache.set(key, m);
  }
  return m;
}

export const mat = {
  blackPlastic: () => shared('blackPlastic', () => new THREE.MeshStandardMaterial({ color: 0x24272d, roughness: 0.55 })),
  darkPlastic: () => shared('darkPlastic', () => new THREE.MeshStandardMaterial({ color: 0x34383f, roughness: 0.6 })),
  chip: () => shared('chip', () => new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.75 })),
  metal: () => shared('metal', () => new THREE.MeshStandardMaterial({ color: 0xd5d9e0, metalness: 1, roughness: 0.3 })),
  steel: () => shared('steel', () => new THREE.MeshStandardMaterial({ color: 0xaeb4bd, metalness: 1, roughness: 0.42 })),
  gold: () => shared('gold', () => new THREE.MeshStandardMaterial({ color: 0xe2bd62, metalness: 1, roughness: 0.32 })),
  pcbEdge: () => shared('pcbEdge', () => new THREE.MeshStandardMaterial({ color: 0x0f5d67, roughness: 0.6 })),
  ivory: () => shared('ivory', () => new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.72 })),
  ivoryShade: () => shared('ivoryShade', () => new THREE.MeshStandardMaterial({ color: 0xd9d4c8, roughness: 0.8 })),
  hole: () => shared('hole', () => new THREE.MeshBasicMaterial({ color: 0x15171a })),
  white: () => shared('white', () => new THREE.MeshStandardMaterial({ color: 0xf2f3f5, roughness: 0.5 })),
  trimmerBlue: () => shared('trimmerBlue', () => new THREE.MeshStandardMaterial({ color: 0x2f62b8, roughness: 0.5 })),
  servoBlue: () => shared('servoBlue', () => new THREE.MeshStandardMaterial({ color: 0x2a74d6, roughness: 0.38 })),
  wire: (color: string) =>
    shared(`wire:${color}`, () => new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0, envMapIntensity: 0.35 })),
  flat: (color: string) => shared(`flat:${color}`, () => new THREE.MeshStandardMaterial({ color, roughness: 0.55 })),
};

/** 글자나 무늬를 그린 캔버스 텍스처 */
export function canvasTexture(
  widthMm: number,
  heightMm: number,
  pxPerMm: number,
  draw: (g: CanvasRenderingContext2D, s: number) => void,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = Math.round(widthMm * pxPerMm);
  c.height = Math.round(heightMm * pxPerMm);
  const g = c.getContext('2d')!;
  draw(g, pxPerMm);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
