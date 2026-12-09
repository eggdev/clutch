import * as Native from '@effect/ui-native/Native';
import {
  TwoFactorIntent as Intent,
  twoFactorData,
  twoFactorInitial,
  twoFactorLoadError,
  twoFactorSample as sample,
} from '@repo/application/ui/gallery-block-two-factor-setup';
import { BlockTwoFactorSetup } from '@repo/design-system/ui/native/block-two-factor-setup';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

import { blockStates } from '@/src/gallery-block-states';

const Live = Native.component({ ...sample.spec, reads: nativeThemeReads }).make({
  ...sample.state,
  view: (h, model) =>
    BlockTwoFactorSetup(h, {
      key: 'two-factor-setup',
      ...twoFactorData,
      codeStatus: model.data.codeStatus,
      codeError: model.data.codeError,
      enabled: model.data.enabled,
      verifyPending: sample.pending(model, (intent) => intent._tag === 'Verify'),
      enablePending: sample.pending(model, (intent) => intent._tag === 'Enable'),
      onVerify: (code) => sample.ask(Intent.Verify({ code })),
      onCodeChange: (code) => sample.ask(Intent.CodeChange({ code })),
      onEnable: () => sample.ask(Intent.Enable()),
    }),
});

export function galleryBlockTwoFactorSetup<M>(h: ThemedH<M>) {
  return {
    'block-two-factor-setup': () =>
      blockStates(h).children(
        Live(h, { key: 'two-factor-live', props: twoFactorInitial }),
        BlockTwoFactorSetup(h, { key: 'two-factor-loading', ...twoFactorData, status: 'loading' }),
        BlockTwoFactorSetup(h, {
          key: 'two-factor-error',
          ...twoFactorData,
          status: 'error',
          errorMessage: twoFactorLoadError,
        }),
      ),
  };
}
