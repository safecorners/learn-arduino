import type { Metadata } from 'next';
import { lessons } from '@/lessons';

interface Props {
  params: Promise<{ id: string }>;
}

/** 수업 목록에 있는 주소만 미리 만들고, 그 밖의 주소는 404예요. */
export const dynamicParams = false;

export function generateStaticParams() {
  return lessons.map(({ id }) => ({ id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const lesson = lessons.find((l) => l.id === id);
  return lesson ? { title: lesson.title, description: lesson.summary } : {};
}

/**
 * 수업 화면은 레이아웃의 Lab이 주소의 수업 id를 읽어서 그려요.
 * 이 페이지는 수업마다 주소와 메타데이터(제목, 설명)를 만드는 일만 해요.
 */
export default function LessonPage() {
  return null;
}
