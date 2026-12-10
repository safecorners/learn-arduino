# lessons-day-09 Specification

## Purpose

9일차 "상태머신과 버튼 자동문"의 수업이 무엇을 담고 어떻게 움직이는지 정합니다. 원본은 `docs/10days-arduino/day-09.mdx`입니다.

## Requirements

### Requirement: 9일차 수업 구성
9일차 묶음 "상태머신과 버튼 자동문"은 원본의 단계 순서대로 수업 4개를 담아야 한다(MUST): `door-states` "상태 전이표와 전이도 그리기", `door-button-debounce` "버튼 디바운싱만 확인하기", `door-basic` "기본 · 3초 뒤 자동으로 닫기", `door-extend` "확장 · 다시 누르면 시간 연장". 확인 항목은 원본 단계와 같고, 세 스케치는 기본값에서 원본 스케치와 같다. 네 수업 모두 진도에 들어간다.

#### Scenario: 원본과 같은 스케치
- **WHEN** 세 스케치 수업의 스케치를 기본값으로 "복사"한다
- **THEN** 복사한 글이 원본 `door_button_debounce.ino`, `door_basic.ino`, `door_extend.ino`와 같다

#### Scenario: 진도
- **WHEN** 진도를 본다
- **THEN** 전체 수는 28이다

### Requirement: 상태 전이표와 전이도
`door-states`는 스케치 없이 상태 전이도에서 지금 상태와 일어난 일을 골라 전이를 보여 줘야 한다(MUST). 맞는 전이가 있으면 그 화살표를 밝히고 다음 상태를 칠하며, 서보 문은 다음 상태의 각도로 간다. 맞는 전이가 없으면 상태는 그대로다. 시간 연장 규칙에서는 `OPEN`에서의 새 눌림이 `OPEN`으로 돌아오는 자기 전이다.

#### Scenario: 닫힘에서 새 눌림
- **WHEN** 기본 규칙에서 지금 상태 `CLOSED`, 일어난 일 "새 버튼 눌림"을 고른다
- **THEN** `CLOSED → OPEN` 화살표가 밝아지고 다음 상태는 `OPEN`이며 문이 열림 각도로 간다

#### Scenario: 기본 규칙에서 열린 동안의 눌림
- **WHEN** 기본 규칙에서 지금 상태 `OPEN`, 일어난 일 "새 버튼 눌림"을 고른다
- **THEN** 밝아지는 화살표가 없고 상태는 `OPEN` 그대로다
- **AND** 시간 연장 규칙으로 바꾸면 `OPEN → OPEN` 자기 전이가 밝아진다

### Requirement: 버튼 디바운싱만 확인하기
`door-button-debounce`는 버튼 S를 D7에 잇고, 같은 값이 `debounceTime` 동안 유지되어 확정한 값이 눌림으로 바뀔 때만 `PRESS`를 보내야 한다(MUST).

#### Scenario: 한 번 누르고 유지
- **WHEN** 접점이 튀는 버튼을 한 번 눌러 1초 동안 유지한다
- **THEN** 시리얼에 `PRESS`가 한 번만 나온다

### Requirement: 3초 뒤 자동으로 닫기
`door-basic`은 버튼 D7과 서보 D9로, 닫힘 상태에서 새 눌림이 확인되면 문을 열고 `openDuration`이 지나면 닫아야 한다(MUST). 열린 동안의 새 눌림은 무시한다. 상태가 바뀔 때 `CLOSED -> OPEN`, `OPEN -> CLOSED`를 보낸다.

#### Scenario: 다시 눌러도 처음부터 3초
- **WHEN** 버튼을 눌러 문을 열고 2초 뒤 다시 누른다
- **THEN** 처음 연 시각에서 3초 뒤 문이 닫힌다

#### Scenario: 누른 채 유지
- **WHEN** 버튼을 누른 채 5초 동안 둔다
- **THEN** 문은 한 번 열렸다가 닫히고, 닫힌 뒤 저절로 다시 열리지 않는다

### Requirement: 다시 누르면 시간 연장
`door-extend`는 열린 동안의 새 눌림으로 열린 시각을 지금으로 갱신하고 `OPEN -> OPEN (timer reset)`을 보내야 한다(MUST). 시작할 때 `STATE:CLOSED`를 보낸다.

#### Scenario: 2초 뒤 다시 누름
- **WHEN** 버튼을 눌러 문을 열고 2초 뒤 다시 누른다
- **THEN** 처음 연 시각에서 약 5초 뒤 문이 닫힌다
