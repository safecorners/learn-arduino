import { timeStrip } from '../../circuit/devices/time-strip';
import { trafficLight } from '../../circuit/devices/traffic';
import { STRIP_MS } from '../../scene/time-strip';
import { circuitLesson } from '../types';
import { PINS } from './circuit';

/**
 * 8일차 첫 단계: millis()와 경과 시간 (원본 단계에 스케치는 없어요).
 * 원본의 설명("5000ms에 켰고 지금이 6500ms이면 1500ms가 지났다")을 시간 띠에서 손으로 움직여 봐요.
 * 빨간불은 경과 시간이 기다릴 시간보다 짧은 동안 켜져 있고, `now - changedAt >= 3000`이 참이 되면 꺼져요.
 */
export const millisConcept = circuitLesson({
  id: 'millis-concept',
  title: 'millis()와 경과 시간 이해하기',
  tag: '시간 계산',
  summary:
    'delay()는 정한 시간 동안 멈춰 기다려요. millis()는 보드 프로그램이 시작된 뒤 지난 시간을 ms로 읽기만 해서, 기다리는 동안에도 loop()가 계속 돌아요. 지금 시각에서 기록한 시각을 빼면 그 사이에 지난 시간이 나와요.',
  tips: [
    '시간 띠의 청록 깃발이 불을 켠 시각 `changedAt`, 주황 깃발이 지금 시각 `now`예요. 두 깃발 사이의 막대가 `now - changedAt`, 곧 지난 시간이에요.',
    '5000ms에 불을 켰고 지금이 6500ms이면 1500ms가 지났어요. 주황 깃발을 끌거나, 시간 띠를 눌러 조작 카드에서 "지금 시각"을 8000ms로 옮겨 보세요. 켠 시각과 기다릴 시간은 같은 카드나 수업 패널의 실험 값에서 바꿔요. 3000ms가 지나는 순간 빨간불이 꺼져요.',
    '띠의 보라 점선은 켠 시각에서 기다릴 시간이 지난 자리(`changedAt + 3000`)예요. 막대가 점선에 닿으면 빨간불이 꺼져요.',
    '띠 앞에는 `now − changedAt = 1500ms < 3000ms`처럼 지금 값의 비교가 적혀요. `≥`로 바뀌면 조건이 참이 되어 빨간불이 꺼지고, 막대도 회색이 돼요.',
    '설명용 코드 조각이에요: `unsigned long now = millis();` 다음에 `if (now - changedAt >= 3000) { … }`. 이 수업의 빨간불은 조건이 참이 되면 꺼지도록 했어요.',
    '`millis()`를 부르는 것만으로는 기다리지도, 시간을 0으로 되돌리지도 않아요. 시각을 읽을 뿐이에요.',
    '시간은 `unsigned long`에 저장해요. Uno의 millis()는 약 49.7일 뒤 0으로 돌아오지만, `now - changedAt >= interval`처럼 빼서 비교하면 그 경계에서도 지난 시간을 바르게 셀 수 있어요.',
    '`now == 3000`처럼 한 순간만 검사하면 loop()가 그 순간을 지나쳐 놓칠 수 있어요. 그래서 `>=`로 "이상"을 확인해요.',
    '다음 수업부터 이 조각을 넣은 전체 스케치를 올려요. 신호등은 원본대로 R을 D13에 이어요(2일차의 D11과 달라요).',
  ],
  checks: [
    { id: 'elapsed-1', label: 'millis()가 시작 후 지난 ms를 알려준다는 것을 이해했어요.' },
    { id: 'elapsed-2', label: '현재 시각과 경과 시간을 구분했어요.' },
  ],
  source: { day: 8, step: 'elapsed' },
  params: [
    { key: 'changedAt', label: '불을 켠 시각 changedAt', pair: 'clock', type: 'range', min: 0, max: STRIP_MS - 1000, step: 100, value: 5000, unit: 'ms' },
    { key: 'now', label: '지금 시각 now', type: 'range', min: 0, max: STRIP_MS, step: 100, value: 6500, unit: 'ms', on: 'clock' },
    { key: 'wait', label: '기다릴 시간', pair: 'clock', type: 'range', min: 500, max: 5000, step: 100, value: 3000, unit: 'ms' },
  ],
  // 지금 시각은 불을 켠 시각보다 앞설 수 없어요. 켠 시각을 옮기면 지금 시각이 따라와요.
  constrain(values) {
    if (Number(values.now) < Number(values.changedAt)) values.now = values.changedAt;
  },

  circuit: { lamp: trafficLight({ r: PINS.r.net }), clock: timeStrip({ watch: ['lamp'] }) },

  program({ devices }) {
    return {
      setValues(values) {
        const changedAt = Number(values.changedAt);
        const now = Math.max(Number(values.now), changedAt);
        const wait = Number(values.wait);
        devices.clock.show({ changedAt, now, wait });
        // 불을 켠 뒤로 기다릴 시간이 지나기 전까지만 켜져 있어요.
        devices.lamp.r.set(now - changedAt < wait);
      },
    };
  },
});
