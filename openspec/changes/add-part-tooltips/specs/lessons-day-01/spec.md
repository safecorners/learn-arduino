## MODIFIED Requirements

### Requirement: 내 첫 코드 업로드하기
`meet` 수업의 스케치는 기본값에서 원본 `first_upload.ino`와 같아야 한다(MUST). 실행하면 보드의 L LED가 깜빡임 간격(기본 1000ms)마다 켜지고 꺼진다. 보드의 각 부분(L LED, 마이크로컨트롤러, USB 포트, 전원 잭, 디지털 핀 0~7, 디지털 핀 8~13, 아날로그 입력, 전원 핀, 리셋 버튼)은 3D 화면의 설명 카드로 가리키고, 카드를 누르면 그 부분의 설명을 읽을 수 있다.

#### Scenario: 원본과 같은 스케치
- **WHEN** `/lessons/meet`을 기본값으로 연다
- **THEN** 스케치가 `first_upload.ino`와 같다

#### Scenario: 실행
- **WHEN** 스케치를 실행한다
- **THEN** 보드의 L LED가 1초 켜지고 1초 꺼지기를 되풀이한다

#### Scenario: 보드 둘러보기
- **WHEN** 3D 화면에서 "USB 포트" 카드를 누른다
- **THEN** 조작 카드에 USB 포트의 설명이 나오고, 3D 화면에서 보드의 USB 포트 둘레에 표시가 생긴다

#### Scenario: 살펴볼 부분 고르기는 없다
- **WHEN** `/lessons/meet`의 수업 패널을 본다
- **THEN** "스케치 값"에 깜빡임 간격만 있다
