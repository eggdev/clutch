import {
  TwoFactorIntent as Intent,
  twoFactorData,
  twoFactorInitial,
  twoFactorSample as sample,
} from '@repo/application/ui/gallery-block-two-factor-setup';
import { space } from '@repo/design-system/ui/tokens.stylex';
import { blockTwoFactorSetup } from '@repo/design-system/ui/web/block-two-factor-setup';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

import { blockFrame } from '@/src/gallery-block-frame-core';

const layout = stylex.create({
  stack: { display: 'flex', flexDirection: 'column', gap: space[8] },
});

const Live = Html.component(sample.spec).make({
  ...sample.state,
  view: (h, model) =>
    blockTwoFactorSetup(h, {
      key: 'two-factor-setup',
      ...twoFactorData,
      codeStatus: model.data.codeStatus,
      codeError: model.data.codeError,
      enabled: model.data.enabled,
      enableError: model.data.enableError,
      verifyPending: sample.pending(model, (intent) => intent._tag === 'Verify'),
      enablePending: sample.pending(model, (intent) => intent._tag === 'Enable'),
      onVerify: (code) => sample.ask(Intent.Verify({ code })),
      onEnable: () => sample.ask(Intent.Enable()),
    }),
});

export function galleryBlockTwoFactorSetup<M>(h: Html.H<M>) {
  return {
    'block-two-factor-setup': () =>
      blockFrame(h)
        .class(stylex.props(layout.stack).className)
        .children(
          Live(h, { key: 'two-factor-live', props: twoFactorInitial }),
          blockTwoFactorSetup(h, {
            key: 'two-factor-loading',
            ...twoFactorData,
            status: 'loading',
          }),
          blockTwoFactorSetup(h, {
            key: 'two-factor-error',
            ...twoFactorData,
            status: 'error',
            errorMessage: 'We could not make a setup key. Check your connection and try again.',
          }),
        ),
  };
}
