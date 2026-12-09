import type { SimIO } from '../lessons/types';
import type { DeviceSpec, Footprint, Lead, Leg } from './types';

/** 테스트용 장치: 정해 준 선과 다리만 가진, 아무 일도 하지 않는 장치예요. */
export function fakeDevice(leads: Lead[], legs: Leg[] = [], more: Partial<Footprint> = {}): DeviceSpec<null> {
  const footprint: Footprint = { leads, legs, intro: '', ...more };
  return {
    footprint: () => footprint,
    create: () => ({ handle: null, reset() {}, build: () => null }),
  };
}

/** 테스트용 화면: 로그, 시리얼로 온 줄, 강조한 줄, 핀 상태를 시간 순서대로 받아 적어요. */
export function recordIO() {
  const logs: string[] = [];
  const serial: string[] = [];
  const lines: { snippet: string | null; nth: number }[] = [];
  const pins: { name: string; level: number; mode: string }[] = [];
  /** 소리를 켜고 끈 기록: 그때의 소리 상태 */
  const tones: { source: string; on: boolean }[] = [];
  const io: SimIO = {
    log: (text) => logs.push(text),
    serial: (text) => serial.push(text),
    highlight: (snippet, nth = 0) => lines.push({ snippet, nth }),
    pin: (name, level, mode) => pins.push({ name, level, mode }),
    tone: (source, on) => tones.push({ source, on }),
  };
  return { io, logs, serial, lines, pins, tones };
}
