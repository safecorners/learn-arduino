/**
 * Serial.print(value, digits)처럼 소수를 글자로 바꿔요 (Arduino의 Print::printFloat).
 * 마지막 자리의 반(0.05 등)을 더한 뒤 그 아래를 버려서, 반올림한 값과 같아요.
 */
export function printFloat(value: number, digits = 2): string {
  if (Number.isNaN(value)) return 'nan';
  if (!Number.isFinite(value)) return 'inf';
  let number = Math.abs(value);
  let rounding = 0.5;
  for (let i = 0; i < digits; i++) rounding /= 10;
  number += rounding;
  const whole = Math.floor(number);
  let rest = number - whole;
  let text = `${value < 0 ? '-' : ''}${whole}`;
  if (digits > 0) text += '.';
  for (let i = 0; i < digits; i++) {
    rest *= 10;
    const digit = Math.floor(rest);
    text += digit;
    rest -= digit;
  }
  return text;
}
