import { pinLabel } from '../circuit/pins';
import { BOARD, BOARD_HINT, boardNote, boardTip } from '../lessons/board-parts';
import type { PartInfo, WireInfo } from '../lessons/types';

export interface Tip {
  name: string;
  about: string;
  part?: string;
}

const BODY_ID_PREFIX = 'board:';

export const bodyId = (layoutName: string) => `${BODY_ID_PREFIX}${layoutName}`;

const WIRE_ID_PREFIX = 'wire:';

export const wireId = (index: number) => `${WIRE_ID_PREFIX}${index}`;

export const wireOf = (id: string | null | undefined, wires: readonly WireInfo[]): WireInfo | undefined =>
  id?.startsWith(WIRE_ID_PREFIX) ? wires[Number(id.slice(WIRE_ID_PREFIX.length))] : undefined;

export interface Pointable<O, Box> {
  id: string;
  object: O;
  within?: Box;
  selectable?: boolean;
}

const HOVER_ONLY = { selectable: false } as const;

export function pointables<O, Box>({
  bodies,
  picks,
  board,
  parts,
  around = [],
  wires = [],
}: {
  bodies: readonly { name: string; object: O }[];
  picks: readonly Pointable<O, Box>[];
  board: O;
  parts: readonly PartInfo[];
  around?: readonly Pointable<O, Box>[];
  wires?: readonly O[];
}): Pointable<O, Box>[] {
  const boardRegionsFirst = [...picks].sort((a, b) => Number(Boolean(b.within)) - Number(Boolean(a.within)));
  const list: Pointable<O, Box>[] = [
    ...bodies.map(({ name, object }) => ({ id: bodyId(name), object, ...(cardOf(name, parts) && HOVER_ONLY) })),
    ...around.map((area) => ({ ...area, ...HOVER_ONLY })),
    ...boardRegionsFirst,
    ...wires.map((object, i) => ({ id: wireId(i), object })),
  ];
  if (!picks.some((pick) => pick.id === BOARD.id)) list.push({ id: BOARD.id, object: board, ...HOVER_ONLY });
  return list;
}

const cardOf = (layoutName: string, parts: readonly PartInfo[]) => parts.find((part) => part.onBoard?.includes(layoutName));

const wireName = (wire: WireInfo) => `${wire.colorName} 점퍼선`;

export function noteOf(id: string, parts: readonly PartInfo[], wires: readonly WireInfo[] = []): PartInfo | null {
  const wire = wireOf(id, wires);
  if (wire) return { id, name: wireName(wire), icon: 'wire', about: wire.note };
  if (!id.startsWith(BODY_ID_PREFIX)) return null;
  const layoutName = id.slice(BODY_ID_PREFIX.length);
  const note = cardOf(layoutName, parts) ? null : boardNote(layoutName);
  return note && { id, ...note, onBoard: [layoutName] };
}

export function tipOf(id: string, parts: readonly PartInfo[], wires: readonly WireInfo[] = []): Tip | null {
  const wire = wireOf(id, wires);
  if (wire) return { name: wireName(wire), about: `${pinLabel(wire.pin)} → ${wire.to}` };
  if (id === BOARD.id) return { name: BOARD.name, about: BOARD_HINT, part: BOARD.id };
  if (id.startsWith(BODY_ID_PREFIX)) {
    const layoutName = id.slice(BODY_ID_PREFIX.length);
    const carded = cardOf(layoutName, parts);
    if (!carded) return boardTip(layoutName);
    const area = carded.areas?.find((candidate) => candidate.onBoard.includes(layoutName));
    return tipFrom(area ?? carded, carded.id);
  }
  const part = parts.find((candidate) => candidate.id === id);
  return part ? tipFrom(part, part.id) : null;
}

function tipFrom(source: { name: string; about?: string }, cardId: string): Tip | null {
  return source.about ? { name: source.name, about: source.about, part: cardId } : null;
}

const POINTER_GAP_PX = 14;
const EDGE_GAP_PX = 6;

export function placeTip(
  point: { x: number; y: number },
  size: { width: number; height: number },
  bounds: { width: number; height: number },
): { x: number; y: number } {
  const along = (at: number, length: number, room: number) => {
    const after = at + POINTER_GAP_PX;
    const flipped = after + length > room - EDGE_GAP_PX ? at - POINTER_GAP_PX - length : after;
    return Math.max(EDGE_GAP_PX, Math.min(flipped, room - EDGE_GAP_PX - length));
  };
  return { x: along(point.x, size.width, bounds.width), y: along(point.y, size.height, bounds.height) };
}
