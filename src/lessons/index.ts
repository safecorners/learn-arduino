import { blink } from './blink';
import { meet } from './meet';
import { knob } from './knob';
import { servo } from './servo';
import type { Lesson } from './types';

/** 수업을 추가하려면 파일을 만들고 여기에 넣으면 돼요. */
export const lessons: Lesson[] = [meet, blink, knob, servo];
