import { describe, expect, it } from 'vitest';
import type { Lesson } from '@/lessons/types';
import {
  parseSketch,
  resolveChoices,
  serialBaud,
  sketchLines,
  sketchSource,
  templateValues,
  type Token,
} from './sketch';

const base = { id: 't', title: '', summary: '', tips: [], mount: () => ({}) as never };

const tokens = (text: string): Token[] =>
  parseSketch(text)[0].parts.flatMap((part) => (part.type === 'code' ? part.tokens : []));
const kindOf = (text: string, word: string) => tokens(text).find((t) => t.text === word)?.kind;

describe('문법 강조', () => {
  it('LED_BUILTIN은 상수예요', () => {
    expect(kindOf('pinMode(LED_BUILTIN, OUTPUT);', 'LED_BUILTIN')).toBe('const');
    expect(kindOf('pinMode(LED_BUILTIN, OUTPUT);', 'OUTPUT')).toBe('const');
  });

  it('UL 같은 접미사가 붙은 수는 수 하나예요', () => {
    expect(kindOf('pulseIn(echoPin, HIGH, 30000UL);', '30000UL')).toBe('number');
    expect(tokens('long x = 30000UL;').some((t) => t.text === 'UL')).toBe(false);
    expect(kindOf('unsigned long t = 5L;', '5L')).toBe('number');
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
    params: [
      { key: 'ms', label: '시간', type: 'range', min: 0, max: 2000, step: 50, value: 200 },
      {
        key: 'mode',
        label: '방식',
        type: 'choice',
        value: 'a',
        options: [
          { value: 'a', label: 'A', code: '  delay({{ms}});' },
          { value: 'b', label: 'B', code: '  // 쉬지 않아요' },
        ],
      },
    ],
    derive: (v) => ({ sec: Number(v.ms) / 1000 }),
    code: 'void loop() {\n{{mode}}   // {{sec}}초\n}',
  };

  it('고른 코드 조각을 넣고, 값과 derive로 만든 값을 채워요', () => {
    expect(sketchSource(lesson, { ms: 200, mode: 'a' })).toBe('void loop() {\n  delay(200);   // 0.2초\n}');
    expect(sketchSource(lesson, { ms: 1500, mode: 'b' })).toBe('void loop() {\n  // 쉬지 않아요   // 1.5초\n}');
  });

  it('줄 단위로도 같아요', () => {
    expect(sketchLines(lesson, { ms: 200, mode: 'a' })).toEqual(['void loop() {', '  delay(200);   // 0.2초', '}']);
  });

  it('derive가 없으면 실험 값을 그대로 써요', () => {
    const values = { ms: 1 };
    expect(templateValues({ ...lesson, derive: undefined }, values)).toBe(values);
  });

  it('스케치 없는 수업은 줄이 없어요', () => {
    const bare: Lesson = { ...base, params: [] };
    expect(sketchLines(bare, {})).toEqual([]);
    expect(sketchSource(bare, {})).toBe('');
    expect(resolveChoices(bare, {})).toBe('');
  });
});

describe('시리얼 통신 속도', () => {
  it('Serial.begin()의 값을 읽어요', () => {
    expect(serialBaud('void setup() {\n  Serial.begin(115200);\n}')).toBe(115200);
    expect(serialBaud('Serial.begin( 9600 );')).toBe(9600);
  });

  it('Serial을 쓰지 않는 스케치는 null이에요', () => {
    expect(serialBaud('void setup() {\n  pinMode(13, OUTPUT);\n}')).toBeNull();
    expect(serialBaud('')).toBeNull();
  });

  it('주석 안의 Serial.begin()은 세지 않아요', () => {
    expect(serialBaud('// Serial.begin(9600);\nvoid setup() {}')).toBeNull();
  });
});
