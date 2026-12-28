import { describe, expect, it } from 'vitest';
import {
  approachZoomRange,
  beforeNote,
  easeInOut,
  fitMmPerPx,
  fitZoom,
  insetShift,
  liftUntil,
  ndcToScreen,
  orbitY,
  steerZoom,
  type DirectionToCamera,
} from './camera';

describe('확대 배율 (정사영 카메라)', () => {
  it('공이 화면의 짧은 쪽에서 정한 만큼을 차지해요 (100mm의 70%를 지름 20mm로 채우면 3.5배)', () => {
    expect(fitZoom(10, 200, 100, 0.7, 1, 10)).toBeCloseTo(3.5);
    expect(fitZoom(10, 100, 200, 0.7, 1, 10)).toBeCloseTo(3.5);
  });

  it('작은 부품에는 너무 다가가지 않고, 큰 부품에서는 처음 배율보다 멀어지지 않아요', () => {
    expect(fitZoom(1, 200, 100)).toBe(4);
    expect(fitZoom(500, 200, 100)).toBe(1);
  });

  it('크기가 없는 것은 가장 가까이에서 봐요', () => {
    expect(fitZoom(0, 200, 100, 0.7, 1, 3)).toBe(3);
  });

  it('카드에 가려 남은 자리가 좁으면 그만큼 덜 다가가요', () => {
    expect(fitZoom(20, 60, 120, 0.7, 1, 10)).toBeLessThan(fitZoom(20, 120, 120, 0.7, 1, 10));
  });
});

describe('시점이 옮겨 가는 빠르기', () => {
  it('0에서 출발해 1에 닿고, 그 사이에서는 늘 나아가요', () => {
    expect(easeInOut(0)).toBe(0);
    expect(easeInOut(1)).toBe(1);
    expect(easeInOut(0.5)).toBeCloseTo(0.5);
    let before = 0;
    for (let t = 0.05; t <= 1; t += 0.05) {
      expect(easeInOut(t)).toBeGreaterThan(before);
      before = easeInOut(t);
    }
  });

  it('범위를 벗어난 값은 처음과 끝으로 봐요', () => {
    expect(easeInOut(-1)).toBe(0);
    expect(easeInOut(2)).toBe(1);
  });

  it('출발과 도착이 느려요', () => {
    expect(easeInOut(0.1)).toBeLessThan(0.1);
    expect(easeInOut(0.9)).toBeGreaterThan(0.9);
  });
});

describe('화면 좌표', () => {
  it('NDC의 가운데는 화면의 가운데, 위는 y가 작은 쪽이에요', () => {
    expect(ndcToScreen(0, 0, 800, 600)).toEqual({ x: 400, y: 300 });
    expect(ndcToScreen(-1, 1, 800, 600)).toEqual({ x: 0, y: 0 });
    expect(ndcToScreen(1, -1, 800, 600)).toEqual({ x: 800, y: 600 });
  });
});

describe('장면을 남은 자리에 맞추기', () => {
  const scene = { width: 160, height: 90 };

  it('가로가 모자라면 가로에, 세로가 모자라면 세로에 맞춰요 (여백을 뺀 756px와 168px)', () => {
    expect(fitMmPerPx(scene, 800, 800)).toBeCloseTo(160 / 756);
    expect(fitMmPerPx(scene, 2000, 200)).toBeCloseTo(90 / 168);
  });

  it('장면이 작아도 정해 둔 것보다 가까이 다가가지 않아요', () => {
    expect(fitMmPerPx({ width: 20, height: 10 }, 800, 600, 0.15)).toBe(0.15);
  });

  it('자리가 좁아지면 장면이 작아져요 (mm/px가 커져요)', () => {
    expect(fitMmPerPx(scene, 400, 800)).toBeGreaterThan(fitMmPerPx(scene, 800, 800));
  });

  it('좁은 자리에서는 여백도 줄어요 (200px이면 양쪽에 6%인 12px씩)', () => {
    expect(fitMmPerPx(scene, 200, 800)).toBeCloseTo(160 / 176);
  });
});

describe('가려진 쪽의 반대로 밀기', () => {
  it('가려진 것이 없으면 밀지 않아요', () => {
    expect(insetShift(0, 0, 0)).toBe(0);
  });

  it('한쪽만 가려졌으면 그 절반만큼 밀어요', () => {
    expect(insetShift(300, 0, 300)).toBe(150);
    expect(insetShift(0, 40, 40)).toBe(-20);
  });

  it('양쪽이 가려졌으면 차이의 절반만큼 밀어요', () => {
    expect(insetShift(300, 40, 340)).toBe(130);
  });

  it('가려진 600px 가운데 300px만 비울 수 있으면 두 쪽을 같은 비율로 줄여요', () => {
    expect(insetShift(600, 0, 300)).toBe(150);
    expect(insetShift(400, 200, 300)).toBe(50);
  });
});

describe('키보드로 움직이는 시점', () => {
  it('세로축 둘레로 돌려도 축까지의 거리는 그대로예요', () => {
    const turned = orbitY(30, 40, 1.1);
    expect(Math.hypot(turned.x, turned.z)).toBeCloseTo(50);
  });

  it('양수 각도는 z축을 x축 쪽으로 돌려요 (OrbitControls에서 화면을 왼쪽으로 끌 때와 같은 방향)', () => {
    const quarter = orbitY(0, 10, Math.PI / 2);
    expect(quarter.x).toBeCloseTo(10);
    expect(quarter.z).toBeCloseTo(0);
  });

  it('같은 만큼 반대로 돌리면 제자리로 돌아와요', () => {
    const there = orbitY(12, -7, 0.8);
    const back = orbitY(there.x, there.z, -0.8);
    expect(back.x).toBeCloseTo(12);
    expect(back.z).toBeCloseTo(-7);
  });

  it('확대는 1초에 정한 배수만큼 커지고 축소는 그만큼 작아져요. 프레임을 잘게 나눠도 같은 곳에 닿아요', () => {
    expect(steerZoom(1, 1, 1000, 2, 0.6, 5)).toBeCloseTo(2);
    expect(steerZoom(2, -1, 1000, 2, 0.6, 5)).toBeCloseTo(1);
    let zoom = 1;
    for (let i = 0; i < 60; i++) zoom = steerZoom(zoom, 1, 1000 / 60, 2, 0.6, 5);
    expect(zoom).toBeCloseTo(2);
  });

  it('확대와 축소는 마우스 휠과 같은 범위 안에 머물러요', () => {
    expect(steerZoom(4.9, 1, 1000, 2, 0.6, 5)).toBe(5);
    expect(steerZoom(0.7, -1, 1000, 2, 0.6, 5)).toBe(0.6);
  });

  it('누르지 않으면 그대로예요', () => {
    expect(steerZoom(1.7, 0, 16, 2, 0.6, 5)).toBeCloseTo(1.7);
  });
});

describe('가려진 것이 보일 때까지 시점 들어 올리기', () => {
  const homeDirection = { x: 0.62, y: 0.95, z: 1 };
  const elevationDeg = (d: DirectionToCamera) => (Math.atan2(d.y, Math.hypot(d.x, d.z)) * 180) / Math.PI;
  const azimuth = (d: { x: number; z: number }) => Math.atan2(d.x, d.z);

  it('이미 보이면 방향을 바꾸지 않아요', () => {
    expect(liftUntil(homeDirection, () => false)).toEqual(homeDirection);
  });

  it('보이는 첫 높이까지만 올리고, 도는 방향은 그대로예요', () => {
    const lifted = liftUntil(homeDirection, (d) => elevationDeg(d) < 60);
    expect(elevationDeg(lifted)).toBeGreaterThanOrEqual(60);
    expect(elevationDeg(lifted)).toBeLessThan(70);
    expect(azimuth(lifted)).toBeCloseTo(azimuth(homeDirection), 6);
    expect(Math.hypot(lifted.x, lifted.y, lifted.z)).toBeCloseTo(1, 6);
  });

  it('거의 똑바로 위까지 올려도 가려져 있으면 처음 방향 그대로예요', () => {
    const seen: number[] = [];
    const same = liftUntil(homeDirection, (d) => {
      seen.push(elevationDeg(d));
      return true;
    });
    expect(same).toEqual(homeDirection);
    expect(Math.max(...seen)).toBeLessThan(90);
    expect(Math.max(...seen)).toBeGreaterThan(75);
  });
});

describe('다가갈 때의 배율 범위', () => {
  it('보던 배율보다 작게도, 정한 것보다 크게도 가지 않아요', () => {
    expect(approachZoomRange(1.2, 1.8, 14)).toEqual({ min: 1.2, max: 1.8 });
  });

  it('이미 더 크게 보고 있었으면 정한 배율로 물러나요', () => {
    expect(approachZoomRange(5, 1.8, 14)).toEqual({ min: 1.8, max: 1.8 });
  });

  it('확대해서 찾은 작은 부품이면 물러나지 않아요', () => {
    expect(approachZoomRange(5, 1.8, 14, true)).toEqual({ min: 5, max: 5 });
    expect(approachZoomRange(1.2, 1.8, 14, true)).toEqual({ min: 1.2, max: 1.8 });
  });

  it('확대할 수 있는 끝을 넘지 않아요', () => {
    expect(approachZoomRange(5, 4, 3, true)).toEqual({ min: 3, max: 3 });
    expect(approachZoomRange(1, 4, 3)).toEqual({ min: 1, max: 3 });
  });
});

describe('설명 카드로 다가가기 전에 보던 시점', () => {
  const level = { x: 0, y: Math.sin(0.7), z: Math.cos(0.7) };
  const lifted = { x: 0, y: Math.sin(1.4), z: Math.cos(1.4) };
  const turned = { x: Math.sin(0.5) * Math.cos(1.4), y: Math.sin(1.4), z: Math.cos(0.5) * Math.cos(1.4) };
  const note = { from: { direction: level, zoom: 1 }, to: { direction: lifted, zoom: 1.8 } };

  it('다가간 그대로면 그 앞의 방향과 배율이에요', () => {
    expect(beforeNote(note, { direction: lifted, zoom: 1.8 })).toEqual({ direction: level, zoom: 1 });
  });

  it('확대만 바꿨으면 배율은 지금 것이고, 들어 올린 방향은 되돌려요', () => {
    expect(beforeNote(note, { direction: lifted, zoom: 2 })).toEqual({ direction: level, zoom: 2 });
  });

  it('직접 돌렸으면 돌린 방향을 지켜요', () => {
    expect(beforeNote(note, { direction: turned, zoom: 1.8 })).toEqual({ direction: turned, zoom: 1 });
  });

  it('설명 카드로 다가간 적이 없으면 지금 시점이에요', () => {
    expect(beforeNote(null, { direction: level, zoom: 3 })).toEqual({ direction: level, zoom: 3 });
  });
});
