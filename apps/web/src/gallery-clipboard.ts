import { clipboardSamples as sample } from '@repo/application/ui/gallery-clipboard';
import { CopyButton } from '@repo/design-system/ui/web/copy-button';
import { InputCopy } from '@repo/design-system/ui/web/input-copy';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const styles = stylex.create({
  inputs: { display: 'flex', flexDirection: 'column', gap: 24, width: 360, maxWidth: '100%' },
  row: { display: 'flex', alignItems: 'center', gap: 16 },
  command: { fontSize: 14, lineHeight: '20px' },
});
export function galleryClipboard<M>(h: Html.H<M>) {
  return {
    'copy-button': () =>
      h.div
        .class(stylex.props(styles.row).className)
        .children(
          CopyButton(h, sample.install),
          h.code.class(stylex.props(styles.command).className).children(sample.install.value),
          CopyButton(h, sample.short),
          CopyButton(h, sample.denied),
        ),
    'input-copy': () =>
      h.div
        .class(stylex.props(styles.inputs).className)
        .children(InputCopy(h, sample.apiKey), InputCopy(h, sample.repository)),
  };
}
