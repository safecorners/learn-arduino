import type { Lesson, Param, Values } from '../lessons/types';

const KEYWORDS = new Set([
  'void', 'int', 'long', 'const', 'for', 'if', 'else', 'while', 'return',
  'unsigned', 'bool', 'float', 'char', 'byte', 'true', 'false', 'Servo',
]);
const CONSTANTS = new Set(['HIGH', 'LOW', 'INPUT', 'OUTPUT', 'INPUT_PULLUP', 'A0', 'A1', 'A2', 'A3', 'A4', 'A5']);
const PLACEHOLDER = /\{\{(\w+)\}\}/g;
const TOKEN = /(\/\/.*$)|("(?:[^"\\]|\\.)*")|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*(?:\.\w+)?)(\s*\()?/g;

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** #include <Servo.h> 같은 전처리 줄 */
const DIRECTIVE = /^(\s*#\w+)(\s*)(<[^>]*>|"[^"]*")?(.*)$/;

function highlightCode(text: string): string {
  const directive = text.match(DIRECTIVE);
  if (directive) {
    const [, name, gap, file = '', rest] = directive;
    return `<span class="tok-keyword">${escape(name)}</span>${gap}<span class="tok-string">${escape(file)}</span>${highlightTokens(rest)}`;
  }
  return highlightTokens(text);
}

function highlightTokens(text: string): string {
  let out = '';
  let last = 0;
  for (const m of text.matchAll(TOKEN)) {
    out += escape(text.slice(last, m.index));
    last = m.index + m[0].length;
    const [, comment, str, num, word, call] = m;
    if (comment) out += `<span class="tok-comment">${escape(comment)}</span>`;
    else if (str) out += `<span class="tok-string">${escape(str)}</span>`;
    else if (num) out += `<span class="tok-number">${num}</span>`;
    else if (word) {
      const cls = KEYWORDS.has(word) ? 'tok-keyword' : CONSTANTS.has(word) ? 'tok-const' : call ? 'tok-fn' : 'tok-id';
      out += `<span class="${cls}">${escape(word)}</span>${call ? escape(call) : ''}`;
    }
  }
  return out + escape(text.slice(last));
}

/** choice 파라미터 자리에 선택한 코드 조각을 넣어요. 그 안의 {{key}}는 남겨 둬요. */
function resolveChoices(lesson: Lesson, values: Values): string {
  return lesson.code.replace(PLACEHOLDER, (whole, key: string) => {
    const p = lesson.params.find((x) => x.key === key);
    if (p?.type !== 'choice') return whole;
    return p.options.find((o) => o.value === values[key])?.code ?? '';
  });
}

/** 값을 모두 채운, 실제 보드에 올릴 수 있는 코드 */
export function sketchSource(lesson: Lesson, values: Values): string {
  return resolveChoices(lesson, values).replace(PLACEHOLDER, (_, key: string) => String(values[key] ?? ''));
}

export class CodePanel {
  private lines: HTMLElement[] = [];

  constructor(
    private root: HTMLElement,
    onParamClick: (key: string) => void,
  ) {
    root.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('.code-param');
      if (btn?.dataset.param) onParamClick(btn.dataset.param);
    });
  }

  render(lesson: Lesson, values: Values, changedKey?: string): void {
    const previous = new Set(this.lines.map((l) => l.dataset.text));
    const src = resolveChoices(lesson, values);
    const params = new Map<string, Param>(lesson.params.map((p) => [p.key, p]));

    this.root.replaceChildren();
    this.lines = src.split('\n').map((line, i) => {
      const el = document.createElement('div');
      el.className = 'line';
      el.dataset.text = line.replace(PLACEHOLDER, (_, k: string) => String(values[k] ?? ''));
      let html = `<span class="ln" aria-hidden="true">${i + 1}</span>`;
      let last = 0;
      for (const m of line.matchAll(PLACEHOLDER)) {
        html += highlightCode(line.slice(last, m.index));
        last = m.index + m[0].length;
        const key = m[1];
        const label = params.get(key)?.label ?? key;
        html += `<button type="button" class="code-param" data-param="${key}" title="${escape(label)} 바꾸기">${escape(String(values[key] ?? ''))}</button>`;
      }
      html += highlightCode(line.slice(last));
      el.innerHTML = html;
      if (changedKey && previous.size && !previous.has(el.dataset.text)) el.classList.add('is-new');
      this.root.append(el);
      return el;
    });

    if (changedKey) {
      const target =
        this.root.querySelector<HTMLElement>(`.code-param[data-param="${changedKey}"]`) ??
        this.root.querySelector<HTMLElement>('.line.is-new');
      target?.classList.add('is-flash');
      target?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }

  highlight(snippet: string | null, nth = 0): void {
    for (const l of this.lines) l.classList.remove('is-active');
    if (!snippet) return;
    let seen = 0;
    for (const l of this.lines) {
      if (!l.dataset.text?.includes(snippet)) continue;
      if (seen++ === nth) {
        l.classList.add('is-active');
        return;
      }
    }
  }
}
