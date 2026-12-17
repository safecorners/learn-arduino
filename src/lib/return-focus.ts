/** 코드의 값 단추 하나. 값을 바꾸면 단추가 새로 그려져서, 요소 대신 어느 값의 몇 번째 단추인지(0부터)로 들고 있어요. */
export interface CodeButton {
  key: string;
  nth: number;
}

/** 조작 카드를 닫은 방법: Esc, 카드의 닫기 단추, 3D의 빈 곳 */
export type ClosedBy = 'escape' | 'button' | 'stage';

/** 조작 카드를 닫는 순간의 일. 카드와 함께 초점도 사라져서(body로 떨어져요) 닫은 뒤에는 알 수 없어요. */
export interface Closing {
  by: ClosedBy;
  /** 초점이 카드 안에 있었는지 */
  focusInside: boolean;
  /** 카드를 연 값 단추. 3D나 이름표에서 열었으면 null이에요. */
  opened: CodeButton | null;
}

/**
 * 조작 카드를 닫은 뒤 초점을 돌려줄 값 단추예요. 없으면(null) 그 부품의 이름표나 점으로 가요.
 * 카드 안에서 Esc나 닫기 단추로 닫았을 때만 돌려줘요. 3D 화면을 만지고 있었다면 코드로 끌고 가지 않아요.
 */
export function returnButton({ by, focusInside, opened }: Closing): CodeButton | null {
  return by !== 'stage' && focusInside ? opened : null;
}

/** 작은 부품의 목록에서 고른 항목 */
export interface ListItem {
  /** 목록이 든 카드의 id */
  card: string;
  /** 고른 부품의 종류 (board-parts.ts의 kind) */
  kind: string;
}

/** 카드로 보고 있는 것. 무엇으로 열었는지도 들고 있어서, 닫을 때 그 자리로 돌아가요. */
export interface Inspecting {
  /**
   * 수업의 부품(`board-usb`)이면 조작 카드, 보드에 그린 부품 하나(`board:Y1`)나 점퍼선(`wire:0`)이면 설명 카드가 떠요.
   * `small-parts`면 작은 부품의 목록이에요.
   */
  part: string;
  /** 코드의 값 단추로 열었으면 누른 그 단추. 열자마자 그 값의 조절기에 초점을 주고, 닫으면 이 단추로 돌아와요. */
  from?: CodeButton;
  /** 값 단추를 누를 때마다 늘어요. 카드가 이미 열려 있어도 조절기로 다시 가요. */
  nonce?: number;
  /** 목록에서 골라 연 설명 카드면 그 항목. 닫으면 목록으로 돌아가요. */
  back?: ListItem;
  /** 목록으로 돌아온 카드면 초점을 줄 항목의 종류. 목록은 펼쳐져 있어요. */
  at?: string;
}

/** 카드를 닫으면 이어서 보여 줄 카드예요. 목록에서 연 설명 카드면 목록이 든 카드, 나머지는 없어요(null). */
export function cardAfter(closing: Inspecting | null): Inspecting | null {
  return closing?.back ? { part: closing.back.card, at: closing.back.kind } : null;
}
