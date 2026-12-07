/** 보드에 적힌 대로 핀 이름을 보여 줘요: D9 → 9번 핀, GND.2 → GND */
export function pinLabel(pin: string): string {
  const name = pin.replace(/\.\d+$/, '');
  const digital = name.match(/^D(\d+)$/);
  return digital ? `${digital[1]}번 핀` : name;
}

/** 스케치가 다루는 핀(D13, A0 …)인지. 전원(5V, GND)은 아니에요. */
export const isSignal = (net: string) => /^[DA]\d+$/.test(net);

/** 디지털 핀(D0~D13)인지. 보드 뒤쪽 줄에 있어요. */
export const isDigital = (net: string) => /^D\d+$/.test(net);

/** Uno에서 PWM이 되는 핀인지. 보드에 ~ 표시가 있는 3, 5, 6, 9, 10, 11번이에요. */
export const isPwm = (net: string) => /^D(3|5|6|9|10|11)$/.test(net);
