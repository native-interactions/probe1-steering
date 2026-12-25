import type { Reading } from '../core/types';

/** The relay's answers to the two examples that need the model, so that the first clicks cost no reading. */
export const STORED: Record<string, Reading> = {
  'assistant to a terrifying fashion boss': { kind: 'film', sure: true, label: 'The Devil Wears Prada', films: ['the-devil-wears-prada-2006'], nudges: [] },
  'a tired evening': {
    kind: 'mood',
    sure: true,
    label: 'a tired evening',
    films: ['paddington-2-2017', 'amelie-2001', 'the-grand-budapest-hotel-2014', 'chef-2014', 'my-neighbor-totoro-1988', 'about-time-2013', 'the-terminal-2004', 'little-miss-sunshine-2006'],
    nudges: [],
  },
};
