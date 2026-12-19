import { lessonWho, type Lesson } from './types';

/** Whoever comes to the lesson, for its card: the client, or the friend they booked for. */
export function lessonPerson(l: Lesson) {
  const g = l.guest;
  const who = lessonWho(l);
  const words = who.trim().split(/\s+/);
  return {
    who,
    /** For the initials. */
    name: {
      firstName: words[0] || '?',
      lastName: words.length > 1 ? words[words.length - 1] : '',
    },
    level: g ? g.level : l.clientLevel,
    ageGroup: g ? g.ageGroup : l.clientAge,
    lang: g ? g.lang : l.clientLang,
    // The notes are about the client, not the friend.
    notes: g ? '' : (l.clientNotes ?? ''),
    /** The client to call, when somebody else comes. */
    contact: g ? l.clientName : '',
  };
}
