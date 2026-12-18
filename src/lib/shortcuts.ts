/**
 * 키보드 단축키예요. 어느 키가 무슨 일을 하는지, 언제 다른 조작에 양보하는지를 여기 한곳에서 정하고,
 * 창의 keydown도 여기 한곳에서만 들어요. 받는 쪽은 onShortcut()으로 할 일의 종류를 구독해요.
 * 판정(shortcutOf, focusOf, steerOf)은 화면(DOM)을 건드리지 않아서 테스트로 확인할 수 있어요.
 */

/** 3D 시점을 움직이는 방향: x 오른쪽(+) · 왼쪽(−), y 위(+) · 아래(−), turn 왼쪽으로 끌 때의 회전(+), zoom 확대(+) */
export type SteerAxis = 'x' | 'y' | 'turn' | 'zoom';

export type Shortcut =
  /** 이전(-1), 다음(+1) 수업 */
  | { type: 'lesson'; step: -1 | 1 }
  /** 스케치 실행 · 멈춤 */
  | { type: 'run' }
  /** 3D 화면을 처음 시점으로 */
  | { type: 'reset' }
  /** 점퍼선의 전류 흐름(구슬과 신호 꼬리표)을 켜고 꺼요. */
  | { type: 'flow' }
  /** 누르고 있는 동안 3D 시점을 움직여요. */
  | { type: 'steer'; axis: SteerAxis; sign: -1 | 1 };

/**
 * 키 이벤트가 일어난 곳의 종류.
 * - text: 글을 쓰는 칸. 모든 키가 그 칸의 것이에요.
 * - control: Space · 방향키 · Home을 스스로 쓰는 조절기 (단추, 링크, 슬라이더, 탭, 체크 칸)
 * - scroll: 넘쳐서 스크롤되는 영역 (수업 정보, 코드 칸, 실행 기록, 조작 카드의 몸통). 그 키로 스크롤해요.
 * - none: 그 밖
 */
export type Focus = 'text' | 'control' | 'scroll' | 'none';

export interface Where {
  focus: Focus;
  /** 페이지 자체가 세로로 스크롤되는지 (좁은 배치). 그러면 방향키, Space, Home은 브라우저의 페이지 스크롤에 맡겨요. */
  pageScrolls: boolean;
}

/** KeyboardEvent에서 판정에 쓰는 것만 */
export interface KeyInput {
  key: string;
  /** 자판의 자리 (KeyW, ArrowUp …). 한글 입력 상태에서도 글자 키를 알아보려고 써요. */
  code?: string;
  metaKey?: boolean;
  ctrlKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
}

/** 좁은 배치의 조건. globals.css의 @media (max-width: 1100px)와 같아요 (테스트가 확인해요). */
export const NARROW_QUERY = '(max-width: 1100px)';

const steer = (axis: SteerAxis, sign: -1 | 1): Shortcut => ({ type: 'steer', axis, sign });

/**
 * 글자 키: 어디에 초점이 있어도(글 쓰는 칸만 빼고) 들어요. 자판의 자리로 알아봐서 한글 입력 상태에서도 듣고,
 * 자판 배열이 달라도(AZERTY, 드보락) 손이 놓이는 자리는 같아요. 그 배열에서는 글쇠에 적힌 글자가 다를 수 있어요.
 */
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

/** 기호 키: 찍히는 글자로 알아봐요. +는 Shift 없이 누른 =도 받아요. */
const SYMBOLS: Record<string, Shortcut> = {
  '[': { type: 'lesson', step: -1 },
  ']': { type: 'lesson', step: 1 },
  '+': steer('zoom', 1),
  '=': steer('zoom', 1),
  '-': steer('zoom', -1),
};

/**
 * 브라우저가 조절기와 스크롤에 쓰는 키. 초점이 조절기나 스크롤되는 영역에 있거나, 페이지가 스크롤되거나,
 * Shift와 함께 누르면 양보해요.
 */
const NAVIGATION: Record<string, Shortcut> = {
  ArrowUp: steer('y', 1),
  ArrowDown: steer('y', -1),
  ArrowLeft: steer('x', -1),
  ArrowRight: steer('x', 1),
  Home: { type: 'reset' },
  ' ': { type: 'run' },
};

/** 이 키가 지금 무슨 일을 하는지. 단축키가 아니거나 다른 조작에 양보할 때는 null이에요. */
export function shortcutOf(input: KeyInput, where: Where): Shortcut | null {
  if (where.focus === 'text') return null;
  // 새로 고침(⌘R), 복사(Ctrl+C) 같은 조합은 브라우저의 것이에요.
  if (input.metaKey) return null;
  // [ 와 ]를 AltGr(Ctrl+Alt)이나 Option과 함께 쳐야 하는 자판이 있어요. 이 둘만 Alt와 함께 와도 받아요.
  // 그런 자판은 자리가 제각각이라(독일어는 숫자 8과 9, 스페인어는 [ 와 ] 자리) 자리로는 가리지 않아요.
  const bracket = input.key === '[' || input.key === ']';
  if ((input.ctrlKey || input.altKey) && !(bracket && input.altKey)) return null;

  // 자리를 알 수 없을 때(code가 없는 이벤트)만 찍힌 글자로 알아봐요. 둘 다 보면 한 동작에 글쇠가 둘 걸리는 자판이 생겨요.
  const letter = input.code ? LETTERS[input.code] : input.key.length === 1 ? LETTERS[`Key${input.key.toUpperCase()}`] : undefined;
  if (letter) return letter;
  // 숫자판의 +와 −
  if (input.code === 'NumpadAdd') return steer('zoom', 1);
  if (input.code === 'NumpadSubtract') return steer('zoom', -1);
  const symbol = SYMBOLS[input.key];
  if (symbol) return symbol;

  const navigation = NAVIGATION[input.key === 'Spacebar' ? ' ' : input.key];
  if (!navigation) return null;
  // Shift와 함께면 고른 글을 넓히거나(방향키, Home) 위로 스크롤하는(Space) 키예요.
  if (input.shiftKey) return null;
  if (where.focus !== 'none' || where.pageScrolls) return null;
  return navigation;
}

/**
 * 누르고 있는 시점 키들을 축마다 하나의 방향으로 모아요. 같은 쪽 키(W와 ↑)는 여럿이어도 하나로 치고,
 * 반대쪽 키가 함께 눌려 있으면 그 축은 멈춰요. 누른 순서와 상관없어요. 움직일 것이 없으면 null이에요.
 */
export function steerOf(held: Iterable<{ axis: SteerAxis; sign: number }>): Record<SteerAxis, number> | null {
  const plus = new Set<SteerAxis>();
  const minus = new Set<SteerAxis>();
  for (const { axis, sign } of held) (sign > 0 ? plus : minus).add(axis);
  const of = (axis: SteerAxis) => Number(plus.has(axis)) - Number(minus.has(axis));
  const sum = { x: of('x'), y: of('y'), turn: of('turn'), zoom: of('zoom') };
  return sum.x || sum.y || sum.turn || sum.zoom ? sum : null;
}

/** focusOf()가 보는 요소의 모양. 테스트에서는 이 모양의 값만 넘겨요. */
export interface FocusTarget {
  tagName?: string;
  type?: string;
  isContentEditable?: boolean;
  getAttribute?(name: string): string | null;
  parentElement?: FocusTarget | null;
}

/** 글자를 받지 않는 input. 나머지 input은 글을 쓰는 칸으로 봐요. */
const INPUT_CONTROLS = new Set(['range', 'checkbox', 'radio', 'button', 'submit', 'reset', 'color', 'file', 'image']);
/** Space · 방향키 · Home을 스스로 쓰는 역할 */
const CONTROL_ROLES = new Set(['button', 'link', 'tab', 'slider', 'separator', 'checkbox', 'radio', 'switch', 'menuitem', 'option']);

/**
 * 키 이벤트가 일어난 곳(event.target)이 글 쓰는 칸인지 조절기인지. 안쪽 요소에서 일어났으면 감싼 조절기를 따라요.
 * 스크롤되는 영역인지는 화면을 재야 알 수 있어서 whereOf()가 더해요.
 */
export function focusOf(target: unknown): Exclude<Focus, 'scroll'> {
  let found: Exclude<Focus, 'scroll'> = 'none';
  let el = target as FocusTarget | null | undefined;
  for (let depth = 0; el && typeof el === 'object' && depth < 40; depth++, el = el.parentElement) {
    const tag = el.tagName?.toLowerCase();
    if (!tag) break;
    if (el.isContentEditable) return 'text';
    // select는 글자를 치면 그 글자로 시작하는 항목으로 옮겨 가서, 글 쓰는 칸처럼 모든 키를 양보해요.
    if (tag === 'textarea' || tag === 'select') return 'text';
    if (tag === 'input') return INPUT_CONTROLS.has((el.type ?? 'text').toLowerCase()) ? 'control' : 'text';
    const role = el.getAttribute?.('role') ?? '';
    if (tag === 'button' || tag === 'summary' || (tag === 'a' && el.getAttribute?.('href') != null) || CONTROL_ROLES.has(role)) {
      found = 'control';
    }
  }
  return found;
}

/** 단축키를 받는 쪽. 누르고 있어서 되풀이되는 키(event.repeat)도 오니까, 한 번만 들을 일은 받는 쪽이 걸러요. */
export type ShortcutHandler<T extends Shortcut['type']> = (shortcut: Extract<Shortcut, { type: T }>, event: KeyboardEvent) => void;

/** keydown을 들을 곳 (창). 테스트에서는 흉내 낸 것을 넘겨요. */
export interface KeySource {
  addEventListener(type: 'keydown', listener: (event: KeyboardEvent) => void): void;
  removeEventListener(type: 'keydown', listener: (event: KeyboardEvent) => void): void;
}

/**
 * keydown을 한곳에서 듣고, 판정한 단축키를 그 종류를 구독한 쪽에 나눠 줘요.
 * 받는 쪽이 있는 단축키만 브라우저의 기본 동작(스크롤)을 막아요. 받는 쪽이 없으면 키를 건드리지 않아요.
 */
export function createShortcutHub(source: KeySource, where: (event: KeyboardEvent) => Where) {
  type Handler = (shortcut: Shortcut, event: KeyboardEvent) => void;
  const handlers = new Map<Shortcut['type'], Set<Handler>>();
  let count = 0;

  const onKeyDown = (event: KeyboardEvent) => {
    // 다른 곳(조절기의 키 처리)이 이미 쓴 키는 건드리지 않아요.
    if (event.defaultPrevented) return;
    const shortcut = shortcutOf(event, where(event));
    if (!shortcut) return;
    const set = handlers.get(shortcut.type);
    if (!set?.size) return;
    event.preventDefault();
    for (const handler of [...set]) handler(shortcut, event);
  };

  return {
    /** type 종류의 단축키를 받아요. 돌려주는 함수를 부르면 그만 받아요. */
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

/** 마지막으로 누른 곳. 초점이 아무 데도 없을 때 브라우저가 키보드로 스크롤하는 곳이에요. */
let pressed: EventTarget | null = null;

/**
 * node나 그 조상 가운데 넘쳐서 그 방향(x 가로, y 세로)으로 스크롤되는 영역이 있는지.
 * 페이지 자체(body, html)는 보지 않아요.
 */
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

/** 키 이벤트가 일어난 곳: 초점이 있는 곳의 종류와, 페이지가 세로로 스크롤되는지 (브라우저에서만 불러요) */
export function whereOf(event: { target: unknown; key: string }): Where {
  const { target } = event;
  const focus = focusOf(target);
  // 스크롤되는지는 조절기와 스크롤에 쓰는 키(방향키, Space, Home)에서만 물어요. 그 밖의 키와 글자 키의 되풀이마다
  // 화면을 재지 않아요. 초점이 이미 조절기나 글 쓰는 칸에 있으면 어차피 양보하니 잴 것이 없어요.
  const key = event.key === 'Spacebar' ? ' ' : event.key;
  if (focus !== 'none' || !(key in NAVIGATION)) return { focus, pageScrolls: false };

  // 초점이 아무 데도 없으면(body) 브라우저는 마지막으로 누른 곳을 스크롤해요. 같은 곳을 봐요.
  const nowhere = !(target instanceof Element) || target === document.body || target === document.documentElement;
  const from = nowhere ? (pressed instanceof Element && pressed.isConnected ? pressed : null) : target;
  // 왼쪽 · 오른쪽 방향키는 가로로 넘치는 영역(좁은 배치의 수업 목록 띠)을, 나머지는 세로로 넘치는 영역을 스크롤해요.
  if (inScroller(from, key === 'ArrowLeft' || key === 'ArrowRight' ? 'x' : 'y')) return { focus: 'scroll', pageScrolls: false };
  const root = document.scrollingElement ?? document.documentElement;
  // 좁은 배치라도 목록과 패널을 접어 페이지가 넘치지 않으면 스크롤할 것이 없어요.
  return { focus, pageScrolls: window.matchMedia(NARROW_QUERY).matches && root.scrollHeight > root.clientHeight };
}

let hub: ReturnType<typeof createShortcutHub> | undefined;

/**
 * 창에서 누른 단축키 가운데 type 종류를 받아요 (브라우저에서만 불러요). 돌려주는 함수를 부르면 그만 받아요.
 * 양보 규칙(글 쓰는 칸, 조절기, 스크롤되는 영역, 조합 키)을 지난 키만 오고, 온 키는 기본 동작이 이미 막혀 있어요.
 */
export function onShortcut<T extends Shortcut['type']>(type: T, handler: ShortcutHandler<T>): () => void {
  if (!hub) {
    hub = createShortcutHub(window, whereOf);
    document.addEventListener('pointerdown', (event) => void (pressed = event.target), true);
  }
  return hub.on(type, handler);
}
