import { describe, expect, it } from 'vitest';
import type { Lesson } from '@/lessons/types';
import { parseSketch, sketchLines, sketchSource, templateValues, type Token } from './sketch';

const base = { id: 't', title: '', summary: '', tips: [], checks: [], mount: () => ({}) as never };

const tokens = (text: string): Token[] =>
  parseSketch(text)[0].parts.flatMap((part) => (part.type === 'code' ? part.tokens : []));
const kindOf = (text: string, word: string) => tokens(text).find((t) => t.text === word)?.kind;

describe('문법 강조', () => {
  it('LED_BUILTIN은 상수예요', () => {
    expect(kindOf('pinMode(LED_BUILTIN, OUTPUT);', 'LED_BUILTIN')).toBe('const');
    expect(kindOf('pinMode(LED_BUILTIN, OUTPUT);', 'OUTPUT')).toBe('const');
  });

  it('void는 키워드, 함수 이름은 함수, 수는 수예요', () => {
    expect(kindOf('void setup() {', 'void')).toBe('keyword');
    expect(kindOf('void setup() {', 'setup')).toBe('fn');
    expect(kindOf('  delay(1000);', '1000')).toBe('number');
  });

  it('enum, switch, case, break는 키워드예요', () => {
    for (const word of ['enum', 'switch', 'case', 'break']) {
      expect(kindOf(`${word} x`, word)).toBe('keyword');
    }
  });

  it('주석 안의 값 자리와 그 뒤의 글자도 주석이에요', () => {
    const [line] = parseSketch('  delay({{onMs}});   // {{onSec}}초 기다리기');
    expect(line.parts.map((p) => (p.type === 'param' ? `${p.key}:${p.comment}` : p.tokens.map((t) => t.kind ?? '-').join(',')))).toEqual([
      '-,fn,-', // "  ", delay, "("
      'onMs:false',
      '-,comment', // ");   ", "// "
      'onSec:true',
      'comment',
    ]);
  });
});

describe('스케치 채우기', () => {
  const lesson: Lesson = {
    ...base,
    params: [{ key: 'ms', label: '시간', type: 'range', min: 0, max: 2000, step: 50, value: 200 }],
    derive: (v) => ({ sec: Number(v.ms) / 1000 }),
    code: 'void loop() {\n  delay({{ms}});   // {{sec}}초\n}',
  };

  it('값과 derive로 만든 값을 채워요', () => {
    expect(sketchSource(lesson, { ms: 200 })).toBe('void loop() {\n  delay(200);   // 0.2초\n}');
    expect(sketchSource(lesson, { ms: 1500 })).toBe('void loop() {\n  delay(1500);   // 1.5초\n}');
  });

  it('줄 단위로도 같아요', () => {
    expect(sketchLines(lesson, { ms: 200 })).toEqual(['void loop() {', '  delay(200);   // 0.2초', '}']);
  });

  it('derive가 없으면 실험 값을 그대로 써요', () => {
    const values = { ms: 1 };
    expect(templateValues({ ...lesson, derive: undefined }, values)).toBe(values);
  });

  it('스케치 없는 수업은 줄이 없어요', () => {
    const bare: Lesson = { ...base, params: [] };
    expect(sketchLines(bare, {})).toEqual([]);
    expect(sketchSource(bare, {})).toBe('');
  });
});
