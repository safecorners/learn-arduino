'use client';

import { useEffect, useRef, useState } from 'react';
import { Stage } from '@/scene/stage';

const LABEL =
  '3D 화면이에요. 드래그로 회전, 오른쪽 드래그로 이동, 스크롤로 확대해요. ' +
  '키보드로는 W A S D나 방향키로 이동, Q와 E로 회전, +와 −로 확대와 축소, R이나 Home으로 처음 시점이에요. ' +
  '페이지가 위아래로 스크롤되는 좁은 화면에서는 방향키와 Home이 페이지를 움직여요.';

function createSingleUseCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.id = 'scene';
  canvas.setAttribute('aria-label', LABEL);
  return canvas;
}

interface StageCanvasProps {
  onReady(stage: Stage | null): void;
  onFailed(): void;
}

export function StageCanvas({ onReady, onFailed }: StageCanvasProps) {
  const host = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const canvas = createSingleUseCanvas();
    host.current!.append(canvas);

    let stage: Stage;
    try {
      stage = new Stage(canvas);
    } catch {
      canvas.remove();
      setFailed(true);
      onFailed();
      return;
    }
    onReady(stage);
    return () => {
      onReady(null);
      stage.dispose();
      canvas.remove();
    };
  }, [onReady, onFailed]);

  return (
    <div className="stage-view" ref={host}>
      {failed ? (
        <p className="stage-error">
          이 브라우저에서는 3D 화면(WebGL)을 열 수 없어요. 설명과 스케치는 볼 수 있고, 확인 항목을 모두 체크하면 수업이 끝나요.
        </p>
      ) : null}
    </div>
  );
}
