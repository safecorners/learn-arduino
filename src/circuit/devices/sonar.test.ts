import { describe, expect, it } from 'vitest';
import { checkBreadboard } from '../netlist';
import { planWiring } from '../plan';
import type { CircuitView, DeviceEnv } from '../types';
import { buzzer } from './buzzer';
import { powerRail } from './power-rail';
import { JITTER_US, roundTrip, sonar, speedOfSound, TIMEOUT_US } from './sonar';

function env(view: CircuitView = 'module') {
  const pins: string[] = [];
  const tones: boolean[] = [];
  const device: DeviceEnv = {
    view,
    pin: (name, level) => pins.push(`${name}=${level}`),
    now: () => 0,
    frame: () => 0,
    tone: (_source, on) => tones.push(on),
  };
  return { pins, tones, device };
}

/** pulseIn이 돌려준 시간으로 스케치가 계산하는 거리(cm, 소수 첫째 자리) */
const reading = (micros: number) => Number(((micros * 0.034) / 2).toFixed(1));

describe('초음파 센서', () => {
  it('소리의 속력은 20°C에서 약 343m/s예요', () => {
    expect(speedOfSound(20)).toBeCloseTo(0.03434, 5);
    expect(roundTrip(30, 20)).toBeCloseTo(1747, 0);
  });

  it('20°C의 실제 30cm는 스케치에서 29.6~29.8cm로 읽혀요 (스케치의 0.034는 약 15°C의 값)', () => {
    const sensor = sonar({ trig: 'D2', echo: 'D3' }).create(env().device);
    sensor.setValues?.({ distance: 30, target: 'face', temperature: 20 });
    const readings = Array.from({ length: 50 }, () => reading(sensor.handle.ping()));
    for (const value of readings) expect(value).toBeGreaterThanOrEqual(29.6), expect(value).toBeLessThanOrEqual(29.8);
    // 흔들려요.
    expect(new Set(readings).size).toBeGreaterThan(1);
  });

  it('추우면 소리가 느려서 더 멀게 읽혀요', () => {
    const sensor = sonar({ trig: 'D2', echo: 'D3' }).create(env().device);
    sensor.setValues?.({ distance: 30, target: 'face', temperature: 0 });
    const value = reading(sensor.handle.ping());
    expect(value).toBeGreaterThanOrEqual(30.7);
    expect(value).toBeLessThanOrEqual(30.9);
  });

  it('흔들림은 ±6µs 안이에요', () => {
    const sensor = sonar({ trig: 'D2', echo: 'D3' }).create(env().device);
    sensor.setValues?.({ distance: 10, target: 'face', temperature: 20 });
    for (let i = 0; i < 100; i++) expect(Math.abs(sensor.handle.ping() - roundTrip(10, 20))).toBeLessThanOrEqual(JITTER_US + 0.5);
  });

  it('책이 비스듬하거나 없으면 응답이 없어요 (0)', () => {
    const sensor = sonar({ trig: 'D2', echo: 'D3' }).create(env().device);
    sensor.setValues?.({ distance: 20, target: 'tilted' });
    expect(sensor.handle.ping()).toBe(0);
    sensor.setValues?.({ distance: 20, target: 'none' });
    expect(sensor.handle.ping()).toBe(0);
    sensor.setValues?.({ distance: 20, target: 'face' });
    expect(sensor.handle.ping()).toBeGreaterThan(0);
  });

  it('잴 수 있는 거리(2~50cm)의 왕복 시간은 pulseIn이 기다리는 30ms보다 짧아요', () => {
    expect(roundTrip(50, 0)).toBeLessThan(TIMEOUT_US);
  });

  it('실행할 때마다 같은 순서로 흔들려요', () => {
    const sensor = sonar({ trig: 'D2', echo: 'D3' }).create(env().device);
    sensor.setValues?.({ distance: 25, target: 'face', temperature: 20 });
    sensor.start?.();
    const first = Array.from({ length: 5 }, () => sensor.handle.ping());
    sensor.reset();
    sensor.start?.();
    expect(Array.from({ length: 5 }, () => sensor.handle.ping())).toEqual(first);
  });

  it('모듈 보기: 5V, 2번 핀, 3번 핀, GND에 바로 이어요', () => {
    const plan = planWiring({ sonar: sonar({ trig: 'D2', echo: 'D3' }) }, 'module');
    expect(plan.wires.map((w) => [w.pin, w.to])).toEqual([
      ['5V', '초음파 센서 Vcc'],
      ['D2', '초음파 센서 Trig'],
      ['D3', '초음파 센서 Echo'],
      ['GND.1', '초음파 센서 Gnd'],
    ]);
  });

  it('브레드보드 보기: 다리 네 개가 서로 다른 칸에 꽂히고 점퍼선이 같은 칸에 꽂혀요', () => {
    const circuit = { sonar: sonar({ trig: 'D2', echo: 'D3' }) };
    expect(checkBreadboard(circuit)).toEqual([]);
    const { legs, leads } = circuit.sonar.footprint('breadboard');
    expect(legs[0].holes.map((h) => h.col)).toEqual([20, 21, 22, 23]);
    expect(leads.map((lead) => lead.hole!.col)).toEqual([20, 21, 22, 23]);
  });
});

describe('능동부저', () => {
  const make = (view: CircuitView = 'module') => {
    const e = env(view);
    const device = buzzer({ s: 'D6' }).create(e.device);
    device.setValues?.({});
    return { ...e, device };
  };

  it('출력으로 바꾼 뒤 HIGH를 쓰면 울려요', () => {
    const { device, tones, pins } = make();
    device.handle.output();
    device.handle.write(true);
    expect(device.handle.sounding).toBe(true);
    device.handle.write(false);
    expect(device.handle.sounding).toBe(false);
    expect(tones).toEqual([true, false]);
    expect(pins).toEqual(['D6=1', 'D6=0']);
  });

  it('pinMode(OUTPUT) 전에는 울리지 않아요', () => {
    const { device, tones } = make();
    device.handle.write(false); // BUZZER_OFF를 먼저 준비해요.
    expect(device.handle.sounding).toBe(false);
    device.handle.output();
    expect(tones).toEqual([]);
  });

  it('LOW일 때 울리는 모듈은 LOW를 쓰면 울려요', () => {
    const { device } = make();
    device.setValues?.({ buzzerActive: 'low' });
    device.handle.output();
    expect(device.handle.sounding).toBe(true); // 출력의 처음 값은 LOW예요.
    device.handle.write(true);
    expect(device.handle.sounding).toBe(false);
  });

  it('낱개 부저(브레드보드 보기)는 모듈의 켜짐 신호와 상관없이 HIGH에 울려요', () => {
    const { device } = make('breadboard');
    device.setValues?.({ buzzerActive: 'low' });
    device.handle.output();
    device.handle.write(true);
    expect(device.handle.sounding).toBe(true);
  });

  it('멈추면 소리가 그쳐요', () => {
    const { device, tones } = make();
    device.handle.output();
    device.handle.write(true);
    device.reset();
    expect(device.handle.sounding).toBe(false);
    expect(tones.at(-1)).toBe(false);
  });

  it('모듈 보기: S, VCC, GND 세 선. 브레드보드 보기: 신호선과 GND 두 선', () => {
    const spec = buzzer({ s: 'D6' });
    expect(spec.sound).toBe(true);
    expect(planWiring({ buzzer: spec }, 'module').wires.map((w) => w.pin)).toEqual(['D6', '5V', 'GND.1']);
    expect(planWiring({ buzzer: spec }, 'breadboard').wires.map((w) => w.pin)).toEqual(['D6', 'GND.1']);
    expect(checkBreadboard({ buzzer: spec })).toEqual([]);
  });
});

describe('전원 레일', () => {
  const circuit = {
    rail: powerRail(),
    sonar: sonar({ trig: 'D2', echo: 'D3' }, { power: 'rail' }),
    buzzer: buzzer({ s: 'D6' }, { power: 'rail' }),
  };

  it('모듈 보기: 5V와 GND는 레일로 한 번씩, 두 모듈은 레일에서 받아요 (선 9가닥)', () => {
    const plan = planWiring(circuit, 'module');
    expect(plan.wires).toHaveLength(9);
    expect(plan.wires.map((w) => [w.lead, w.source ?? w.pin])).toEqual([
      ['rail.vcc', '5V'],
      ['rail.gnd', 'GND.2'],
      ['sonar.vcc', '+ 레일'],
      ['sonar.trig', 'D2'],
      ['sonar.echo', 'D3'],
      ['sonar.gnd', '− 레일'],
      ['buzzer.s', 'D6'],
      ['buzzer.vcc', '+ 레일'],
      ['buzzer.gnd', '− 레일'],
    ]);
  });

  it('레일의 구멍은 있는 구멍이고 서로 겹치지 않아요', () => {
    const plan = planWiring(circuit, 'module');
    const holes = plan.wires.flatMap((w) => [w.hole, w.from]).filter((h) => h !== undefined);
    const names = holes.map((h) => `${h.row}${h.col}`);
    expect(new Set(names).size).toBe(names.length);
    for (const hole of holes) expect(hole.col % 6).not.toBe(0);
  });

  it('브레드보드 보기에는 레일 선이 없고 5V는 센서로 바로 가요', () => {
    const plan = planWiring(circuit, 'breadboard');
    expect(plan.wires.some((w) => w.from || w.lead.startsWith('rail.'))).toBe(false);
    expect(plan.wires.find((w) => w.pin === '5V')?.lead).toBe('sonar.vcc');
    expect(checkBreadboard(circuit)).toEqual([]);
  });
});
