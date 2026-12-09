import * as Native from '@effect/ui-native/Native';
import {
  textAreaSampleCopy,
  textAreaSampleMessage,
  textAreaSampleSent,
  textAreaSampleSpec,
  textAreaSampleState,
} from '@repo/application/ui/gallery-text-area';
import { Button } from '@repo/design-system/ui/native/button';
import { Text } from '@repo/design-system/ui/native/text';
import { TextArea } from '@repo/design-system/ui/native/text-area';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const Demo = Native.component({ ...textAreaSampleSpec, reads: nativeThemeReads }).make({
  ...textAreaSampleState,
  view: (h, model) =>
    h.view.style({ flexDirection: 'column', gap: 16 }).children(
      TextArea(h, {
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
      }).key('reply'),
      h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 12 }).children(
        Button(h, {
          label: textAreaSampleCopy.send,
          variant: 'primary',
          onPress: textAreaSampleMessage.Sent(),
        }).key('send'),
        Text(h).key('sent').children(textAreaSampleSent(model)),
      ),
      TextArea(h, {
        id: 'gallery-text-area-bio',
        label: textAreaSampleCopy.bioLabel,
        value: textAreaSampleCopy.bio,
        maxLength: 160,
        rows: 2,
        error: textAreaSampleCopy.bioError,
        onUpdate: (value) => textAreaSampleMessage.Edited({ value }),
      }).key('bio'),
      TextArea(h, {
        label: textAreaSampleCopy.envLabel,
        value: textAreaSampleCopy.env,
        rows: 2,
        mono: true,
        onUpdate: (value) => textAreaSampleMessage.Edited({ value }),
      }).key('env'),
      TextArea(h, {
        id: 'gallery-text-area-note',
        label: textAreaSampleCopy.noteLabel,
        value: textAreaSampleCopy.note,
        rows: 2,
        disabled: true,
        onUpdate: (value) => textAreaSampleMessage.Edited({ value }),
      }).key('note'),
    ),
});

export function galleryTextArea<M>(h: ThemedH<M>) {
  return { 'text-area': () => Demo(h, { key: 'gallery-text-area' }) };
}
