import type { Reading } from '../core/types';

/** The relay's answer to the example that needs the model, so that the first click costs no reading. */
export const STORED: Record<string, Reading> = {
  'a tired evening': {
    kind: 'mood',
    sure: true,
    label: 'a tired evening',
    films: ['paddington-2-2017', 'amelie-2001', 'the-grand-budapest-hotel-2014', 'chef-2014', 'my-neighbor-totoro-1988', 'about-time-2013', 'the-terminal-2004', 'little-miss-sunshine-2006'],
    nudges: [],
  },
};
