import type { Metadata } from 'next';
import Link from 'next/link';
import { unitLabel, units } from '@/lessons';
import { lessonHref } from '@/lib/routes';

export const metadata: Metadata = { title: '찾는 수업이 없어요' };

/**
 * 없는 주소의 안내 화면이에요: 잘못 적은 주소, 그리고 내려 둔 수업의 주소(/lessons/knob …). 응답은 404예요.
 * 수업 화면의 틀(3D 화면)은 띄우지 않고, 지금 있는 수업으로 가는 링크만 보여 줘요.
 * 이 파일은 모든 페이지에 함께 실려서 서버 컴포넌트와 링크만 써요. 여기서 쓴 클라이언트 컴포넌트는 모든 페이지가 내려받아요.
 */
export default function NotFound() {
  return (
    <main className="not-found" aria-labelledby="not-found-title">
      <h1 id="not-found-title">찾는 수업이 없어요.</h1>
      <p>주소가 잘못되었거나, 지금은 내려 둔 수업이에요.</p>
      <nav aria-label="지금 있는 수업">
        {units.map((unit) => (
          <section key={unit.id} aria-labelledby={`not-found-${unit.id}`}>
            <h2 id={`not-found-${unit.id}`}>
              {unitLabel(unit)}
              {unit.day ? <span>{unit.title}</span> : null}
            </h2>
            <ol>
              {unit.lessons.map((lesson, i) => (
                <li key={lesson.id}>
                  <Link href={lessonHref(lesson)}>
                    <span className="num" aria-hidden="true">
                      {i + 1}
                    </span>
                    {lesson.title}
                  </Link>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </nav>
    </main>
  );
}
