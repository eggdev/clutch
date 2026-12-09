import { simulator } from '@repo/application/ui/gallery-simulator';
import {
  BACKUP_CODES,
  CODES_FILE_NAME,
  CODES_HEADING,
  SAMPLE_CODE,
  SECRET,
  TWO_FACTOR_QR,
} from '@repo/design-system/fixtures/two-factor-setup';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

/** What the two-factor sample asks its stand-in server. */
export const TwoFactorIntent = UiSchema.TaggedEnum({
  Verify: { code: Schema.String },
  CodeChange: { code: Schema.String },
  Enable: {},
});

const TwoFactorData = Schema.Struct({
  codeStatus: Schema.Literals(['idle', 'error', 'success']),
  codeError: Schema.String,
  enabled: Schema.Boolean,
});
type Data = typeof TwoFactorData.Type;

const checked = (data: Data, code: string): Data =>
  code === SAMPLE_CODE
    ? { ...data, codeStatus: 'success', codeError: '' }
    : {
        ...data,
        codeStatus: 'error',
        codeError: `That code did not match. Codes change every 30 seconds, so use the newest one. Try ${SAMPLE_CODE}.`,
      };

/** The server checks a code in 700 ms (only `SAMPLE_CODE` passes) and turns two-factor on. */
export const twoFactorSample = simulator({
  name: 'GalleryBlockTwoFactorSetup',
  data: TwoFactorData,
  intent: TwoFactorIntent,
  delayMs: (intent) => (intent._tag === 'CodeChange' ? 0 : 700),
  asked: (data, intent): Data =>
    intent._tag === 'CodeChange' && data.codeStatus === 'error'
      ? { ...data, codeStatus: 'idle', codeError: '' }
      : data,
  answer: (data, intent) =>
    TwoFactorIntent.match(intent, {
      Verify: ({ code }) => ({ data: checked(data, code) }),
      CodeChange: () => ({ data }),
      Enable: () => ({ data: { ...data, enabled: true } }),
    }),
});

/** The sample's starting data: no code checked yet. */
export const twoFactorInitial: typeof twoFactorSample.spec.props.Type = {
  initial: { codeStatus: 'idle', codeError: '', enabled: false },
};

/** The domain data every host passes: Fernhill's sample secret and codes. */
export const twoFactorData = {
  secret: SECRET,
  qr: TWO_FACTOR_QR,
  backupCodes: BACKUP_CODES,
  codesHeading: CODES_HEADING,
  codesFileName: CODES_FILE_NAME,
};

/** The error the gallery's error state shows. */
export const twoFactorLoadError =
  'We could not make a setup key. Check your connection and try again.';
