export function pinLabel(pin: string): string {
  const name = pin.replace(/\.\d+$/, '');
  const digital = name.match(/^D(\d+)$/);
  return digital ? `${digital[1]}번 핀` : name;
}

export const isSignal = (net: string) => /^[DA]\d+$/.test(net);

export const isDigital = (net: string) => /^D\d+$/.test(net);
