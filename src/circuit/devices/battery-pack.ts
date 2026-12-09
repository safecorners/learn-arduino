import * as THREE from 'three';
import { createBatteryPack, type BatteryPin } from '../../scene/battery';
import type { DeviceSpec, Footprint } from '../types';

export interface BatteryPackOptions {
  /** 건전지 팩의 + 선과 − 선을 꽂는 뒤쪽 레일의 칸 (기본 28, 오른쪽 끝) */
  railAt?: number;
  /** 보드의 GND에서 오는 공통 GND 선을 꽂는 − 레일의 칸 (기본 4) */
  groundAt?: number;
  /** 건전지 팩을 놓는 자리 (바닥 가운데, 월드 좌표 x, z) */
  spot?: [number, number];
  /** 세로축으로 돌린 각도(라디안). 기본은 단자가 앞(브레드보드 쪽)을 보도록 90°예요. */
  turn?: number;
}

/**
 * AA 건전지 4개(6V)짜리 건전지 팩이에요. 서보처럼 전류를 많이 쓰는 부품에 보드의 5V 대신 전원을 줘요.
 * + 선과 − 선을 브레드보드 뒤쪽 전원 레일에 꽂고, 보드의 GND를 − 레일에 이어 기준(0V)을 맞춰요(공통 GND).
 * + 레일은 보드의 5V와 잇지 않아요. 브레드보드에 꽂는 부품이 아니라서 두 보기에서 같아요.
 */
export function batteryPack({ railAt = 28, groundAt = 4, spot = [104, -52], turn = Math.PI / 2 }: BatteryPackOptions = {}): DeviceSpec<null> {
  const footprint: Footprint = {
    leads: [
      {
        id: 'plus',
        net: 'BAT',
        from: { col: railAt, row: 'top+' },
        to: '건전지 팩 +',
        note: '건전지 팩의 6V를 뒤쪽 + 레일에 나눠 줘요. 이 레일은 보드의 5V와 잇지 않아요.',
      },
      {
        id: 'minus',
        net: 'GND',
        // + 선과 떨어뜨려 꽂아요. 두 선의 끝이 겹치지 않아요.
        from: { col: railAt - 3, row: 'top-' },
        to: '건전지 팩 −',
        note: '서보를 지난 전류가 건전지 팩으로 돌아가는 길이에요.',
      },
      {
        id: 'common',
        net: 'GND',
        hole: { col: groundAt, row: 'top-' },
        to: '− 레일 (공통 GND)',
        note: '보드와 건전지 팩의 기준(0V)을 맞춰요. 이 선이 없으면 서보가 보드의 신호를 제대로 알아듣지 못해요.',
      },
    ],
    legs: [],
    intro:
      '건전지 팩(6V)의 +와 −는 뒤쪽 전원 레일에 꽂고, 보드의 GND를 − 레일에 이어요(공통 GND). +는 보드의 5V에 잇지 않아요.',
    card: { name: '건전지 팩', icon: 'battery', about: 'AA 건전지 4개(6V)로 서보에 전원을 따로 줘요.' },
    ground: 'digital',
    standalone: true,
  };

  return {
    footprint: () => footprint,
    create: () => ({
      handle: null,
      reset() {},
      build() {
        const pack = createBatteryPack();
        pack.group.position.set(spot[0], 0, spot[1]);
        pack.group.rotation.y = turn;
        return {
          object: pack.group,
          socket: (lead) => (lead === 'plus' || lead === 'minus' ? pack.socket(lead as BatteryPin) : new THREE.Vector3()),
        };
      },
    }),
  };
}
