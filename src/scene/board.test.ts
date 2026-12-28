import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { chipLed } from './board';

function lensAndGlow(led: THREE.Object3D) {
  let lens: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | undefined;
  let glow: THREE.PointLight | undefined;
  led.updateMatrixWorld(true);
  led.traverse((o) => {
    if (o instanceof THREE.PointLight) glow = o;
    if (o instanceof THREE.Mesh && o.material.emissive?.getHex()) lens = o;
  });
  const top = new THREE.Box3().setFromObject(lens!).max.y;
  return { material: lens!.material, glow: glow!, glowAboveLens: glow!.position.y - top };
}

function lightOf(led: THREE.Object3D): number[] {
  const { material, glow, glowAboveLens } = lensAndGlow(led);
  const received = glow.intensity / glowAboveLens ** 2 / Math.PI;
  const self = material.emissive.toArray().map((v) => v * material.emissiveIntensity);
  return material.color.toArray().map((v, i) => self[i] + v * glow.color.toArray()[i] * received);
}

describe('보드 위의 작은 LED', () => {
  it('켜지면 제 색의 비율 그대로 빛나요. 빛의 합이 1을 넘으면 톤 매핑에서 하얗게 바래요', () => {
    const led = chipLed('#ffcc33');
    led.setLevel(1);
    const light = lightOf(led.object);
    expect(Math.max(...light)).toBeLessThanOrEqual(1);
    expect(Math.max(...light)).toBeGreaterThan(0.7);
    const own = new THREE.Color('#ffcc33').toArray();
    for (const i of [0, 1, 2]) expect(light[i] / Math.max(...light)).toBeCloseTo(own[i] / Math.max(...own), 1);
  });

  it('끄면 빛이 없고 몸통이 꺼진 색으로 돌아와요', () => {
    const led = chipLed('#ffcc33');
    const { material, glow } = lensAndGlow(led.object);
    const off = material.color.getHex();
    led.setLevel(1);
    expect(glow.intensity).toBeGreaterThan(0);
    led.setLevel(0);
    expect(material.color.getHex()).toBe(off);
    expect(material.emissiveIntensity).toBe(0);
    expect(glow.intensity).toBe(0);
  });
});
