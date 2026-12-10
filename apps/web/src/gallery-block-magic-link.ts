import {
  MagicLinkIntent as Intent,
  magicLinkInitial,
  magicLinkPendingOf,
  magicLinkSample as sample,
} from '@repo/application/ui/gallery-block-magic-link';
import { MAGIC_LINK_LEGAL, MAGIC_LINK_SUBJECT } from '@repo/design-system/fixtures/magic-link';
import { BlockMagicLink } from '@repo/design-system/ui/web/block-magic-link';
import { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

const Live = Html.component(sample.spec).make({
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

export function galleryBlockMagicLink<M>(h: Html.H<M>) {
  return {
    'block-magic-link': () =>
      blockFrame(h).children(Live(h, { key: 'magic-link-live', props: magicLinkInitial })),
  };
}
