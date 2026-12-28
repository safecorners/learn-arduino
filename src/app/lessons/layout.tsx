import type { ReactNode } from 'react';
import { Lab } from '@/components/Lab';

export default function LessonsLayout({ children }: { children: ReactNode }) {
  return <Lab>{children}</Lab>;
}
