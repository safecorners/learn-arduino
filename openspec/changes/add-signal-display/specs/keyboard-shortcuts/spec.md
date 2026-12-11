## ADDED Requirements

### Requirement: 전류 흐름 키
`F`는 도구 막대의 "전류 흐름" 단추와 같이 전류 흐름을 켜고 꺼야 한다(MUST). 단축키가 양보하는 곳의 규칙을 그대로 따르고, 점퍼선이 없는 화면에서는 아무 일도 하지 않는다.

#### Scenario: 켜고 끈다
- **WHEN** `/lessons/traffic-sequence`를 실행한 채 `F`를 누른다
- **THEN** 흐르는 표시와 꼬리표가 사라지고 "전류 흐름" 단추가 눌리지 않은 모양이 된다
- **AND** 한 번 더 누르면 다시 보인다

#### Scenario: 글 쓰는 칸
- **WHEN** 글을 쓰는 칸에 초점을 두고 `f`를 친다
- **THEN** 전류 흐름의 상태가 바뀌지 않는다

#### Scenario: 점퍼선이 없는 화면
- **WHEN** `/lessons/meet`에서 `F`를 누른다
- **THEN** 아무 일도 일어나지 않는다
