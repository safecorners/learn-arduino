import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { addFlow, fade } from './flow';
import { FX_LAYER } from './outlinePass';

function opacitiesOver(start: number, goalAt: (t: number) => number, ms: number, dt = 1000 / 60): number[] {
  const seen: number[] = [];
  let now = start;
  for (let t = 0; t < ms; t += dt) {
    now = fade(now, goalAt(t), dt);
    seen.push(now);
  }
  return seen;
}

describe('구슬이 나타나고 사라지기', () => {
  it('0.2초 안에 거의 다 나타나고, 조금 더 지나면 다 나타나요', () => {
    const seen = opacitiesOver(0, () => 1, 400);
    const at200 = seen[Math.round(200 / (1000 / 60)) - 1];
    expect(at200).toBeGreaterThan(0.9);
    expect(seen.at(-1)).toBe(1);
  });

  it('흐름이 끊기면 0.2초 안에 거의 사라지고, 끝에는 0이 돼요(숨겨져요)', () => {
    const seen = opacitiesOver(1, () => 0, 400);
    expect(seen[Math.round(200 / (1000 / 60)) - 1]).toBeLessThan(0.1);
    expect(seen.at(-1)).toBe(0);
  });

  it('한꺼번에 많이 지나도(dt가 커도) 목표를 넘지 않아요', () => {
    expect(fade(0, 1, 100)).toBeLessThanOrEqual(1);
    expect(fade(1, 0, 100)).toBeGreaterThanOrEqual(0);
    expect(fade(0.5, 1, 0)).toBe(0.5);
  });

  it.each([0, 1, 0.3])('50ms씩 켜고 끄면 %s에서 시작해도 절반쯤에 머물고 0으로 떨어지지 않아요(번쩍거리지 않아요)', (start) => {
    const blink = (t: number) => (Math.floor(t / 50) % 2 === 0 ? 1 : 0);
    const settled = opacitiesOver(start, blink, 2000).slice(60);
    expect(Math.min(...settled)).toBeGreaterThan(0.25);
    expect(Math.max(...settled)).toBeLessThan(0.75);
  });
});

describe('점퍼선 위의 구슬', () => {
  function wire() {
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(20, 15, 0), new THREE.Vector3(40, 0, 0)]);
    const group = new THREE.Group();
    group.userData.curve = curve;
    const beads = addFlow(group);
    const mesh = group.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
    return { group, beads, mesh, uniforms: mesh.material.uniforms };
  }

  it('효과 레이어에만 있고, 그림자가 없고, 장면의 크기를 잴 때 빠져요', () => {
    const { mesh } = wire();
    expect(mesh.layers.mask).toBe(1 << FX_LAYER);
    expect(mesh.castShadow).toBe(false);
    expect(mesh.receiveShadow).toBe(false);
    expect(mesh.userData.ignoredByFit).toBe(true);
  });

  it('흐르기 전에는 숨어 있고, 흐르면 나타나서 방향대로 나아가요', () => {
    const { beads, mesh, uniforms } = wire();
    expect(mesh.visible).toBe(false);
    beads.step(16, 1, false);
    expect(mesh.visible).toBe(true);
    const forward = uniforms.uOffset.value as number;
    expect(forward).toBeGreaterThan(0);
    const back = wire();
    back.beads.step(16, -1, false);
    expect(back.uniforms.uOffset.value as number).toBeLessThan(0);
  });

  it('동작 줄이기에서는 나타나지만 제자리에 있어요', () => {
    const { beads, mesh, uniforms } = wire();
    for (let i = 0; i < 30; i++) beads.step(16, 1, true);
    expect(mesh.visible).toBe(true);
    expect(uniforms.uOpacity.value).toBe(1);
    expect(uniforms.uOffset.value).toBe(0);
  });

  it('흐름이 끊기면 사라지는 동안에도 가던 쪽으로 가고, 다 사라지면 숨어요', () => {
    const { beads, mesh, uniforms } = wire();
    for (let i = 0; i < 30; i++) beads.step(16, -1, false);
    const before = uniforms.uOffset.value as number;
    beads.step(16, 0, false);
    expect(uniforms.uOffset.value as number).toBeLessThan(before);
    for (let i = 0; i < 40; i++) beads.step(16, 0, false);
    expect(uniforms.uOpacity.value).toBe(0);
    expect(mesh.visible).toBe(false);
  });
});
