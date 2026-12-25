// The guided breaks: what to do, for how long, and what the dog does meanwhile.
import { CALM } from '@wander-pets/engine';

export const GUIDES = {
  stretch: {
    title: 'Stretch together',
    sub: '1 minute',
    steps: [
      {
        sec: 12,
        title: 'Reach forward',
        text: 'Stand up, hands on the desk, hips back. Like a bow.',
        dog: 'bow',
      },
      {
        sec: 12,
        title: 'Shake it out',
        text: 'Loosen your hands, arms and shoulders.',
        dog: 'shake',
      },
      {
        sec: 12,
        title: 'Tilt your head',
        text: 'Ear to one shoulder, slowly, then the other.',
        dog: 'tilt',
      },
      {
        sec: 12,
        title: 'Reach up high',
        text: 'Arms over your head, as long and tall as you can.',
        dog: 'beg',
      },
      {
        sec: 12,
        title: 'Take a few steps',
        text: 'Around the room, or on the spot.',
        dog: 'walk',
      },
    ],
  },
  breathe: {
    title: 'Breathe slowly',
    sub: '1 minute',
    breath: CALM,
    steps: [{ sec: 60, title: 'Breathe in', text: 'Slow and easy. The dog breathes along.' }],
  },
  eyes: {
    title: 'Rest your eyes',
    sub: '20 seconds',
    steps: [
      {
        sec: 20,
        title: 'Look far away',
        text: 'Pick something about 6 metres (20 feet) away, out of the window if you can.',
        dog: 'gaze',
      },
    ],
  },
};

export const lengthOfGuide = ({ steps }) => steps.reduce((sum, { sec }) => sum + sec, 0);

/** The step at t seconds and how long it has been going, or null when the guide is over. */
export function stepAt({ steps }, t) {
  let start = 0;
  for (const [index, step] of steps.entries()) {
    if (t < start + step.sec) return { index, step, into: t - start };
    start += step.sec;
  }
  return null;
}
