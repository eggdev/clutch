import * as Native from '@effect/ui-native/Native';
import {
  MagicLinkIntent as Intent,
  magicLinkInitial,
  magicLinkPendingOf,
  magicLinkSample as sample,
} from '@repo/application/ui/gallery-block-magic-link';
import { MAGIC_LINK_LEGAL, MAGIC_LINK_SUBJECT } from '@repo/design-system/fixtures/magic-link';
import { BlockMagicLink } from '@repo/design-system/ui/native/block-magic-link';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const Live = Native.component({ ...sample.spec, reads: nativeThemeReads }).make({
  ...sample.state,
  view: (h, model) => {
    const { data } = model;
    return BlockMagicLink(h, {
      key: 'magic-link',
      subject: MAGIC_LINK_SUBJECT,
      legal: MAGIC_LINK_LEGAL,
      ...(data.sentTo === null ? {} : { sentTo: data.sentTo }),
      resendInSeconds: data.resendIn,
      error: data.error,
      notice: data.notice,
      done: data.done,
      pending: magicLinkPendingOf(model),
      onSubmit: (email) => sample.ask(Intent.Submit({ email })),
      onResend: (email) => sample.ask(Intent.Resend({ email })),
      onChangeEmail: () => sample.ask(Intent.ChangeEmail()),
      onWorkAccount: () => sample.ask(Intent.SignIn({ via: 'workAccount' })),
      onSso: () => sample.ask(Intent.SignIn({ via: 'sso' })),
    });
  },
});

export function galleryBlockMagicLink<M>(h: ThemedH<M>) {
  return {
    'block-magic-link': () => Live(h, { key: 'magic-link-live', props: magicLinkInitial }),
  };
}
