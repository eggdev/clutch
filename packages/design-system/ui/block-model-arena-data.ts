import { words } from '@repo/design-system/ui/block-reply-data';

export type ArenaPreset = {
  readonly label: string;
  readonly prompt: string;
  readonly match: RegExp;
  /** Three ways to answer it; each round shows two different ones. */
  readonly answers: ReadonlyArray<string>;
};

export const ARENA_PRESETS: ReadonlyArray<ArenaPreset> = [
  {
    label: 'No-show reminder',
    prompt: 'Write a reminder text for a patient who missed their last physio visit.',
    match: /remind|miss|no-?show/iu,
    answers: [
      'Hi Sam, we missed you at Mill Lane on Tuesday. Your knee plan works best without gaps, so we kept a slot for you on Friday at 9:20 with Dr. Osei. Reply YES to take it, or tap the link to pick another time. If something came up, no need to explain, we are glad to help you get back on track.',
      'Hello Sam. You missed your physio visit on Tuesday. Please book again soon to keep your recovery on track. The next free slot is Friday at 9:20. Reply YES to book it.',
      'Hi Sam, it is the Mill Lane clinic. We did not see you on Tuesday and hope all is well. A short break can slow a knee recovery, so a Friday 9:20 slot is on hold for you. Reply YES to keep it, or call us to find a time that suits you.',
    ],
  },
  {
    label: 'Explain a fee',
    prompt: 'Explain our late cancellation fee to a patient in two sentences.',
    match: /fee|cancel/iu,
    answers: [
      'A visit cancelled within 24 hours leaves a slot we cannot refill, so we charge a $40 fee to cover it. We waive the fee when illness or a transport failure kept you away, so just tell us what happened.',
      'Our late cancellation fee is $40 and applies when a visit is cancelled less than 24 hours ahead. It is waived for illness and emergencies.',
      'Late cancellations keep another patient from getting that time, so visits cancelled under 24 hours ahead carry a $40 fee. If you could not help it, reply and we will take the fee off.',
    ],
  },
  {
    label: 'Room plan',
    prompt: 'Plan which rooms to use on a day with two clinicians out.',
    match: /room|clinician|plan/iu,
    answers: [
      'Close Room 4 and the family suite, and move the day to Rooms 1 to 3. Keep Room 2 for the physio follow-ups since its table is already set. Start the first visits at 8:30 in Room 1 so the front desk can reshuffle by noon.',
      'Use Rooms 1 and 2 only. Group the long assessments in the morning in Room 1 and the quick follow-ups in Room 2 after lunch. Leave the other rooms locked and the cleaning slots open.',
      'With two clinicians out, three rooms are enough. Put the physio visits in Room 2, the GP checks in Room 1 and keep Room 3 as an overflow room for walk-ins. Review the plan at 11:00 in case a clinician returns early.',
    ],
  },
];

const GENERIC: ReadonlyArray<string> = [
  'Here is a short draft: thank the patient, say what changed in one sentence, and offer two times to rebook. Keep it under 40 words and end with a single clear action.',
  'I would keep this brief and friendly. Name the clinic, state the one thing the patient needs to do, and give a phone number for anything else.',
  'A good version states the fact first, then the next step, then who to call. Skip the apology unless the clinic made the mistake.',
];

const answersFor = (prompt: string): ReadonlyArray<string> => {
  const exact = ARENA_PRESETS.find((p) => p.prompt === prompt);
  if (exact !== undefined) {
    return exact.answers;
  }
  return ARENA_PRESETS.find((p) => p.match.test(prompt))?.answers ?? GENERIC;
};

/** The two models behind answers A and B, round by round. */
const PAIRS: ReadonlyArray<readonly [string, string]> = [
  ['juniper-3', 'larch-flash'],
  ['moss-2', 'larch-pro'],
  ['juniper-3-mini', 'juniper-3'],
  ['larch-flash', 'moss-2'],
  ['larch-pro', 'juniper-3-mini'],
];

/** Ticks before the first word, per model: the quick ones answer sooner. */
const leadOf = (id: string) => {
  if (id === 'larch-flash' || id === 'juniper-3-mini') {
    return 4;
  }
  return id === 'juniper-3' ? 8 : 6;
};

export const ARENA_WORD_MS = 46;

export type StandingEntry = {
  readonly id: string;
  readonly rating: number;
  readonly votes: number;
};

export const ARENA_START: ReadonlyArray<StandingEntry> = [
  { id: 'juniper-3', rating: 1284, votes: 412 },
  { id: 'moss-2', rating: 1251, votes: 377 },
  { id: 'larch-pro', rating: 1236, votes: 290 },
  { id: 'larch-flash', rating: 1207, votes: 455 },
  { id: 'juniper-3-mini', rating: 1172, votes: 198 },
];

/** Points a vote moves between the two models. A sample figure. */
export const ARENA_SWING = 12;

export const withCommas = (n: number): string => n.toLocaleString('en-US');

export type ArenaSlot = {
  readonly id: string;
  readonly text: string;
  readonly units: number;
  readonly lead: number;
};

export const slotsOf = (asked: string, round: number): readonly [ArenaSlot, ArenaSlot] => {
  const variants = answersFor(asked);
  const pair = PAIRS[round % PAIRS.length] ?? PAIRS[0] ?? ['juniper-3', 'larch-flash'];
  const make = (side: 0 | 1): ArenaSlot => {
    const id = pair[side];
    const text = variants[(round + side) % variants.length] ?? '';
    return { id, text, units: words(text).length, lead: leadOf(id) };
  };
  return [make(0), make(1)];
};

export const finishAt = (slots: readonly [ArenaSlot, ArenaSlot]): number =>
  Math.max(slots[0].lead + slots[0].units, slots[1].lead + slots[1].units);
