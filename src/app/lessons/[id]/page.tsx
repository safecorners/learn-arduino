import type { Metadata } from 'next';
import { lessons } from '@/lessons';

interface Props {
  params: Promise<{ id: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
  return lessons.map(({ id }) => ({ id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const lesson = lessons.find((l) => l.id === id);
  return lesson ? { title: lesson.title, description: lesson.summary } : {};
}

export default function LessonDrawnByLayout() {
  return null;
}
