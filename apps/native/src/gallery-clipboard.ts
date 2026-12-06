import { clipboardSamples as sample } from '@repo/application/ui/gallery-clipboard';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { CopyButton } from '@repo/design-system/ui/native/copy-button';
import { InputCopy } from '@repo/design-system/ui/native/input-copy';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function galleryClipboard<M>(h: ThemedH<M>) {
  return {
    'copy-button': () =>
      h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 16 }).children(
        CopyButton(h, sample.install),
        h.text
          .style({
            fontFamily: nativeMetrics.monoFamily,
            color: h.reads.theme.fg,
            fontSize: 14,
            lineHeight: 20,
          })
          .children(sample.install.value),
        CopyButton(h, sample.short),
        CopyButton(h, sample.denied),
      ),
    'input-copy': () =>
      h.view
        .style({ gap: 24, width: 360, maxWidth: '100%' })
        .children(InputCopy(h, sample.apiKey), InputCopy(h, sample.repository)),
  };
}
