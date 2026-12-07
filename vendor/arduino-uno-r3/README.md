# Arduino UNO R3 보드 설계 파일

- `UNO-TH_Rev3e.brd`: Arduino UNO R3(A000066) EAGLE 보드 파일
- 출처: https://docs.arduino.cc/hardware/uno-rev3/ → Downloadable resources → CAD Files
- 라이선스: Creative Commons Attribution-ShareAlike 4.0 (`License.txt`)

`scripts/extract-board.mjs`가 이 파일에서 기판 외곽선, 고정 구멍, 부품 위치와 회전, 패드, 윗면 배선,
비아, 실크스크린 선과 글자, 로고 자리, 헤더 핀 좌표를 뽑아 `src/scene/uno-layout.json`을 만들어요.
이 JSON은 원본에서 파생된 데이터라 같은 CC BY-SA 4.0 조건을 따라요.

"Arduino" 이름과 로고, "UNO" 표기, 만든 사람 이름은 글자를 버리고 로고 자리(위치, 크기, 굵기)만 남겨요.
3D 보드는 그 자리에 `BOARD_LOGO`(src/scene/board.ts)의 이름을 찍어요.
