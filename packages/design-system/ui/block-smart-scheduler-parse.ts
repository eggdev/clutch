import {
  DAY_END,
  DAY_START,
  NOW_DAY,
  PEOPLE,
  STOP,
  WEEKDAY_NAMES,
  dayLabel,
} from '@repo/design-system/ui/block-smart-scheduler-data';
import type { Guest, Parsed } from '@repo/design-system/ui/block-smart-scheduler-data';

function parseDuration(text: string): number {
  let minutes = 30;
  const num = /(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|minutes?|mins?|m)\b/u.exec(text);
  if (num !== null) {
    minutes = Math.round(Number(num[1]) * (num[2]?.startsWith('h') ? 60 : 1));
  } else if (/half an hour|half hour/u.test(text)) {
    minutes = 30;
  } else if (/\b(an|one) hour\b/u.test(text)) {
    minutes = 60;
  }
  return Math.min(180, Math.max(15, minutes));
}

function addGuestWord(guests: Array<Guest>, word: string): boolean {
  const lower = word.toLowerCase();
  if (word === ',' || lower === 'and') {
    return true;
  }
  if (STOP.has(lower) || /^\d/u.test(word)) {
    return false;
  }
  const known = Object.values(PEOPLE).find(
    (p) => p.first.toLowerCase() === lower && p.id !== 'ines',
  );
  if (known !== undefined) {
    if (!guests.some((g) => g.id === known.id)) {
      guests.push({
        id: known.id,
        name: known.first,
        initials: known.initials,
        color: known.color,
        linked: true,
      });
    }
    return true;
  }
  if (/^[A-Za-z][\w'-]*$/u.test(word)) {
    const name = word.charAt(0).toUpperCase() + word.slice(1);
    if (!guests.some((g) => g.name === name)) {
      guests.push({
        id: `guest-${lower}`,
        name,
        initials: name.slice(0, 2).toUpperCase(),
        color: 1,
        linked: false,
      });
    }
  }
  return true;
}

function parseGuests(raw: string): ReadonlyArray<Guest> {
  const { ines, noor } = PEOPLE;
  const guests: Array<Guest> = ines
    ? [{ id: ines.id, name: 'You', initials: ines.initials, color: ines.color, linked: true }]
    : [];
  const withAt = /\bwith\b(.*)/u.exec(raw);
  if (withAt !== null) {
    const words = (withAt[1] ?? '').replaceAll(/[,.;]/gu, ' , ').split(/\s+/u).filter(Boolean);
    for (const word of words) {
      if (!addGuestWord(guests, word)) {
        break;
      }
    }
  }
  if (guests.length === 1 && noor) {
    guests.push({
      id: noor.id,
      name: noor.first,
      initials: noor.initials,
      color: noor.color,
      linked: true,
    });
  }
  return guests;
}

function parseDays(text: string): {
  readonly days: ReadonlyArray<number>;
  readonly rangeLabel: string;
} {
  const named = WEEKDAY_NAMES.findIndex((n) => text.includes(n));
  if (/\btoday\b/u.test(text)) {
    return { days: [NOW_DAY], rangeLabel: 'Today' };
  }
  if (/\btomorrow\b/u.test(text)) {
    return { days: [NOW_DAY + 1], rangeLabel: 'Tomorrow' };
  }
  if (named !== -1) {
    const isNext = /next\s+(mon|tues|wednes|thurs|fri)day/u.test(text);
    const day = isNext || named < NOW_DAY ? named + 7 : named;
    return { days: [day], rangeLabel: dayLabel(day) };
  }
  if (/\bthis week\b/u.test(text)) {
    return { days: [2, 3, 4], rangeLabel: 'This week' };
  }
  return { days: [7, 8, 9, 10, 11], rangeLabel: 'Next week' };
}

function parseWindow(text: string) {
  if (/morning/u.test(text)) {
    return { from: DAY_START, to: 12 * 60, windowLabel: 'Mornings', noun: 'morning' };
  }
  if (/afternoon/u.test(text)) {
    return { from: 12 * 60, to: DAY_END, windowLabel: 'Afternoons', noun: 'afternoon' };
  }
  if (/evening/u.test(text)) {
    return { from: 16 * 60, to: DAY_END, windowLabel: 'Evenings', noun: 'evening' };
  }
  return { from: DAY_START, to: DAY_END, windowLabel: 'Any time of day', noun: 'day' };
}

export function parseSentence(raw: string): Parsed {
  const text = raw.toLowerCase();
  const minutes = parseDuration(text);
  const guests = parseGuests(raw);
  const { days, rangeLabel } = parseDays(text);
  const { from, to, windowLabel, noun } = parseWindow(text);
  return { minutes, guests, days, rangeLabel, from, to, windowLabel, noun };
}
