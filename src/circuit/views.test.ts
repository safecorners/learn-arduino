import { describe, expect, it } from 'vitest';
import { circuitLesson, type SceneLesson } from '../lessons/types';
import { led } from './devices/led';
import { trafficLight } from './devices/traffic';
import { resolveView, stageViewOf, viewLabel, viewsOf, wiringOf } from './views';

const base = { id: 't', title: '', summary: '', tips: [], checks: [], params: [] };
const program = () => ({});

const partsInBothViews = circuitLesson({ ...base, views: ['breadboard', 'module'], circuit: { lamp: trafficLight({ r: '5V' }) }, program });
const noPartsInModuleView = circuitLesson({ ...base, circuit: { led: led({ pin: 'D13' }) }, program });
const single = circuitLesson({ ...base, views: ['module'], circuit: { lamp: trafficLight({ r: 'D11' }) }, program });
const scene: SceneLesson = { ...base, view: 'direct', mount: () => ({}) as never };

describe('회로 보기', () => {
  it('화면에는 모듈, 브레드보드 순서로 보여 줘요', () => {
    expect(viewsOf(partsInBothViews)).toEqual(['module', 'breadboard']);
    expect(viewsOf(noPartsInModuleView)).toEqual(['module', 'breadboard']);
    expect(viewsOf(single)).toEqual(['module']);
    expect(viewsOf(scene)).toEqual([]);
  });

  it('고른 적이 없으면 수업의 기본 보기를 써요', () => {
    expect(resolveView(partsInBothViews, null)).toBe('breadboard');
    expect(resolveView(noPartsInModuleView, null)).toBe('module');
  });

  it('고른 보기를 수업이 지원하면 그 보기를 써요', () => {
    expect(resolveView(partsInBothViews, 'module')).toBe('module');
    expect(resolveView(noPartsInModuleView, 'breadboard')).toBe('breadboard');
  });

  it('고른 보기를 수업이 지원하지 않으면 수업의 기본 보기를 써요', () => {
    expect(resolveView(single, 'breadboard')).toBe('module');
  });

  it('회로를 선언하지 않은 수업에는 보기가 없어요', () => {
    expect(resolveView(scene, 'module')).toBeUndefined();
  });

  it('모듈 보기에 꽂을 부품이 없으면 "보드만"이라고 불러요', () => {
    expect(viewLabel(partsInBothViews, 'module')).toBe('모듈');
    expect(viewLabel(partsInBothViews, 'breadboard')).toBe('브레드보드');
    expect(viewLabel(noPartsInModuleView, 'module')).toBe('보드만');
  });

  it('3D 화면의 구도를 보기에 맞춰요', () => {
    expect(stageViewOf(partsInBothViews, 'breadboard')).toBe('bench');
    expect(stageViewOf(partsInBothViews, 'module')).toBe('direct');
    expect(stageViewOf(noPartsInModuleView, 'module')).toBe('board');
    expect(stageViewOf(scene, undefined)).toBe('direct');
    expect(stageViewOf({ ...scene, view: undefined }, undefined)).toBe('bench');
  });

  it('점퍼선이 없는 보기에는 배선이 없어요', () => {
    expect(wiringOf(noPartsInModuleView, 'module')).toBeUndefined();
    expect(wiringOf(noPartsInModuleView, 'breadboard')?.wires).toHaveLength(2);
    expect(wiringOf(partsInBothViews, 'module')?.intro).toContain('신호등 모듈');
    expect(wiringOf(scene, undefined)).toBeUndefined();
  });
});
