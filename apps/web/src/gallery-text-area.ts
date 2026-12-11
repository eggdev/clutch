import {
  textAreaSampleCopy,
  textAreaSampleMessage,
  textAreaSampleSent,
  textAreaSampleSpec,
  textAreaSampleState,
} from '@repo/application/ui/gallery-text-area';
import { appShortcuts } from '@repo/application/ui/shortcuts';
import { button } from '@repo/design-system/ui/web/button';
import { text } from '@repo/design-system/ui/web/text';
import { textArea } from '@repo/design-system/ui/web/text-area';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const layout = stylex.create({
  stack: { display: 'flex', flexDirection: 'column', gap: 16, width: '100%', maxWidth: 420 },
  row: { display: 'flex', alignItems: 'center', gap: 12 },
});

const Demo = Html.component(textAreaSampleSpec).make({
  ...textAreaSampleState,
  view: (h, model) =>
    h.div.class(stylex.props(layout.stack).className).children(
      textArea(h, {
        id: 'gallery-text-area-reply',
        label: textAreaSampleCopy.label,
        description: textAreaSampleCopy.description,
        placeholder: textAreaSampleCopy.placeholder,
        value: model.reply,
        maxLength: textAreaSampleCopy.maxLength,
        error: model.error ?? undefined,
        required: true,
        onUpdate: (value) => textAreaSampleMessage.Edited({ value }),
        onSubmit: textAreaSampleMessage.Sent(),
        submitShortcut: appShortcuts['reply.send'],
      }),
      h.div.class(stylex.props(layout.row).className).children(
        button(h, {
          label: textAreaSampleCopy.send,
          variant: 'primary',
          onPress: textAreaSampleMessage.Sent(),
        }),
        text(h).children(textAreaSampleSent(model)),
      ),
      textArea(h, {
        id: 'gallery-text-area-bio',
        label: textAreaSampleCopy.bioLabel,
        value: textAreaSampleCopy.bio,
        maxLength: 160,
        rows: 2,
        error: textAreaSampleCopy.bioError,
        onUpdate: (value) => textAreaSampleMessage.Edited({ value }),
      }),
      textArea(h, {
        id: 'gallery-text-area-env',
        label: textAreaSampleCopy.envLabel,
        value: textAreaSampleCopy.env,
        rows: 2,
        mono: true,
        onUpdate: (value) => textAreaSampleMessage.Edited({ value }),
      }),
      textArea(h, {
        id: 'gallery-text-area-note',
        label: textAreaSampleCopy.noteLabel,
        value: textAreaSampleCopy.note,
        rows: 2,
        disabled: true,
        onUpdate: (value) => textAreaSampleMessage.Edited({ value }),
      }),
    ),
});

export function galleryTextArea<M>(h: Html.H<M>) {
  return { 'text-area': () => Demo(h, { key: 'gallery-text-area' }) };
}
