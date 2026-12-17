import { pinLabel } from '../circuit/pins';
import { BOARD, BOARD_HINT, boardNote, boardTip } from '../lessons/board-parts';
import type { PartInfo, WireInfo } from '../lessons/types';

/** 3D 부품에 마우스를 올렸을 때 뜨는 말풍선의 글 */
export interface Tip {
  name: string;
  about: string;
  /** 이 글이 가리키는 수업의 부품 id. 없으면 누른 것의 설명 카드가 떠요. 그 카드를 열어 둔 동안에는 말풍선을 띄우지 않아요. */
  part?: string;
}

/** 보드에 그린 부품 하나를 가리키는 id의 앞머리 (`board:Y1`) */
const BODY = 'board:';

/** 설계 파일의 부품 이름으로, 보드에 그린 그 부품을 가리키는 id를 만들어요. */
export const bodyId = (layoutName: string) => `${BODY}${layoutName}`;

/** 점퍼선을 가리키는 id의 앞머리. 뒤에는 배선에서의 차례가 와요 (`wire:0`). */
const WIRE = 'wire:';

/** 배선의 몇 번째 점퍼선인지로 그 선을 가리키는 id를 만들어요. */
export const wireId = (index: number) => `${WIRE}${index}`;

/** id로 점퍼선을 찾아요. 점퍼선이 아니거나 이 배선에 없으면 undefined예요. */
export const wireOf = (id: string | null | undefined, wires: readonly WireInfo[]): WireInfo | undefined =>
  id?.startsWith(WIRE) ? wires[Number(id.slice(WIRE.length))] : undefined;

/** 3D 화면에서 가리킬 수 있는 것 하나. object는 3D 물체, within은 그 물체 가운데 닿아야 하는 상자예요. */
export interface Pointable<O, W> {
  id: string;
  object: O;
  within?: W;
  /** false면 올릴 수만 있어요 (말풍선은 뜨지만 눌러도 고르지 않아요). */
  select?: boolean;
}

/**
 * 3D 화면에서 가리킬 수 있는 것의 목록을 만들어요. 앞에 적은 것이 먼저 잡혀요.
 * ① 보드에 그린 부품의 몸체 하나하나: 누르면 그 부품의 설명 카드예요. 큰 부분의 상자 안에 든 작은 부품도 제 이름이 뜨게
 *    맨 앞에 둬요. 이 수업(parts)에 그 부분의 카드가 있으면 올릴 수만 있어요: 누르면 ③에서 그 카드가 골라져요.
 * ② 설명이 구역마다 따로인 부분의 구역(around): 올릴 수만 있어요. 몸체의 둘레(핀 번호가 적힌 자리)에서도
 *    그 구역의 말풍선이 뜨게, 그 부분 전체(③)보다 앞에 둬요. id는 그 구역의 몸체와 같아요 (bodyId).
 * ③ 수업의 부품(picks): 보드 위의 한 부분(within)이 보드 전체보다 먼저 잡히게 앞에 둬요.
 * ④ 점퍼선(wires): 배선의 차례대로예요. 다른 것과 겹치지 않아서 어디에 둬도 같아요.
 * ⑤ 보드 전체의 카드가 없는 수업이면 기판: 올릴 수만 있어요. 부품이 없는 자리에서 안내 글이 떠요.
 */
export function pointables<O, W>({
  bodies,
  picks,
  board,
  parts,
  around = [],
  wires = [],
}: {
  bodies: readonly { name: string; object: O }[];
  picks: readonly Pointable<O, W>[];
  board: O;
  parts: readonly PartInfo[];
  around?: readonly Pointable<O, W>[];
  wires?: readonly O[];
}): Pointable<O, W>[] {
  const list: Pointable<O, W>[] = [
    ...bodies.map(({ name, object }) => ({ id: bodyId(name), object, ...(cardOf(name, parts) && { select: false }) })),
    ...around.map((area) => ({ ...area, select: false })),
    ...[...picks].sort((a, b) => Number(Boolean(b.within)) - Number(Boolean(a.within))),
    ...wires.map((object, i) => ({ id: wireId(i), object })),
  ];
  if (!picks.some((pick) => pick.id === BOARD.id)) list.push({ id: BOARD.id, object: board, select: false });
  return list;
}

/** 보드에 그린 부품을 품은 이 수업의 카드. 없으면 undefined예요. */
const cardOf = (layoutName: string, parts: readonly PartInfo[]) => parts.find((part) => part.onBoard?.includes(layoutName));

/** 점퍼선의 이름 (예: "빨강 점퍼선") */
const wireName = (wire: WireInfo) => `${wire.colorName} 점퍼선`;

/**
 * 누른 것의 id로 설명 카드에 적을 것을 만들어요. 카드가 있는 부분이거나 모르는 것이면 null이에요.
 * - `board:Y1`: 작은 부품, 그리고 이 수업에 카드가 없는 보드의 부분. 같은 종류가 여럿이어도 누른 부품 하나를 가리켜요.
 * - `wire:0`: 점퍼선과 그 선이 하는 일
 */
export function noteOf(id: string, parts: readonly PartInfo[], wires: readonly WireInfo[] = []): PartInfo | null {
  const wire = wireOf(id, wires);
  if (wire) return { id, name: wireName(wire), icon: 'wire', about: wire.note };
  if (!id.startsWith(BODY)) return null;
  const layoutName = id.slice(BODY.length);
  const note = cardOf(layoutName, parts) ? null : boardNote(layoutName);
  return note && { id, ...note, onBoard: [layoutName] };
}

/**
 * 올린 것의 id로 말풍선의 글을 찾아요. 글이 없으면 null이에요.
 * - `board`: 부품이 없는 기판. 어느 수업에서나 보드의 이름과 쓰는 법의 안내가 떠요 (카드의 설명이 아니에요).
 * - `board:<설계 파일의 부품 이름>`: 보드 위의 부품 하나. 이 수업에 그 부분의 카드가 있으면 카드와 같은 글이에요.
 *   설명이 구역마다 따로인 부분(디지털 핀의 두 줄)은 그 구역의 이름과 설명이고, 가리키는 카드는 그 부분의 것이에요.
 * - `wire:0`: 점퍼선. 잇는 두 곳을 적어요.
 * - 그 밖: 수업의 부품 id. 제 설명이 없는 부분(구역마다 설명이 따로인 부분)은 글이 없어요.
 */
export function tipOf(id: string, parts: readonly PartInfo[], wires: readonly WireInfo[] = []): Tip | null {
  const wire = wireOf(id, wires);
  if (wire) return { name: wireName(wire), about: `${pinLabel(wire.pin)} → ${wire.to}` };
  if (id === BOARD.id) return { name: BOARD.name, about: BOARD_HINT, part: BOARD.id };
  if (id.startsWith(BODY)) {
    const layoutName = id.slice(BODY.length);
    const carded = cardOf(layoutName, parts);
    if (!carded) return boardTip(layoutName);
    const area = carded.areas?.find((candidate) => candidate.onBoard.includes(layoutName));
    return told(area ?? carded, carded.id);
  }
  const part = parts.find((candidate) => candidate.id === id);
  return part ? told(part, part.id) : null;
}

/** 이름과 설명이 있는 것으로 말풍선의 글을 만들어요. 설명이 없으면 말풍선도 없어요. */
function told(from: { name: string; about?: string }, part: string): Tip | null {
  return from.about ? { name: from.name, about: from.about, part } : null;
}

/** 말풍선과 마우스 사이의 틈 (px) */
const GAP = 14;
/** 말풍선과 3D 화면 가장자리 사이에 남기는 틈 (px) */
const EDGE = 6;

/**
 * 말풍선의 왼쪽 위 자리를 정해요. 마우스의 오른쪽 아래에 두고, 3D 화면 밖으로 나가면 반대쪽으로 뒤집어요.
 * 뒤집어도 넘치면(화면이 아주 좁을 때) 화면 안으로 밀어 넣어요.
 */
export function placeTip(
  point: { x: number; y: number },
  size: { width: number; height: number },
  bounds: { width: number; height: number },
): { x: number; y: number } {
  const along = (at: number, length: number, room: number) => {
    const after = at + GAP;
    const flipped = after + length > room - EDGE ? at - GAP - length : after;
    return Math.max(EDGE, Math.min(flipped, room - EDGE - length));
  };
  return { x: along(point.x, size.width, bounds.width), y: along(point.y, size.height, bounds.height) };
}
