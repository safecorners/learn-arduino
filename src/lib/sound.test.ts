import { describe, expect, it } from 'vitest';
import { Speaker, VOLUME, type AudioOut } from './sound';

function fakeOut() {
  const volumes: number[] = [];
  const out: AudioOut = {
    currentTime: 0,
    state: 'running',
    resume: () => Promise.resolve(),
    ramp: (volume) => volumes.push(volume),
  };
  return { out, volumes };
}

describe('Speaker', () => {
  it('소리를 내는 곳이 켜져 있는 동안만 소리가 나요', () => {
    const { out, volumes } = fakeOut();
    const speaker = new Speaker(() => out);
    speaker.unlock();
    speaker.set('D6', true);
    speaker.set('D6', true);
    speaker.set('D6', false);
    expect(volumes).toEqual([VOLUME, 0]);
  });

  it('멈추면 모든 소리가 그쳐요', () => {
    const { out, volumes } = fakeOut();
    const speaker = new Speaker(() => out);
    speaker.unlock();
    speaker.set('D6', true);
    speaker.set('D9', true);
    speaker.silence();
    expect(speaker.audible).toBe(false);
    expect(volumes.at(-1)).toBe(0);
  });

  it('음소거하면 켜져 있어도 소리가 나지 않고, 풀면 다시 나요', () => {
    const { out, volumes } = fakeOut();
    const speaker = new Speaker(() => out);
    speaker.unlock();
    speaker.setMuted(true);
    speaker.set('D6', true);
    expect(volumes).toEqual([]);
    speaker.setMuted(false);
    expect(volumes).toEqual([VOLUME]);
  });

  it('소리 장치를 깨우기 전에 켠 소리는 깨울 때 나요', () => {
    const { out, volumes } = fakeOut();
    const speaker = new Speaker(() => out);
    speaker.set('D6', true);
    expect(volumes).toEqual([]);
    speaker.unlock();
    expect(volumes).toEqual([VOLUME]);
  });

  it('소리를 낼 수 없는 곳(서버, 테스트)에서도 멈추지 않아요', () => {
    const speaker = new Speaker(() => null);
    speaker.unlock();
    speaker.set('D6', true);
    expect(speaker.audible).toBe(true);
  });
});
