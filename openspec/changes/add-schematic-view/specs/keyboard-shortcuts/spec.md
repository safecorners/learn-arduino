## ADDED Requirements

### Requirement: 회로도 키
`C`는 도구 막대의 "회로도" 단추와 같이 회로도를 열고 닫아야 한다(MUST). 회로도가 떠 있을 때 `Esc`를 누르면 닫힌다. 단축키가 양보하는 곳의 규칙을 그대로 따르고, 점퍼선이 없는 화면에서는 아무 일도 하지 않는다.

#### Scenario: 열고 닫는다
- **WHEN** `/lessons/traffic-red-blink`에서 `C`를 누른다
- **THEN** 회로도가 뜨고, 한 번 더 누르면 닫힌다

#### Scenario: Esc
- **WHEN** 회로도가 떠 있을 때 `Esc`를 누른다
- **THEN** 회로도가 닫힌다

#### Scenario: 복사 조합
- **WHEN** `⌘C`(또는 `Ctrl+C`)를 누른다
- **THEN** 브라우저의 복사가 되고 회로도는 열리지 않는다

#### Scenario: 점퍼선이 없는 화면
- **WHEN** `/lessons/meet`에서 `C`를 누른다
- **THEN** 아무 일도 일어나지 않는다
