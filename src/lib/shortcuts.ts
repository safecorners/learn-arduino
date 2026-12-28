export type SteerAxis = 'x' | 'y' | 'turn' | 'zoom';

export type Shortcut =
  | { type: 'lesson'; step: -1 | 1 }
  | { type: 'run' }
  | { type: 'reset' }
  | { type: 'flow' }
  | { type: 'steer'; axis: SteerAxis; sign: -1 | 1 };

export type Focus = 'text' | 'control' | 'scroll' | 'none';

export interface Where {
  focus: Focus;
  pageScrolls: boolean;
}

export interface KeyInput {
  key: string;
  code?: string;
  metaKey?: boolean;
  ctrlKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
}

export const NARROW_QUERY = '(max-width: 1100px)';

const steer = (axis: SteerAxis, sign: -1 | 1): Shortcut => ({ type: 'steer', axis, sign });

const LETTERS: Record<string, Shortcut> = {
  KeyW: steer('y', 1),
  KeyS: steer('y', -1),
  KeyA: steer('x', -1),
  KeyD: steer('x', 1),
  KeyQ: steer('turn', 1),
  KeyE: steer('turn', -1),
  KeyR: { type: 'reset' },
  KeyF: { type: 'flow' },
};

const SYMBOLS: Record<string, Shortcut> = {
  '[': { type: 'lesson', step: -1 },
  ']': { type: 'lesson', step: 1 },
  '+': steer('zoom', 1),
  '=': steer('zoom', 1),
  '-': steer('zoom', -1),
};

const NAVIGATION: Record<string, Shortcut> = {
  ArrowUp: steer('y', 1),
  ArrowDown: steer('y', -1),
  ArrowLeft: steer('x', -1),
  ArrowRight: steer('x', 1),
  Home: { type: 'reset' },
  ' ': { type: 'run' },
};

export function shortcutOf(input: KeyInput, where: Where): Shortcut | null {
  if (where.focus === 'text') return null;
  if (input.metaKey) return null;
  const bracket = input.key === '[' || input.key === ']';
  if ((input.ctrlKey || input.altKey) && !(bracket && input.altKey)) return null;

  const letter = input.code ? LETTERS[input.code] : input.key.length === 1 ? LETTERS[`Key${input.key.toUpperCase()}`] : undefined;
  if (letter) return letter;
  if (input.code === 'NumpadAdd') return steer('zoom', 1);
  if (input.code === 'NumpadSubtract') return steer('zoom', -1);
  const symbol = SYMBOLS[input.key];
  if (symbol) return symbol;

  const navigation = NAVIGATION[input.key === 'Spacebar' ? ' ' : input.key];
  if (!navigation) return null;
  if (input.shiftKey) return null;
  if (where.focus !== 'none' || where.pageScrolls) return null;
  return navigation;
}

export function steerOf(held: Iterable<{ axis: SteerAxis; sign: number }>): Record<SteerAxis, number> | null {
  const plus = new Set<SteerAxis>();
  const minus = new Set<SteerAxis>();
  for (const { axis, sign } of held) (sign > 0 ? plus : minus).add(axis);
  const of = (axis: SteerAxis) => Number(plus.has(axis)) - Number(minus.has(axis));
  const sum = { x: of('x'), y: of('y'), turn: of('turn'), zoom: of('zoom') };
  return sum.x || sum.y || sum.turn || sum.zoom ? sum : null;
}

export interface FocusTarget {
  tagName?: string;
  type?: string;
  isContentEditable?: boolean;
  getAttribute?(name: string): string | null;
  parentElement?: FocusTarget | null;
}

const INPUT_CONTROLS = new Set(['range', 'checkbox', 'radio', 'button', 'submit', 'reset', 'color', 'file', 'image']);
const CONTROL_ROLES = new Set(['button', 'link', 'tab', 'slider', 'separator', 'checkbox', 'radio', 'switch', 'menuitem', 'option']);

export function focusOf(target: unknown): Exclude<Focus, 'scroll'> {
  let found: Exclude<Focus, 'scroll'> = 'none';
  let el = target as FocusTarget | null | undefined;
  for (let depth = 0; el && typeof el === 'object' && depth < 40; depth++, el = el.parentElement) {
    const tag = el.tagName?.toLowerCase();
    if (!tag) break;
    if (el.isContentEditable) return 'text';
    if (tag === 'textarea' || tag === 'select') return 'text';
    if (tag === 'input') return INPUT_CONTROLS.has((el.type ?? 'text').toLowerCase()) ? 'control' : 'text';
    const role = el.getAttribute?.('role') ?? '';
    if (tag === 'button' || tag === 'summary' || (tag === 'a' && el.getAttribute?.('href') != null) || CONTROL_ROLES.has(role)) {
      found = 'control';
    }
  }
  return found;
}

export type ShortcutHandler<T extends Shortcut['type']> = (shortcut: Extract<Shortcut, { type: T }>, event: KeyboardEvent) => void;

export interface KeySource {
  addEventListener(type: 'keydown', listener: (event: KeyboardEvent) => void): void;
  removeEventListener(type: 'keydown', listener: (event: KeyboardEvent) => void): void;
}

export function createShortcutHub(source: KeySource, where: (event: KeyboardEvent) => Where) {
  type Handler = (shortcut: Shortcut, event: KeyboardEvent) => void;
  const handlers = new Map<Shortcut['type'], Set<Handler>>();
  let count = 0;

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.defaultPrevented) return;
    const shortcut = shortcutOf(event, where(event));
    if (!shortcut) return;
    const set = handlers.get(shortcut.type);
    if (!set?.size) return;
    event.preventDefault();
    for (const handler of [...set]) handler(shortcut, event);
  };

  return {
    on<T extends Shortcut['type']>(type: T, handler: ShortcutHandler<T>): () => void {
      const set = handlers.get(type) ?? new Set<Handler>();
      handlers.set(type, set);
      const entry = handler as Handler;
      if (set.has(entry)) return () => {};
      set.add(entry);
      if (count++ === 0) source.addEventListener('keydown', onKeyDown);
      return () => {
        if (!set.delete(entry)) return;
        if (--count === 0) source.removeEventListener('keydown', onKeyDown);
      };
    },
  };
}

let pressed: EventTarget | null = null;

function inScroller(node: unknown, axis: 'x' | 'y'): boolean {
  let el = node instanceof Element ? node : null;
  for (; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
    const style = getComputedStyle(el);
    const overflow = axis === 'x' ? style.overflowX : style.overflowY;
    const over = axis === 'x' ? el.scrollWidth > el.clientWidth : el.scrollHeight > el.clientHeight;
    if ((overflow === 'auto' || overflow === 'scroll') && over) return true;
  }
  return false;
}

export function whereOf(event: { target: unknown; key: string }): Where {
  const { target } = event;
  const focus = focusOf(target);
  const key = event.key === 'Spacebar' ? ' ' : event.key;
  if (focus !== 'none' || !(key in NAVIGATION)) return { focus, pageScrolls: false };

  const nowhere = !(target instanceof Element) || target === document.body || target === document.documentElement;
  const from = nowhere ? (pressed instanceof Element && pressed.isConnected ? pressed : null) : target;
  if (inScroller(from, key === 'ArrowLeft' || key === 'ArrowRight' ? 'x' : 'y')) return { focus: 'scroll', pageScrolls: false };
  const root = document.scrollingElement ?? document.documentElement;
  return { focus, pageScrolls: window.matchMedia(NARROW_QUERY).matches && root.scrollHeight > root.clientHeight };
}

let hub: ReturnType<typeof createShortcutHub> | undefined;

export function onShortcut<T extends Shortcut['type']>(type: T, handler: ShortcutHandler<T>): () => void {
  if (!hub) {
    hub = createShortcutHub(window, whereOf);
    document.addEventListener('pointerdown', (event) => void (pressed = event.target), true);
  }
  return hub.on(type, handler);
}
