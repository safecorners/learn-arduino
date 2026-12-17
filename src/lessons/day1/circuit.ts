import { trafficLight } from '../../circuit/devices/traffic';
import { circuitLesson } from '../types';

/**
 * 1일차 첫 단계: 코드 없이 LED를 켜는 닫힌 회로.
 * 브레드보드 보기는 5V → 220Ω 저항 → LED → GND, 모듈 보기는 신호등 모듈의 R → 5V, GND → GND예요.
 */
export const circuit = circuitLesson({
  id: 'circuit',
  title: '전기가 흐르는 길 만들기',
  tag: '회로 기초',
  summary:
    '코딩 없이 LED를 켜고, 회로가 이어진 길을 찾아요. 전기가 흐르려면 전원(5V)에서 출발해 부품을 지나 GND로 돌아오는 닫힌 길이 필요해요.',
  tips: [
    '3D 화면에서 "UNO 보드" 이름표를 누르고 "USB 전원"을 켜면 `5V`에서 나온 전류가 저항과 LED를 지나 `GND`로 돌아와요.',
    '"풀어 볼 연결"에서 선 하나를 빼 보세요. 길이 한 군데만 끊겨도 LED가 꺼져요.',
    'LED에는 방향이 있어요. 긴 다리가 +이고, 몸통의 평평한 쪽(짧은 다리)이 −예요.',
    '낱개 LED에는 전류를 줄여 줄 220Ω 저항이 필요해요. 신호등 모듈에는 저항이 들어 있어요.',
    '브레드보드는 같은 묶음의 구멍 5개가 안에서 이어져 있고, 가운데 홈의 양쪽은 떨어져 있어요.',
    '실제로 배선을 바꿀 때는 먼저 USB 전원을 빼요. `5V`와 `GND`를 직접 잇지 않아요.',
  ],
  checks: [
    { id: 'circuit-1', label: '전원을 분리하고 LED 극성·저항·GND 연결을 확인했어요.' },
    { id: 'circuit-2', label: 'LED가 켜지는 닫힌 회로를 손가락으로 따라 설명했어요.' },
  ],
  source: { day: 1, step: 'circuit' },
  // 원본의 첫 배선이 낱개 LED라서 브레드보드 보기로 열어요.
  views: ['breadboard', 'module'],
  params: [
    { key: 'power', label: 'USB 전원', type: 'toggle', value: false, on: 'board' },
    {
      key: 'cut',
      label: '풀어 볼 연결',
      type: 'choice',
      value: 'none',
      on: 'board',
      options: [
        { value: 'none', label: '모두 연결', note: '5V에서 GND까지 길이 끊긴 곳 없이 이어져 있어요.' },
        { value: 'vcc', label: '5V 선 빼기', note: '5V에서 오는 빨간 선을 뺐어요. 전류가 출발하지 못해요.' },
        { value: 'gnd', label: 'GND 선 빼기', note: 'GND로 가는 검은 선을 뺐어요. 돌아갈 길이 없어서 전류가 흐르지 못해요.' },
      ],
    },
  ],

  circuit: { lamp: trafficLight({ r: '5V' }, { series: 'anode', at: 5 }) },

  program({ devices, wire, board }) {
    return {
      setValues(values) {
        const power = Boolean(values.power);
        board.setPower(power);
        wire('lamp.r').setPlugged(values.cut !== 'vcc');
        wire('lamp.gnd').setPlugged(values.cut !== 'gnd');
        // 전원이 들어오고 길이 끊기지 않았을 때만 전류가 흘러요.
        devices.lamp.r.set(power && values.cut === 'none');
      },
    };
  },
});
