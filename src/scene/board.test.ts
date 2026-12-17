import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { chipLed } from './board';

/** 몸통의 재질과 조명, 그리고 조명에서 몸통 윗면까지의 거리 */
function inside(led: THREE.Object3D) {
  let lens: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | undefined;
  let glow: THREE.PointLight | undefined;
  led.updateMatrixWorld(true);
  led.traverse((o) => {
    if (o instanceof THREE.PointLight) glow = o;
    if (o instanceof THREE.Mesh && o.material.emissive?.getHex()) lens = o;
  });
  const top = new THREE.Box3().setFromObject(lens!).max.y;
  return { material: lens!.material, glow: glow!, gap: glow!.position.y - top };
}

/** 몸통 윗면에서 나오는 빛(빨강, 초록, 파랑): 자체 빛 + 바로 위의 조명을 받아 되비치는 빛 */
function lightOf(led: THREE.Object3D): number[] {
  const { material, glow, gap } = inside(led);
  const received = glow.intensity / gap ** 2 / Math.PI;
  const self = material.emissive.toArray().map((v) => v * material.emissiveIntensity);
  return material.color.toArray().map((v, i) => self[i] + v * glow.color.toArray()[i] * received);
}

describe('보드 위의 작은 LED', () => {
  it('켜지면 제 색으로 빛나요. 빛의 합이 1을 넘으면 톤 매핑에서 하얗게 바래요', () => {
    const led = chipLed('#ffcc33');
    led.setLevel(1);
    const light = lightOf(led.object);
    expect(Math.max(...light)).toBeLessThanOrEqual(1);
    expect(Math.max(...light)).toBeGreaterThan(0.7);
    // 색의 비율이 그대로예요: 가장 어두운 파랑이 다른 색을 따라 올라오면 흰빛이 돼요.
    const own = new THREE.Color('#ffcc33').toArray();
    for (const i of [0, 1, 2]) expect(light[i] / Math.max(...light)).toBeCloseTo(own[i] / Math.max(...own), 1);
  });

  it('끄면 빛이 없고 몸통이 꺼진 색으로 돌아와요', () => {
    const led = chipLed('#ffcc33');
    const { material, glow } = inside(led.object);
    const off = material.color.getHex();
    led.setLevel(1);
    expect(glow.intensity).toBeGreaterThan(0);
    led.setLevel(0);
    expect(material.color.getHex()).toBe(off);
    expect(material.emissiveIntensity).toBe(0);
    expect(glow.intensity).toBe(0);
  });
});
