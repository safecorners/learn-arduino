/** 수업의 주소. 기존 주소(/lessons/<id>)는 바꾸지 않아요. */
export const lessonHref = (lesson: { id: string }): string => `/lessons/${lesson.id}`;
