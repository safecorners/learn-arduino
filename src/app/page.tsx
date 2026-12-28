import { redirect } from 'next/navigation';
import { lessons } from '@/lessons';
import { lessonHref } from '@/lib/routes';

export default function Home() {
  redirect(lessonHref(lessons[0]));
}
