import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSync } from 'vite';

const REPO = fileURLToPath(new URL('..', import.meta.url));

const COMMENT_FREE_PATHS = [
  'src',
  'scripts',
  '.claude/skills/verify-arduino-lab/scripts',
  '.claude/skills/verify-sketch-timing',
  'next.config.ts',
  'vitest.config.ts',
];

const SCRIPT_EXTENSIONS = new Set(['.ts', '.tsx', '.mjs']);
const COMPILER_DIRECTIVE = /^\s*@ts-(expect-error|ignore|nocheck)\b|^\/\s*<reference\b/;
const OPENS_BLOCK = /[{[(]$/;
const CLOSES_BLOCK = /^[}\])]/;

const isCommentFreeSource = (path) => SCRIPT_EXTENSIONS.has(extname(path)) || extname(path) === '.css';

function sourcesUnder(path) {
  if (statSync(path).isFile()) return isCommentFreeSource(path) ? [path] : [];
  return readdirSync(path)
    .sort()
    .flatMap((name) => sourcesUnder(join(path, name)));
}

export function commentFreeFiles() {
  return COMMENT_FREE_PATHS.flatMap((path) => sourcesUnder(join(REPO, path))).map((path) => relative(REPO, path));
}

function visit(node, onNode) {
  if (node === null || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const child of node) visit(child, onNode);
    return;
  }
  if (typeof node.type === 'string') onNode(node);
  for (const child of Object.values(node)) visit(child, onNode);
}

function scriptCommentSpans(file, source) {
  const { program, comments, errors } = parseSync(file, source);
  if (errors.length > 0) throw new Error(`${file}: ${errors[0].message}`);

  const isHashbang = (comment) => source.startsWith('#!', comment.start);
  const removable = comments.filter((comment) => !COMPILER_DIRECTIVE.test(comment.value) && !isHashbang(comment));
  const within = (outer) => (inner) => outer.start <= inner.start && inner.end <= outer.end;

  const commentOnlyJsxBraces = [];
  visit(program, (node) => {
    if (node.type !== 'JSXExpressionContainer' || node.expression.type !== 'JSXEmptyExpression') return;
    if (removable.some(within(node))) commentOnlyJsxBraces.push({ start: node.start, end: node.end });
  });

  const outsideJsxBraces = removable.filter((comment) => !commentOnlyJsxBraces.some((braces) => within(braces)(comment)));
  return [...outsideJsxBraces, ...commentOnlyJsxBraces].map(({ start, end }) => ({ start, end }));
}

function cssCommentSpans(source) {
  const spans = [];
  let quote = null;
  for (let at = 0; at < source.length; at++) {
    const char = source[at];
    if (quote !== null) {
      if (char === '\\') at++;
      else if (char === quote) quote = null;
    } else if (char === '"' || char === "'") {
      quote = char;
    } else if (char === '/' && source[at + 1] === '*') {
      const close = source.indexOf('*/', at + 2);
      const end = close === -1 ? source.length : close + 2;
      spans.push({ start: at, end });
      at = end - 1;
    }
  }
  return spans;
}

function mergeAcrossWhitespace(source, spans) {
  const merged = [];
  for (const span of [...spans].sort((a, b) => a.start - b.start)) {
    const last = merged.at(-1);
    if (last && source.slice(last.end, span.start).trim() === '') last.end = span.end;
    else merged.push({ ...span });
  }
  return merged;
}

export function findComments(file, source) {
  const spans = extname(file) === '.css' ? cssCommentSpans(source) : scriptCommentSpans(file, source);
  return mergeAcrossWhitespace(source, spans).map((span) => ({
    ...span,
    line: source.slice(0, span.start).split('\n').length,
    text: source.slice(span.start, span.end),
  }));
}

function lineAround(source, at) {
  const start = source.lastIndexOf('\n', at - 1) + 1;
  const newline = source.indexOf('\n', at);
  return { start, end: newline === -1 ? source.length : newline };
}

function cutFor(source, span) {
  const first = lineAround(source, span.start);
  const last = lineAround(source, span.end);
  const before = source.slice(first.start, span.start);
  const after = source.slice(span.end, last.end);

  if (before.trim() === '' && after.trim() === '') return wholeLinesCut(source, first.start, last.end);
  if (after.trim() === '') return { from: first.start + before.trimEnd().length, to: last.end };

  const gapAfter = after.length - after.trimStart().length;
  const codeTouchesComment = before.trim() !== '' && !/\s$/.test(before);
  if (gapAfter > 0 || before.trim() === '' || codeTouchesComment) return { from: span.start, to: span.end + gapAfter };
  return { from: first.start + before.trimEnd().length, to: span.end };
}

function wholeLinesCut(source, from, lastLineEnd) {
  const to = Math.min(lastLineEnd + 1, source.length);
  const previous = from === 0 ? null : source.slice(lineAround(source, from - 1).start, from - 1);
  const next = to >= source.length ? null : lineAround(source, to);
  const nextText = next === null ? null : source.slice(next.start, next.end);

  const previousLeavesNoGapNeeded = previous === null || previous.trim() === '' || OPENS_BLOCK.test(previous.trimEnd());
  if (nextText !== null && nextText.trim() === '' && previousLeavesNoGapNeeded) {
    return { from, to: Math.min(next.end + 1, source.length) };
  }
  const nextNeedsNoGap = nextText === null || CLOSES_BLOCK.test(nextText.trimStart());
  if (previous !== null && previous.trim() === '' && nextNeedsNoGap) {
    return { from: lineAround(source, from - 1).start, to };
  }
  return { from, to };
}

export function stripComments(file, source) {
  const cuts = findComments(file, source).map((span) => cutFor(source, span));
  return cuts.reduceRight((text, { from, to }) => text.slice(0, from) + text.slice(to), source);
}

function main() {
  const strip = process.argv.includes('--strip');
  let remaining = 0;
  for (const file of commentFreeFiles()) {
    const path = join(REPO, file);
    const source = readFileSync(path, 'utf8');
    const comments = findComments(file, source);
    if (comments.length === 0) continue;
    if (strip) {
      writeFileSync(path, stripComments(file, source));
      console.log(`${file}: 주석 ${comments.length}곳을 걷어냈어요.`);
      continue;
    }
    remaining += comments.length;
    for (const comment of comments) console.log(`${file}:${comment.line} ${comment.text.split('\n')[0]}`);
  }
  if (remaining > 0) {
    console.log(`주석이 ${remaining}곳 남아 있어요. 이름이나 구조로 옮기고 지워요.`);
    process.exitCode = 1;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
