import { button, type Button } from '../../circuit/devices/button';
import { trafficLight, type TrafficLight } from '../../circuit/devices/traffic';
import type { DeviceSpec } from '../../circuit/types';
import type { Arduino } from '../../sim/program';
import type { HoldParam, Param, RangeParam, Values } from '../types';

/** 버튼 모듈의 S를 잇는 핀 */
export const BUTTON_PIN = 'D7';
/** 버튼으로 켜고 끄는 빨간불의 핀 */
export const RED_PIN = 'D11';

/** 첫 수업의 회로: 버튼 하나 */
export type ButtonCircuit = { button: DeviceSpec<Button> };
/** 둘째·넷째 수업의 회로: 버튼과 신호등(빨간불) */
export type ToggleCircuit = { lamp: DeviceSpec<TrafficLight>; button: DeviceSpec<Button> };

/** 버튼 하나. 브레드보드 보기에서는 풀다운 저항이 꽂힌 GND 레일을 버튼의 점퍼선으로 GND에 이어요. */
export const buttonCircuit = (): ButtonCircuit => ({ button: button({ s: BUTTON_PIN }) });

/**
 * 버튼으로 빨간불을 켜고 끄는 회로예요. 두 수업이 이 선언 하나를 써요.
 * 브레드보드 보기에서는 버튼의 풀다운 저항이 빨간 LED의 저항과 같은 GND 레일에 꽂혀서,
 * 레일을 GND에 잇는 점퍼선은 LED 쪽의 하나뿐이에요.
 */
export const toggleCircuit = (): ToggleCircuit => ({
  lamp: trafficLight({ r: RED_PIN }),
  button: button({ s: BUTTON_PIN }, { ground: 'rail' }),
});

/** 버튼을 누르고 있는 동안만 참인 값. 3D의 버튼을 눌러도, 버튼의 조작 카드에 있는 단추를 눌러도 바뀌어요. */
export const PRESS: HoldParam = {
  key: 'pressed',
  label: '버튼',
  on: 'button',
  type: 'hold',
  value: false,
  action: '누르고 있기',
  note: '스페이스나 엔터를 누르고 있어도 돼요.',
};

/** 누르거나 뗄 때 접점이 튀는 시간. 0이면 튀지 않는 버튼이에요. */
export const BOUNCE: RangeParam = {
  key: 'bounceMs',
  label: '접점이 튀는 시간',
  on: 'button',
  type: 'range',
  min: 0,
  max: 20,
  step: 1,
  value: 8,
  unit: 'ms',
};

/** 스케치의 `const int PRESSED`: 버튼을 눌렀을 때 읽히는 값 */
export const PRESSED_LEVEL: Param = {
  key: 'pressedLevel',
  pair: 'button',
  label: '눌림값 PRESSED',
  type: 'choice',
  value: 'HIGH',
  options: [
    { value: 'HIGH', label: 'HIGH', note: '이 버튼은 누르면 1(HIGH)이 읽혀요. 측정한 눌림값과 같아요.', code: 'HIGH' },
    {
      value: 'LOW',
      label: 'LOW',
      note: '측정한 눌림값과 다르게 맞춘 경우예요. 누를 때가 아니라 뗄 때 불이 바뀌는지 보세요.',
      code: 'LOW',
    },
  ],
};

/** 스케치의 `PRESSED` 값: HIGH면 true */
export const pressedLevel = (values: Values): boolean => values.pressedLevel !== 'LOW';

/** ms를 안내 글의 시간으로: 1000 → "1초", 500 → "0.5초" */
export const secondsText = (ms: number): string => `${Number((ms / 1000).toFixed(2))}초`;

/**
 * `ledState`에 따라 빨간불을 켜거나 끄고 `LED:ON` 또는 `LED:OFF`를 보내요.
 * lowNth: 스케치에서 `digitalWrite(ledPin, LOW)`가 나오는 줄 가운데 이 자리가 몇 번째인지 (0부터)
 */
export function showLed(a: Arduino, lamp: TrafficLight, ledState: boolean, lowNth: number): void {
  a.line('if (ledState)');
  if (ledState) {
    a.line('digitalWrite(ledPin, HIGH)');
    lamp.r.set(true);
    a.line('Serial.println("LED:ON")');
    a.serial.println('LED:ON');
  } else {
    a.line('digitalWrite(ledPin, LOW)', lowNth);
    lamp.r.set(false);
    a.line('Serial.println("LED:OFF")');
    a.serial.println('LED:OFF');
  }
}
