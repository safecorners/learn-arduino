import type { DoorStateName, Transition } from '../../circuit/devices/state-diagram';
import { circuitLesson, type Values } from '../types';
import { doorParts } from './circuit';

/** 이 수업의 문 각도: 스케치 수업의 기본값과 같아요. */
const ANGLE: Record<DoorStateName, number> = { CLOSED: 30, OPEN: 90 };
/** 이 수업의 열려 있는 시간 */
const DURATION = 3000;

const EVENT_TEXT: Record<string, string> = { none: '아무 일 없음', press: '새 버튼 눌림', timeout: '3초 경과' };
const ACTION_TEXT: Record<Transition, string> = {
  open: '문 열기, 시작 시각 기록',
  close: '문 닫기',
  extend: '시작 시각 갱신',
};

/** 전이표의 한 행을 찾아요: 지금 상태와 일어난 일에 맞는 화살표와 다음 상태. 맞는 행이 없으면 그대로예요. */
export function transition(values: Values): { fired: Transition | null; next: DoorStateName } {
  const state = values.state === 'OPEN' ? 'OPEN' : 'CLOSED';
  const event = values.event;
  if (state === 'CLOSED' && event === 'press') return { fired: 'open', next: 'OPEN' };
  if (state === 'OPEN' && event === 'timeout') return { fired: 'close', next: 'CLOSED' };
  if (state === 'OPEN' && event === 'press' && values.rule === 'extend') return { fired: 'extend', next: 'OPEN' };
  return { fired: null, next: state };
}

/**
 * 9일차 첫 단계: 상태 전이표와 전이도 그리기 (원본 단계에 스케치는 없어요).
 * 지금 상태와 일어난 일을 고르면 전이표의 한 행을 찾아 그 화살표를 밝히고, 서보 문을 다음 상태의 각도로 옮겨요.
 */
export const doorStates = circuitLesson({
  id: 'door-states',
  title: '상태 전이표와 전이도 그리기',
  tag: '상태 설계',
  summary:
    '상태머신은 지금 어떤 상태인지에 따라 확인할 조건과 할 일을 정하는 방법이에요. 문이 닫혀 있으면 버튼을 확인하고, 열려 있으면 시간을 확인해요. 코드를 쓰기 전에 규칙을 전이표와 전이도로 먼저 정해요.',
  tips: [
    '3D 화면 위에 붙은 상태 전이도 판에서 칠한 원이 지금 상태예요. 판의 고르기 칸에서 "지금 상태"와 "일어난 일"을 고르면, 그 일로 지나가는 화살표가 주황으로 밝아지고 다음 상태의 원에 주황 점선 고리가 둘려요. 서보 문도 다음 상태의 각도로 가요.',
    '자동문의 상태는 닫힘 `CLOSED`와 열림 `OPEN` 둘이에요. "버튼 눌림"은 상태가 아니라 상태를 바꾸는 사건이에요. 전원을 켜면 문이 닫혀 있도록 검은 점(시작)에서 `CLOSED`로 화살표가 들어가요.',
    '전이표는 "현재 상태 | 조건 / 사건 | 할 일 | 다음 상태"를 한 행에 적어요. 첫 행: `CLOSED` | 새 버튼 눌림 | 문 열기, 시작 시각 기록 | `OPEN`. 둘째 행: `OPEN` | 3초 경과 | 문 닫기 | `CLOSED`.',
    '화살표 옆의 "조건 / 할 일"에서 `/`는 조건과 동작을 나누는 표시예요. 화살표는 프로그램이 도는 순서가 아니라, 적힌 조건이 맞을 때만 상태를 옮긴다는 뜻이에요. 맞는 화살표가 없으면 지금 상태 그대로 다음 `loop()`를 실행해요.',
    '기본 규칙에서 `OPEN`일 때 "새 버튼 눌림"을 골라 보세요. 맞는 화살표가 없어서 그대로예요. 규칙을 "시간 연장"으로 바꾸면 `OPEN`에서 나가 `OPEN`으로 돌아오는 화살표(자기 전이) "새 버튼 눌림 / 시작 시각 갱신"이 생겨요.',
    '코드와 잇기: 상태 이름은 `enum DoorState { CLOSED, OPEN };`, 시작 상태는 `DoorState doorState = CLOSED;`, 상태별 규칙은 `switch (doorState)`의 각 `case`, 화살표의 조건은 `if (buttonPressed)`와 경과 시간 조건, 할 일은 `doorServo.write(...)`와 `openedAt = now`, 도착 상태는 `doorState = OPEN`이에요.',
    '`switch (doorState)`는 지금 상태에 맞는 `case`만 실행하고, `break`는 그 `case`를 끝내요. `loop()`는 계속 돌아서, 상태를 바꾸면 다음 반복부터 바뀐 상태의 규칙을 확인해요.',
    '`OPEN`은 서보에 열림 각도를 보냈다는 뜻이에요. 실제로 그 각도에 닿았는지는 재지 않고, 3초는 열림 명령을 보낸 순간부터 세요.',
  ],
  checks: [
    { id: 'states-1', label: 'CLOSED와 OPEN이 문의 상태임을 설명했어요.' },
    { id: 'states-2', label: 'enum, switch-case, break의 역할을 구분했어요.' },
    { id: 'states-table-1', label: '상태·조건·할 일·다음 상태를 전이표에 적었어요.' },
    { id: 'states-diagram-1', label: '시작점과 전이 화살표를 그리고, 시간 연장의 자기 전이를 표시했어요.' },
  ],
  source: { day: 9, step: 'states' },
  params: [
    {
      key: 'rule',
      on: 'diagram',
      label: '규칙',
      type: 'choice',
      value: 'basic',
      options: [
        { value: 'basic', label: '기본', note: '열린 동안의 새 눌림은 무시해요.' },
        { value: 'extend', label: '시간 연장', note: '열린 동안 새로 누르면 그 순간부터 3초를 다시 세요(자기 전이).' },
      ],
    },
    {
      key: 'state',
      on: 'diagram',
      label: '지금 상태',
      type: 'choice',
      value: 'CLOSED',
      options: [
        { value: 'CLOSED', label: 'CLOSED 닫힘' },
        { value: 'OPEN', label: 'OPEN 열림' },
      ],
    },
    {
      key: 'event',
      on: 'diagram',
      label: '일어난 일',
      type: 'choice',
      value: 'press',
      options: [
        { value: 'none', label: '아무 일 없음' },
        { value: 'press', label: '새 버튼 눌림' },
        { value: 'timeout', label: '3초 경과' },
      ],
    },
  ],

  circuit: doorParts(),

  program({ devices }) {
    return {
      setValues(values) {
        const state: DoorStateName = values.state === 'OPEN' ? 'OPEN' : 'CLOSED';
        const extend = values.rule === 'extend';
        const { fired, next } = transition(values);
        const event = EVENT_TEXT[String(values.event)] ?? '';
        const note = fired
          ? { text: `${state}에서 ${event} → ${ACTION_TEXT[fired]} → `, color: '#463d34', tail: { text: next, color: '#b3611a' } }
          : { text: `${state}에서 ${event}: 맞는 화살표가 없어요 → `, color: '#463d34', tail: { text: `${state} 그대로`, color: '#1f6f68' } };
        devices.diagram.show({ extend, state, fired, next: fired ? next : null, duration: DURATION, note });
        // 문은 다음 상태의 각도로 가요. 스케치가 없어서 서보에 신호를 바로 보내요.
        devices.servo.attach();
        devices.servo.write(ANGLE[next]);
      },
    };
  },
});
