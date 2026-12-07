# 원본 수업 문서 (10days-arduino)

아두이노 랩으로 옮기고 있는 `10days-arduino` 웹 수업의 원본 문서입니다. 수업을 옮길 때 읽는 기준이고, 앱이 화면에 그리는 파일은 아닙니다.

| 파일 | 내용 | 원본 저장소의 자리 |
|---|---|---|
| `day-01.mdx` ~ `day-09.mdx` | 1~9일차 수업 (단계 30개, 스케치 26개) | `web/content/` |
| `parts/catalog.mdx` | 부품 도감 (20종) | `web/content/parts/` |
| `diagrams/door-basic.svg`, `diagrams/door-extend.svg` | 9일차의 상태 전이도 | `web/public/diagrams/` |

- 2026-12-08에 원본에서 **고치지 않고 그대로** 복사했습니다. 여기서는 고치지 않습니다. 원본이 바뀌면 다시 복사합니다.
- 문서의 `/diagrams/…` 주소는 이 폴더의 `diagrams/`에 있는 파일입니다. `/lessons/…`, `/lab/…` 같은 주소는 원본 사이트의 주소라서 이 앱에는 없습니다.
- `<LessonStep>`, `<CodeSample>`, `<Wiring>`, `<Callout>`, `<PartCard>` 같은 태그는 원본 사이트의 컴포넌트입니다.
- 교사용 자료와 학생 평가 기록은 가져오지 않았습니다.

## 이 문서를 쓰는 곳

- **수업 이관**: 일차마다 그 일차의 문서를 처음부터 끝까지 읽고 수업을 만듭니다. 순서와 현황은 [docs/TASKS.md](../TASKS.md)에 있습니다.
- **스케치**: 문서의 `<CodeSample filename="….ino">`가 원본 스케치입니다. `node scripts/sync-sketches.mjs <일차>`가 이것을 `src/lessons/__fixtures__/sketches/`에 뽑습니다.
- **테스트**(`npm test`): 수업의 제목, 꼬리표, 확인 항목이 문서의 단계와 같은지, 기본값을 채운 스케치가 문서의 스케치와 글자 하나까지 같은지 확인합니다.

## 문서의 모양

문서 맨 위의 `export const lesson = { … }`에 일차의 제목과 단계 목록(`steps`)이 있습니다. 단계마다 `id`, `title`, `tag`, 확인 항목(`checks`)이 있고, 본문의 `<LessonStep id="…">`가 그 단계의 내용입니다. 앱의 수업은 `source: { day, step, file }`로 자기가 나온 단계를 가리킵니다.
