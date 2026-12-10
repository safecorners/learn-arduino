# Design

- 수업은 `SceneLesson`(보드만 보기, `view: 'board'`)이고 스케치(`code`)가 없습니다. `mount()`는 아무것도 움직이지 않는 동작을 돌려줍니다.
- 묶음 순서: `units = [start, day1, …, day9?, extra]`. "시작하기"는 일차가 없는 이름 붙은 묶음이지만 맨 앞에 둡니다. 목록 머리글은 "시작하기 0/1", 수업 머리글은 "시작하기 · 1/1"입니다.
- 첫 화면은 지금처럼 `redirect(lessonHref(lessons[0]))`라서 코드는 바뀌지 않고, 묶음 순서만으로 `/lessons/board`가 됩니다.
- 진도의 전체 수는 "시작하기"와 일차 묶음의 필수 수업입니다(`optional`이 아닌 수업). 스케치가 없는 수업은 확인 항목을 모두 체크하면 끝입니다(1일차 `circuit`과 같음).
- 설명 카드는 `BOARD_PARTS`의 usb, mcu, digital, jack, power, analog를 그대로 씁니다. 설명 글은 1일차 수업과 같습니다.
