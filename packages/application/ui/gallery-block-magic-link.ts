import { simulator } from '@repo/application/ui/gallery-simulator';
import { MAGIC_LINK_RESEND_SECONDS } from '@repo/design-system/fixtures/magic-link';
import type { MagicLinkPending } from '@repo/design-system/ui/block-magic-link-options';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

/** What the magic-link sample asks its stand-in server. */
export const MagicLinkIntent = UiSchema.TaggedEnum({
  Submit: { email: Schema.String },
  Resend: { email: Schema.String },
  ChangeEmail: {},
  SignIn: { via: Schema.Literals(['workAccount', 'sso']) },
  /** One second of the resend wait: the server's clock, not the block's. */
  Tick: {},
});
type Intent = typeof MagicLinkIntent.Type;

const MagicLinkData = Schema.Struct({
  sentTo: Schema.NullOr(Schema.String),
  resendIn: Schema.Number,
  error: Schema.String,
  notice: Schema.String,
  done: Schema.Boolean,
});
type Data = typeof MagicLinkData.Type;

const tick = (data: Data) => (data.resendIn > 0 ? MagicLinkIntent.Tick() : undefined);
const sent = (data: Data, email: string, notice: string): Data => ({
  ...data,
  sentTo: email,
  resendIn: MAGIC_LINK_RESEND_SECONDS,
  error: '',
  notice,
});

/** The server sends a link in 600 ms, refuses `example.com` and counts the resend wait down. */
export const magicLinkSample = simulator({
  name: 'GalleryBlockMagicLink',
  data: MagicLinkData,
  intent: MagicLinkIntent,
  delayMs: (intent) => (intent._tag === 'Tick' ? 1000 : 600),
  asked: (data, intent): Data =>
    intent._tag === 'ChangeEmail' ? { ...data, sentTo: null, notice: '', resendIn: 0 } : data,
  answer: (data, intent): { data: Data; next?: Intent | undefined } =>
    MagicLinkIntent.match(intent, {
      Submit: ({ email }) => {
        if (email.endsWith('@example.com')) {
          return {
            data: {
              ...data,
              error:
                'We have no account for that address. Check it, or continue with your work account.',
            },
          };
        }
        const next = sent(data, email, '');
        return { data: next, next: tick(next) };
      },
      Resend: ({ email }) => {
        const next = sent(data, email, `We sent the link to ${email} again.`);
        return { data: next, next: tick(next) };
      },
      ChangeEmail: () => ({ data }),
      SignIn: () => ({ data: { ...data, done: true } }),
      Tick: () => {
        const next = { ...data, resendIn: Math.max(0, data.resendIn - 1) };
        return { data: next, next: tick(next) };
      },
    }),
});

/** The intent the block shows pending, skipping the clock. */
export const magicLinkPendingOf = (
  model: Parameters<typeof magicLinkSample.pending>[0],
): MagicLinkPending | undefined => {
  let pending: MagicLinkPending | undefined;
  magicLinkSample.pending(model, (intent) => {
    if (intent._tag === 'Submit') {
      pending ??= 'email';
    } else if (intent._tag === 'Resend') {
      pending ??= 'resend';
    } else if (intent._tag === 'SignIn') {
      pending ??= intent.via;
    }
    return false;
  });
  return pending;
};

export const magicLinkInitial: typeof magicLinkSample.spec.props.Type = {
  initial: { sentTo: null, resendIn: 0, error: '', notice: '', done: false },
};
