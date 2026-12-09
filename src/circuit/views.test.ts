import { describe, expect, it } from 'vitest';
import { circuitLesson, type SceneLesson } from '../lessons/types';
import { led } from './devices/led';
import { fakeDevice } from './testing';
import { trafficLight } from './devices/traffic';
import { resolveView, stageViewOf, viewLabel, viewsOf, wiringOf } from './views';

const base = { id: 't', title: '', summary: '', tips: [], params: [] };
const program = () => ({});

/** 두 보기 모두 부품이 있는 수업 (기본: 브레드보드) */
const both = circuitLesson({ ...base, views: ['breadboard', 'module'], circuit: { lamp: trafficLight({ r: '5V' }) }, program });
/** 모듈 보기에는 부품이 없는 수업 (기본: 모듈 = 보드만) */
const boardOnly = circuitLesson({ ...base, circuit: { led: led({ pin: 'D13' }) }, program });
const single = circuitLesson({ ...base, views: ['module'], circuit: { lamp: trafficLight({ r: 'D11' }) }, program });
const scene: SceneLesson = { ...base, view: 'direct', mount: () => ({}) as never };

describe('회로 보기', () => {
  it('화면에는 모듈, 브레드보드 순서로 보여 줘요', () => {
    expect(viewsOf(both)).toEqual(['module', 'breadboard']);
    expect(viewsOf(boardOnly)).toEqual(['module', 'breadboard']);
    expect(viewsOf(single)).toEqual(['module']);
    expect(viewsOf(scene)).toEqual([]);
  });

  it('고른 적이 없으면 수업의 기본 보기를 써요', () => {
    expect(resolveView(both, null)).toBe('breadboard');
    expect(resolveView(boardOnly, null)).toBe('module');
  });

  it('고른 보기를 수업이 지원하면 그 보기를 써요', () => {
    expect(resolveView(both, 'module')).toBe('module');
    expect(resolveView(boardOnly, 'breadboard')).toBe('breadboard');
  });

  it('고른 보기를 수업이 지원하지 않으면 수업의 기본 보기를 써요', () => {
    expect(resolveView(single, 'breadboard')).toBe('module');
  });

  it('회로를 선언하지 않은 수업에는 보기가 없어요', () => {
    expect(resolveView(scene, 'module')).toBeUndefined();
  });

  it('모듈 보기에 꽂을 부품이 없으면 "보드만"이라고 불러요', () => {
    expect(viewLabel(both, 'module')).toBe('모듈');
    expect(viewLabel(both, 'breadboard')).toBe('브레드보드');
    expect(viewLabel(boardOnly, 'module')).toBe('보드만');
  });

  it('3D 화면의 구도를 보기에 맞춰요', () => {
    expect(stageViewOf(both, 'breadboard')).toBe('bench');
    expect(stageViewOf(both, 'module')).toBe('direct');
    expect(stageViewOf(boardOnly, 'module')).toBe('board');
    expect(stageViewOf(scene, undefined)).toBe('direct');
    expect(stageViewOf({ ...scene, view: undefined }, undefined)).toBe('bench');
  });

  it('점퍼선이 없는 보기에는 배선이 없어요', () => {
    expect(wiringOf(boardOnly, 'module')).toBeUndefined();
    expect(wiringOf(boardOnly, 'breadboard')?.wires).toHaveLength(2);
    expect(wiringOf(both, 'module')?.intro).toContain('신호등 모듈');
    expect(wiringOf(scene, undefined)).toBeUndefined();
    const wiring = { intro: '', wires: [] };
    expect(wiringOf({ ...scene, wiring }, undefined)).toBe(wiring);
  });

  it('모듈 보기라도 레일을 쓰는 선이 있으면 브레드보드를 함께 놓아요', () => {
    const railed = circuitLesson({
      ...base,
      circuit: {
        rails: fakeDevice([{ id: 'vcc', net: '5V', to: '', note: '', hole: { col: 2, row: 'bot+' } }]),
        a: fakeDevice([{ id: 'vcc', net: '5V', to: '', note: '', from: { col: 4, row: 'bot+' } }]),
      },
      program,
    });
    expect(stageViewOf(railed, 'module')).toBe('bench');
    expect(stageViewOf(single, 'module')).toBe('direct');
  });
});
