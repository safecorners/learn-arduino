# 할 일: fix-stage-pointing

Source spec: SPEC-fix-stage-pointing.md · 계획: `tasks/plan.md`

작업마다 끝내는 조건: 받아들이는 조건을 모두 확인 → `npm run check` 통과 → 브라우저로 확인 → 이 파일 체크 → 커밋 하나.

## 작업 1: 점을 누르면 그 점의 부품이 골라진다

**받아들이는 조건:**
- [x] 가까운 점 찾기: 원(14px) 안이면 그 점, 밖이면 없음, 겹치면 가까운 점 (새 테스트)
- [x] `Pointer`: 점이 3D보다 먼저 골라지고 커서도 따라감. 말풍선은 3D에서 닿은 그대로. 점에서 시작해 끌면 고르지 않음 (새 테스트)
- [x] 수업 넷의 모든 보기에서 보이는 점마다 원 안 21곳이 모두 그 부품 (1440×900, 768×1024, 390×844, 844×390)

**고칠 파일:** `src/lib/callouts.ts`, `src/scene/pointer.ts`, `src/components/stage/CalloutLayer.tsx`, 두 테스트, `src/app/globals.css`(주석), `README.md`

## 작업 2: "이어진 선" 줄이 사라지면 핀 표시도 꺼진다

**받아들이는 조건:**
- [x] 줄에 초점이나 마우스를 둔 채 Esc, 닫기 단추, 다른 점, 보기 바꾸기로 카드가 사라지면 핀 표시가 없음
- [x] 같은 카드를 다시 열어도 저절로 켜지지 않음. 줄에 올리거나 초점을 주면 전처럼 켜짐
- [x] 카드에서 선을 빼도 줄은 그대로라서, 그 줄을 가리키는 동안에는 표시도 그대로 (처음에는 줄이 없어진다고 잘못 적었음)

**고칠 파일:** `src/components/stage/Inspector.tsx`

## 작업 3: 손가락으로 치면 카드만 열린다

**받아들이는 조건:**
- [x] `Pointer`: 톡 친 뒤의 `touchend`는 막고, 끌고 난 뒤의 것은 막지 않음 (새 테스트)
- [x] `circuit` 390×844 (146, 414)와 667×375 (250, 340)을 쳐도 저장된 값이 그대로 (Chromium, WebKit)
- [x] 격자로 쳐서(네 크기) 친 자리의 카드만 열리고 값이 바뀌지 않음
- [x] 톡 친 뒤 초점이 풀리는 것은 전과 같음(없어진 `mousedown`이 하던 일). 패널에 초점을 두고 3D의 빈 곳을 친 뒤 Space가 스케치를 실행함 (구현하며 더함)
- [x] `Inspector`의 100ms `setTimeout`이 없어도 위가 그대로이고, 카드 전체가 화면 안에 보임

**고칠 파일:** `src/scene/pointer.ts`, `src/scene/pointer.test.ts`, `src/components/stage/Inspector.tsx`, `README.md`, `docs/TASKS.md`

## 확인 지점: 끝
- [x] 바뀌면 안 되는 것: 끌어서 시점 돌리기(점 위에서 시작해도), 휠과 두 손가락 확대, 빈 곳을 눌러 닫기, 말풍선, 닫은 뒤의 초점
- [x] 코드를 보는 검토가 사소한 것만 남았다고 할 때까지 고침
- [x] `npm run check` 통과, 콘솔 오류 없음
- [x] 커밋까지만 하고 멈춤. 푸시, PR, 머지는 요청이 있을 때
