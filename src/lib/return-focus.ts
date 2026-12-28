export interface CodeButton {
  key: string;
  nth: number;
}

export type ClosedBy = 'escape' | 'button' | 'stage';

export interface Closing {
  by: ClosedBy;
  focusInside: boolean;
  opened: CodeButton | null;
}

export function returnButton({ by, focusInside, opened }: Closing): CodeButton | null {
  return by !== 'stage' && focusInside ? opened : null;
}

export interface SmallPartListItem {
  card: string;
  kind: string;
}

export interface Inspecting {
  part: string;
  from?: CodeButton;
  refocusNonce?: number;
  back?: SmallPartListItem;
  pickedKind?: string;
}

export function cardAfter(closing: Inspecting | null): Inspecting | null {
  return closing?.back ? { part: closing.back.card, pickedKind: closing.back.kind } : null;
}
