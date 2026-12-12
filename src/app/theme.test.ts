import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** globals.css의 :root에 적힌 색 토큰 (#rrggbb만) */
function tokens(): Record<string, string> {
  const css = readFileSync(new URL('./globals.css', import.meta.url), 'utf8');
  const root = css.slice(css.indexOf(':root'), css.indexOf('}', css.indexOf(':root')));
  return Object.fromEntries([...root.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})\s*;/gi)].map((m) => [m[1], m[2]]));
}

/** WCAG의 상대 휘도 */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const WHITE = '#ffffff';
/** [글자색, 바탕색]. 토큰 이름이거나 흰색이에요. */
const PAIRS: [string, string][] = [
  ['text', 'bg'],
  ['text', 'surface'],
  ['muted', 'bg'],
  ['muted', 'surface'],
  ['accent', 'bg'],
  ['accent', 'surface'],
  ['accent', 'accent-soft'],
  ['text', 'accent-soft'],
  [WHITE, 'accent'],
  [WHITE, 'warn'],
  ['code-text', 'code-bg'],
  ['accent-bright', 'code-bg'],
  ['serial-text', 'serial-bg'],
  // 말풍선의 설명 글
  ['serial-text', 'code-bg'],
];

describe('색 토큰', () => {
  const all = tokens();
  const color = (name: string) => (name.startsWith('#') ? name : all[name]);

  it('검사하는 토큰이 모두 있어요', () => {
    for (const name of PAIRS.flat()) expect(color(name), name).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it.each(PAIRS)('%s 글자는 %s 바탕에서 4.5:1 이상으로 읽혀요', (text, background) => {
    expect(contrast(color(text), color(background))).toBeGreaterThanOrEqual(4.5);
  });

  it('잉크 테두리는 종이 바탕과 뚜렷이 구별돼요', () => {
    expect(contrast(all.edge, all.bg)).toBeGreaterThanOrEqual(3);
    expect(contrast(all.edge, all.surface)).toBeGreaterThanOrEqual(3);
  });
});
