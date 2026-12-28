import type { Lesson, Values } from '@/lessons/types';

const KEYWORDS = new Set([
  'void', 'int', 'long', 'const', 'for', 'if', 'else', 'while', 'return',
  'unsigned', 'bool', 'float', 'char', 'byte', 'true', 'false',
  'enum', 'switch', 'case', 'break',
]);
const CONSTANTS = new Set([
  'HIGH', 'LOW', 'INPUT', 'OUTPUT', 'INPUT_PULLUP', 'LED_BUILTIN', 'A0', 'A1', 'A2', 'A3', 'A4', 'A5',
]);
const PLACEHOLDER = /\{\{(\w+)\}\}/g;
const TOKEN = /(\/\/.*$)|("(?:[^"\\]|\\.)*")|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*(?:\.\w+)?)(\s*\()?/g;

export type TokenKind = 'keyword' | 'const' | 'fn' | 'id' | 'number' | 'string' | 'comment';
export interface Token {
  kind?: TokenKind;
  text: string;
}
export type Part = { type: 'code'; tokens: Token[] } | { type: 'param'; key: string; comment: boolean };
export interface SketchLine {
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

export function templateValues(lesson: Lesson, values: Values): Values {
  return lesson.derive ? { ...values, ...lesson.derive(values) } : values;
}

export function parseSketch(source: string): SketchLine[] {
  return source.split('\n').map((raw) => {
    const parts: Part[] = [];
    let insideComment = false;
    const code = (text: string) => {
      if (!text) return;
      const tokens: Token[] = insideComment ? [{ kind: 'comment', text }] : tokenize(text);
      insideComment ||= tokens.some((token) => token.kind === 'comment');
      parts.push({ type: 'code', tokens });
    };
    let last = 0;
    for (const m of raw.matchAll(PLACEHOLDER)) {
      code(raw.slice(last, m.index));
      last = m.index + m[0].length;
      parts.push({ type: 'param', key: m[1], comment: insideComment });
    }
    code(raw.slice(last));
    return { raw, parts };
  });
}

export function fill(template: string, values: Values): string {
  return template.replace(PLACEHOLDER, (_, key: string) => String(values[key] ?? ''));
}

export function sketchSource(lesson: Lesson, values: Values): string {
  return fill(lesson.code ?? '', templateValues(lesson, values));
}

export function sketchLines(lesson: Lesson, values: Values): string[] {
  return lesson.code === undefined ? [] : sketchSource(lesson, values).split('\n');
}
