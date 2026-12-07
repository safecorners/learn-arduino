import type { ReactNode } from 'react';
import { Lab } from '@/components/Lab';

/**
 * 모든 수업이 함께 쓰는 화면 틀이에요.
 * 레이아웃은 수업 사이를 옮겨 다녀도 그대로 남기 때문에, 3D 장면을 다시 만들지 않아요.
 */
export default function LessonsLayout({ children }: { children: ReactNode }) {
  return <Lab>{children}</Lab>;
}
