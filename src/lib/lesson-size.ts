import type { Translate } from '@/i18n';

import type { LessonSize } from './types';

/** "2 h · 1 person", "3 h · 4 people": a lesson's length and group size. */
export const sizeText = ({ durationMin, participants }: LessonSize, t: Translate) =>
  `${t('hours', { n: durationMin / 60 })} · ${
    participants === 1 ? t('onePerson') : t('people', { n: participants })
  }`;
