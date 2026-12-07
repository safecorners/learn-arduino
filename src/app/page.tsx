import { redirect } from 'next/navigation';
import { lessons } from '@/lessons';

/** 첫 화면은 첫 번째 수업이에요. */
export default function Home() {
  redirect(`/lessons/${lessons[0].id}`);
}
