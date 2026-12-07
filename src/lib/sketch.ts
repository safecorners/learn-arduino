import type { Lesson, Values } from '@/lessons/types';

const KEYWORDS = new Set([
  'void', 'int', 'long', 'const', 'for', 'if', 'else', 'while', 'return',
  'unsigned', 'bool', 'float', 'char', 'byte', 'true', 'false', 'Servo',
]);
const CONSTANTS = new Set(['HIGH', 'LOW', 'INPUT', 'OUTPUT', 'INPUT_PULLUP', 'A0', 'A1', 'A2', 'A3', 'A4', 'A5']);
const PLACEHOLDER = /\{\{(\w+)\}\}/g;
const TOKEN = /(\/\/.*$)|("(?:[^"\\]|\\.)*")|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*(?:\.\w+)?)(\s*\()?/g;
/** #include <Servo.h> 같은 전처리 줄 */
const DIRECTIVE = /^(\s*#\w+)(\s*)(<[^>]*>|"[^"]*")?(.*)$/;

export type TokenKind = 'keyword' | 'const' | 'fn' | 'id' | 'number' | 'string' | 'comment';
/** kind가 없으면 색을 입히지 않는 글자(공백, 기호)예요. */
export interface Token {
  kind?: TokenKind;
  text: string;
}
/** 코드 한 줄은 색을 입힌 코드 조각과 값 버튼({{key}} 자리)으로 이루어져요. */
export type Part = { type: 'code'; tokens: Token[] } | { type: 'param'; key: string };
export interface SketchLine {
  /** {{key}}가 그대로 들어 있는 원래 줄 */
  raw: string;
  parts: Part[];
}

function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  const plain = (s: string) => {
    if (s) tokens.push({ text: s });
  };
  let last = 0;
  for (const m of text.matchAll(TOKEN)) {
    plain(text.slice(last, m.index));
    last = m.index + m[0].length;
    const [, comment, str, num, word, call] = m;
    if (comment) tokens.push({ kind: 'comment', text: comment });
    else if (str) tokens.push({ kind: 'string', text: str });
    else if (num) tokens.push({ kind: 'number', text: num });
    else if (word) {
      tokens.push({ kind: KEYWORDS.has(word) ? 'keyword' : CONSTANTS.has(word) ? 'const' : call ? 'fn' : 'id', text: word });
      plain(call ?? '');
    }
  }
  plain(text.slice(last));
  return tokens;
}

function highlight(text: string): Token[] {
  const directive = text.match(DIRECTIVE);
  if (!directive) return tokenize(text);
  const [, name, gap, file = '', rest] = directive;
  const tokens: Token[] = [{ kind: 'keyword', text: name }];
  if (gap) tokens.push({ text: gap });
  if (file) tokens.push({ kind: 'string', text: file });
  return [...tokens, ...tokenize(rest)];
}

/** choice 파라미터 자리에 선택한 코드 조각을 넣어요. 그 안의 {{key}}는 남겨 둬요. */
export function resolveChoices(lesson: Lesson, values: Values): string {
  return lesson.code.replace(PLACEHOLDER, (whole, key: string) => {
    const p = lesson.params.find((x) => x.key === key);
    if (p?.type !== 'choice') return whole;
    return p.options.find((o) => o.value === values[key])?.code ?? '';
  });
}

/** resolveChoices()를 거친 코드를 줄과 조각으로 나눠요. */
export function parseSketch(source: string): SketchLine[] {
  return source.split('\n').map((raw) => {
    const parts: Part[] = [];
    const code = (text: string) => {
      if (text) parts.push({ type: 'code', tokens: highlight(text) });
    };
    let last = 0;
    for (const m of raw.matchAll(PLACEHOLDER)) {
      code(raw.slice(last, m.index));
      last = m.index + m[0].length;
      parts.push({ type: 'param', key: m[1] });
    }
    code(raw.slice(last));
    return { raw, parts };
  });
}

/** 줄의 {{key}} 자리에 값을 채운 글자. 실행 줄을 찾거나 바뀐 줄을 가릴 때 써요. */
export function fill(raw: string, values: Values): string {
  return raw.replace(PLACEHOLDER, (_, key: string) => String(values[key] ?? ''));
}

/** 값을 모두 채운 코드를 줄 단위로 */
export function sketchLines(lesson: Lesson, values: Values): string[] {
  return fill(resolveChoices(lesson, values), values).split('\n');
}

/** 값을 모두 채운, 실제 보드에 올릴 수 있는 코드 */
export function sketchSource(lesson: Lesson, values: Values): string {
  return fill(resolveChoices(lesson, values), values);
}
