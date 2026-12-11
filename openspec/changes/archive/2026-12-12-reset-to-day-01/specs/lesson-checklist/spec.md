## ADDED Requirements

### Requirement: 수업별 확인 체크
수업마다 확인 항목이 하나 이상 있어야 하고(MUST), 수업 패널은 "확인" 탭 안에 그 항목을 체크 상자로 보여 줘야 한다(MUST). 항목의 글은 원본 수업의 글과 같아야 한다(MUST). 탭 이름에는 체크한 수와 전체 수가 보인다.

#### Scenario: 확인 탭
- **WHEN** `/lessons/blink`에서 "확인" 탭을 누른다
- **THEN** "delay의 숫자 단위가 밀리초라는 것을 설명할 수 있어요."와 "켜짐·꺼짐 시간을 바꾸고 예상과 실제 동작을 비교했어요."가 체크 상자로 보인다

#### Scenario: 체크한 수
- **WHEN** 항목 2개 가운데 1개를 체크한다
- **THEN** 탭 이름이 "확인 1/2"가 된다

## RENAMED Requirements

- FROM: `### Requirement: 수업별 확인 체크`
- TO: `### Requirement: 수업별 확인 체크 (바꾸기 전)`

## REMOVED Requirements

### Requirement: 수업별 확인 체크 (바꾸기 전)
**Reason**: OpenSpec은 MODIFIED로 시나리오를 빼거나 시나리오 이름을 바꾸지 못하게 막아서, 옛 블록을 이 이름으로 옮겨 지우고 원래 이름의 요구사항을 ADDED로 다시 넣습니다. 시나리오 "확인 항목이 없는 수업"을 뺐습니다(남은 수업 넷에는 모두 확인 항목이 있음). 코드도 수업에 확인 항목을 꼭 적게 하고, 탭 없이 설명만 보이는 수업 정보를 지웠습니다.
**Migration**: 원래 이름("수업별 확인 체크")으로 ADDED에 다시 넣은 요구사항이 대신합니다. 확인 항목이 없는 수업("더 해 보기"의 `knob`)을 되살릴 때 `Lesson.checks`를 다시 안 적어도 되게 하고, 그 시나리오를 태그 `all-lessons-2026-12-11`의 `openspec/specs/lesson-checklist/spec.md`에서 다시 가져옵니다.
