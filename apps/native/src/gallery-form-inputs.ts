import * as Native from '@effect/ui-native/Native';
import {
  fileCountLine,
  fileInputLimits,
  fileInputMessage,
  fileInputSpec,
  fileInputState,
  inlineEditMessage,
  inlineEditSpec,
  inlineEditState,
  lastLine,
  phoneInputMessage,
  phoneInputSpec,
  phoneInputState,
  phoneNumberLine,
  sampleFiles,
  secondPhone,
} from '@repo/application/ui/gallery-form-inputs';
import { fileInput } from '@repo/design-system/ui/native/file-input';
import { inlineEdit } from '@repo/design-system/ui/native/inline-edit';
import { phoneInput } from '@repo/design-system/ui/native/phone-input';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

/** The locked field never confirms. */
function ignoreConfirm(): undefined {
  // Nothing to confirm.
}

/** The caption style of the source: 14 points in the muted foreground. */
const caption = (h: { readonly reads: { readonly theme: { readonly fgMuted: string } } }) => ({
  color: h.reads.theme.fgMuted,
  fontSize: 14,
  lineHeight: 20,
});
const pickAll = () => Promise.resolve(sampleFiles);
const pickOne = () => Promise.resolve(sampleFiles.slice(0, 1));

const FileDemo = Native.component({ ...fileInputSpec, reads: nativeThemeReads }).make({
  ...fileInputState,
  view: (h, model) =>
    h.view.style({ gap: 24, width: 420, maxWidth: '100%' }).children(
      fileInput(h, {
        key: 'images',
        multiple: true,
        ...fileInputLimits,
        pickFiles: pickAll,
        onFileChange: (files) => fileInputMessage.ChangedCount({ count: files.length }),
        attrs: { 'aria-label': 'Images' },
      }),
      h.text.style(caption(h)).children(fileCountLine(model.count)),
      fileInput(h, { key: 'single', pickFiles: pickOne, attrs: { 'aria-label': 'Single' } }),
      fileInput(h, { key: 'disabled', disabled: true, attrs: { 'aria-label': 'Disabled' } }),
    ),
});

const PhoneDemo = Native.component({ ...phoneInputSpec, reads: nativeThemeReads }).make({
  ...phoneInputState,
  view: (h, model) =>
    h.view.style({ gap: 32, width: 360, maxWidth: '100%' }).children(
      phoneInput(h, {
        key: 'main',
        value: model.phone,
        onChange: (value) => phoneInputMessage.ChangedPhone({ value }),
      }),
      h.text.style(caption(h)).children(phoneNumberLine(model.phone)),
      phoneInput(h, { key: 'gb', value: secondPhone, defaultCountry: 'GB' }),
      phoneInput(h, { key: 'off', value: '', disabled: true }),
    ),
});

const EditDemo = Native.component({ ...inlineEditSpec, reads: nativeThemeReads }).make({
  ...inlineEditState,
  view: (h, model) =>
    h.view.style({ gap: 16, width: 360, maxWidth: '100%' }).children(
      inlineEdit(h, {
        key: 'title',
        value: model.title,
        onConfirm: (value) => inlineEditMessage.Renamed({ value }),
        onCancel: () => inlineEditMessage.Cancelled(),
      }),
      inlineEdit(h, {
        key: 'empty',
        value: model.empty,
        onConfirm: (value) => inlineEditMessage.ChangedEmpty({ value }),
        placeholder: 'Add a subtitle',
      }),
      inlineEdit(h, {
        key: 'locked',
        value: 'Locked title',
        onConfirm: ignoreConfirm,
        disabled: true,
      }),
      h.text.style(caption(h)).children(lastLine(model.log)),
    ),
});

export function galleryFormInputs<M>(h: ThemedH<M>) {
  return {
    'file-input': () => FileDemo(h, { key: 'gallery-file-input' }),
    'phone-input': () => PhoneDemo(h, { key: 'gallery-phone-input' }),
    'inline-edit': () => EditDemo(h, { key: 'gallery-inline-edit' }),
  };
}
