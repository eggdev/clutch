import { Schema, Stream } from 'effect';
import { Component, Subscription, UiSchema } from 'effect/ui';

export const RESEND_SECONDS = 30;
export const MAGIC_LINK_SUBJECT = 'Your Fernhill sign-in link';

const KNOWN_DOMAINS = [
  'gmail.com',
  'outlook.com',
  'hotmail.com',
  'yahoo.com',
  'icloud.com',
  'proton.me',
  'live.com',
] as const;

const EMAIL_RE = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/u;

function editDistance(a: string, b: string): number {
  const d: Array<Array<number>> = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_v, j) => {
      if (i === 0) {
        return j;
      }
      if (j === 0) {
        return i;
      }
      return 0;
    }),
  );
  for (let i = 1; i <= a.length; i++) {
    const row = d[i];
    const prev = d[i - 1];
    if (row === undefined || prev === undefined) {
      continue;
    }
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min((prev[j] ?? 0) + 1, (row[j - 1] ?? 0) + 1, (prev[j - 1] ?? 0) + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        const twoBack = d[i - 2];
        if (twoBack !== undefined) {
          best = Math.min(best, (twoBack[j - 2] ?? 0) + 1);
        }
      }
      row[j] = best;
    }
  }
  return d[a.length]?.[b.length] ?? 0;
}

/** What is wrong with an address, or `null` when it can be used. */
export function emailProblem(value: string): string | null {
  const text = value.trim();
  if (text === '') {
    return 'Enter your work email.';
  }
  if (!EMAIL_RE.test(text)) {
    return 'Add the @ and the domain, such as name@clinic.org.';
  }
  return null;
}

/** A corrected address when the domain is a near miss of a common one, else `null`. */
export function suggestEmail(value: string): string | null {
  const text = value.trim();
  if (emailProblem(text) !== null) {
    return null;
  }
  const at = text.lastIndexOf('@');
  const domain = text.slice(at + 1).toLowerCase();
  if (KNOWN_DOMAINS.some((known) => known === domain)) {
    return null;
  }
  let best: string | null = null;
  let bestDistance = 3;
  for (const known of KNOWN_DOMAINS) {
    const away = editDistance(domain, known);
    if (away < bestDistance) {
      best = known;
      bestDistance = away;
    }
  }
  return best !== null && bestDistance <= 2 ? `${text.slice(0, at)}@${best}` : null;
}

export const BlockMagicLinkMessage = UiSchema.TaggedEnum({
  Edited: { value: Schema.String },
  Submitted: {},
  AcceptedSuggestion: {},
  ResentLink: {},
  ChangedEmail: {},
  CopiedSubject: {},
  Ticked: {},
  UsedWorkAccount: {},
  UsedSso: {},
  Restarted: {},
});

const Message = BlockMagicLinkMessage;

export const blockMagicLinkSpec = {
  name: 'BlockMagicLink',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    email: Schema.String,
    error: Schema.NullOr(Schema.String),
    suggestion: Schema.NullOr(Schema.String),
    suggestionFor: Schema.NullOr(Schema.String),
    sent: Schema.Boolean,
    cooldown: Schema.Number,
    notice: Schema.NullOr(Schema.String),
    copyLeft: Schema.Number,
    copySeq: Schema.Number,
    done: Schema.NullOr(Schema.String),
    focusSeq: Schema.Number,
  }),
  message: Message,
} as const;

const definition = Component.define(blockMagicLinkSpec);

const blockMagicLinkStateRaw = {
  init: () => ({
    email: '',
    error: null,
    suggestion: null,
    suggestionFor: null,
    sent: false,
    cooldown: 0,
    notice: null,
    copyLeft: 0,
    copySeq: 0,
    done: null,
    focusSeq: 0,
  }),
  update: definition.update({
    Edited: ($, { value }) =>
      $.evolve({ email: value, error: null, suggestion: null, suggestionFor: null }),
    Submitted: ($) => {
      const problem = emailProblem($.model.email);
      if (problem !== null) {
        return $.evolve({ error: problem, suggestion: null });
      }
      const email = $.model.email.trim();
      const fix = suggestEmail(email);
      if (fix !== null && $.model.suggestionFor !== email) {
        return $.evolve({ suggestion: fix, suggestionFor: email, error: null });
      }
      return $.evolve({
        email,
        sent: true,
        cooldown: RESEND_SECONDS,
        notice: null,
        suggestion: null,
        error: null,
        focusSeq: $.model.focusSeq + 1,
      });
    },
    AcceptedSuggestion: ($) =>
      $.model.suggestion === null
        ? $.model
        : $.evolve({
            email: $.model.suggestion,
            suggestion: null,
            suggestionFor: null,
            error: null,
          }),
    ResentLink: ($) =>
      $.model.cooldown > 0
        ? $.model
        : $.evolve({
            cooldown: RESEND_SECONDS,
            notice: `We sent the link to ${$.model.email} again.`,
          }),
    ChangedEmail: ($) =>
      $.evolve({
        sent: false,
        notice: null,
        cooldown: 0,
        copyLeft: 0,
        focusSeq: $.model.focusSeq + 1,
      }),
    CopiedSubject: ($) => $.evolve({ copyLeft: 2, copySeq: $.model.copySeq + 1 }),
    Ticked: ($) =>
      $.evolve({
        cooldown: Math.max(0, $.model.cooldown - 1),
        copyLeft: Math.max(0, $.model.copyLeft - 1),
      }),
    UsedWorkAccount: ($) => $.evolve({ done: 'your work account', focusSeq: $.model.focusSeq + 1 }),
    UsedSso: ($) => $.evolve({ done: 'single sign-on', focusSeq: $.model.focusSeq + 1 }),
    Restarted: ($) =>
      $.evolve({
        done: null,
        sent: false,
        email: '',
        error: null,
        suggestion: null,
        suggestionFor: null,
        notice: null,
        cooldown: 0,
        copyLeft: 0,
      }),
  }),
  subscriptions: definition.subscriptions(({ model }) => [
    (model.cooldown > 0 || model.copyLeft > 0) &&
      Subscription.make('block-magic-link-timer', 'tick', () =>
        Stream.tick('1000 millis').pipe(Stream.as(Message.Ticked())),
      ),
  ]),
};

export type BlockMagicLinkModel = typeof blockMagicLinkSpec.model.Type;

type BlockMagicLinkStateUpdate = Component.Update<
  typeof blockMagicLinkSpec.model.Type,
  typeof blockMagicLinkSpec.message.Type,
  never,
  typeof blockMagicLinkSpec.props.Type
>;

export const blockMagicLinkState = {
  ...blockMagicLinkStateRaw,
  update: ($: BlockMagicLinkStateUpdate, message: typeof blockMagicLinkSpec.message.Type) =>
    blockMagicLinkStateRaw.update($, message),
};
