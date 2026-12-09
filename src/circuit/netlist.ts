import { holeExists, holeName, stripOf, type Hole } from '../scene/grid';
import type { Circuit } from './types';

/** 브레드보드 회로에서 찾은 잘못 */
export interface NetIssue {
  kind: 'no-hole' | 'taken' | 'shorted-part' | 'mixed-nets' | 'floating';
  /** 구멍 이름(a10) 또는 묶음 이름 */
  at: string;
  detail: string;
}

/** 구멍에 꽂힌 것: 부품의 다리 또는 점퍼선 */
interface Insert {
  hole: Hole;
  what: string;
  /** 점퍼선이면 이어진 보드 연결점 */
  net?: string;
  /** 회로에 쓰지 않는 다리 */
  spare?: boolean;
}

/**
 * 브레드보드 보기의 회로가 실제로 따라 꽂을 수 있는 회로인지 검사해요.
 * - no-hole: 없는 구멍에 꽂았어요 (또는 점퍼선에 구멍이 없어요).
 * - taken: 한 구멍에 둘을 꽂았어요.
 * - shorted-part: 부품의 다리들이 같은 묶음에 꽂혀 부품을 건너뛰어요.
 * - mixed-nets: 서로 다른 보드 연결점의 선이 한 묶음에서 만나요 (단락).
 * - floating: 묶음에 하나만 꽂혀 있어서 어디에도 이어지지 않아요.
 *
 * 부품이 회로에 쓰지 않는 다리(Leg.spare)는 구멍을 차지하는 것으로만 쳐요:
 * 다른 것과 겹치면 taken이지만, 혼자 꽂혀 있어도 floating이 아니에요.
 */
export function checkBreadboard(circuit: Circuit): NetIssue[] {
  const issues: NetIssue[] = [];
  const inserts: Insert[] = [];

  for (const [name, spec] of Object.entries(circuit)) {
    const { leads, legs, standalone } = spec.footprint('breadboard');
    for (const lead of leads) {
      const what = `${name}.${lead.id} 선`;
      // 레일에서 시작하는 선은 그 구멍에도 꽂혀 있어요.
      if (lead.from) inserts.push({ hole: lead.from, what, net: lead.net });
      if (lead.hole) inserts.push({ hole: lead.hole, what, net: lead.net });
      // 브레드보드에 꽂지 않는 부품(서보 등)의 선은 부품의 단자에 꽂혀요.
      else if (!standalone) issues.push({ kind: 'no-hole', at: what, detail: `${what}을 꽂을 구멍이 정해지지 않았어요.` });
    }
    for (const leg of legs) {
      const what = `${name}의 ${leg.part}`;
      for (const hole of leg.holes) inserts.push({ hole, what });
      for (const hole of leg.spare ?? []) inserts.push({ hole, what: `${what}(쓰지 않는 다리)`, spare: true });
      const strips = leg.holes.filter(holeExists).map(stripOf);
      if (new Set(strips).size < strips.length) {
        issues.push({ kind: 'shorted-part', at: strips[0], detail: `${what}의 다리들이 같은 묶음에 꽂혀 있어요.` });
      }
    }
  }

  const byHole = new Map<string, Insert>();
  const byStrip = new Map<string, Insert[]>();
  for (const insert of inserts) {
    const at = holeName(insert.hole);
    if (!holeExists(insert.hole)) {
      issues.push({ kind: 'no-hole', at, detail: `${insert.what}: ${at}는 없는 구멍이에요.` });
      continue;
    }
    const other = byHole.get(at);
    if (other) issues.push({ kind: 'taken', at, detail: `${at}에 ${other.what}와 ${insert.what}가 함께 꽂혀 있어요.` });
    byHole.set(at, insert);
    const strip = stripOf(insert.hole);
    byStrip.set(strip, [...(byStrip.get(strip) ?? []), insert]);
  }

  for (const [strip, items] of byStrip) {
    const nets = new Set(items.flatMap((item) => (item.net ? [item.net] : [])));
    if (nets.size > 1) {
      issues.push({ kind: 'mixed-nets', at: strip, detail: `${[...nets].join(', ')}가 한 묶음에서 만나요.` });
    }
    if (items.length < 2 && !items[0].spare) {
      issues.push({ kind: 'floating', at: strip, detail: `${items[0].what}가 어디에도 이어지지 않았어요.` });
    }
  }
  return issues;
}
