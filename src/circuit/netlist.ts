import { holeExists, holeName, stripOf, type Hole } from '../scene/grid';
import type { Circuit } from './types';

export interface NetIssue {
  kind: 'no-hole' | 'taken' | 'shorted-part' | 'mixed-nets' | 'floating';
  at: string;
  detail: string;
}

interface Occupant {
  hole: Hole;
  what: string;
  wireNet?: string;
}

export function checkBreadboard(circuit: Circuit): NetIssue[] {
  const issues: NetIssue[] = [];
  const occupants: Occupant[] = [];

  for (const [name, spec] of Object.entries(circuit)) {
    const { leads, legs } = spec.footprint('breadboard');
    for (const lead of leads) {
      const what = `${name}.${lead.id} 선`;
      if (lead.hole) occupants.push({ hole: lead.hole, what, wireNet: lead.net });
      else issues.push({ kind: 'no-hole', at: what, detail: `${what}을 꽂을 구멍이 정해지지 않았어요.` });
    }
    for (const leg of legs) {
      const what = `${name}의 ${leg.part}`;
      for (const hole of leg.holes) occupants.push({ hole, what });
      const strips = leg.holes.filter(holeExists).map(stripOf);
      if (new Set(strips).size < strips.length) {
        issues.push({ kind: 'shorted-part', at: strips[0], detail: `${what}의 다리들이 같은 묶음에 꽂혀 있어요.` });
      }
    }
  }

  const byHole = new Map<string, Occupant>();
  const byStrip = new Map<string, Occupant[]>();
  for (const occupant of occupants) {
    const at = holeName(occupant.hole);
    if (!holeExists(occupant.hole)) {
      issues.push({ kind: 'no-hole', at, detail: `${occupant.what}: ${at}는 없는 구멍이에요.` });
      continue;
    }
    const other = byHole.get(at);
    if (other) issues.push({ kind: 'taken', at, detail: `${at}에 ${other.what}와 ${occupant.what}가 함께 꽂혀 있어요.` });
    byHole.set(at, occupant);
    const strip = stripOf(occupant.hole);
    byStrip.set(strip, [...(byStrip.get(strip) ?? []), occupant]);
  }

  for (const [strip, items] of byStrip) {
    const nets = new Set(items.flatMap((item) => (item.wireNet ? [item.wireNet] : [])));
    if (nets.size > 1) {
      issues.push({ kind: 'mixed-nets', at: strip, detail: `${[...nets].join(', ')}가 한 묶음에서 만나요.` });
    }
    if (items.length < 2) {
      issues.push({ kind: 'floating', at: strip, detail: `${items[0].what}가 어디에도 이어지지 않았어요.` });
    }
  }
  return issues;
}
