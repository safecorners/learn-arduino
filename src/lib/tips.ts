import { pinLabel } from '../circuit/pins';
import { BOARD, BOARD_HINT, boardNote, boardTip } from '../lessons/board-parts';
import type { PartInfo, WireInfo } from '../lessons/types';

export interface Tip {
  name: string;
  about: string;
  part?: string;
}

const BODY = 'board:';

export const bodyId = (layoutName: string) => `${BODY}${layoutName}`;

const WIRE = 'wire:';

export const wireId = (index: number) => `${WIRE}${index}`;

export const wireOf = (id: string | null | undefined, wires: readonly WireInfo[]): WireInfo | undefined =>
  id?.startsWith(WIRE) ? wires[Number(id.slice(WIRE.length))] : undefined;

export interface Pointable<O, W> {
  id: string;
  object: O;
  within?: W;
  select?: boolean;
}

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

const cardOf = (layoutName: string, parts: readonly PartInfo[]) => parts.find((part) => part.onBoard?.includes(layoutName));

const wireName = (wire: WireInfo) => `${wire.colorName} 점퍼선`;

export function noteOf(id: string, parts: readonly PartInfo[], wires: readonly WireInfo[] = []): PartInfo | null {
  const wire = wireOf(id, wires);
  if (wire) return { id, name: wireName(wire), icon: 'wire', about: wire.note };
  if (!id.startsWith(BODY)) return null;
  const layoutName = id.slice(BODY.length);
  const note = cardOf(layoutName, parts) ? null : boardNote(layoutName);
  return note && { id, ...note, onBoard: [layoutName] };
}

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

function told(from: { name: string; about?: string }, part: string): Tip | null {
  return from.about ? { name: from.name, about: from.about, part } : null;
}

const GAP = 14;
const EDGE = 6;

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
