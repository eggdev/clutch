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
  secondPhone,
} from '@repo/application/ui/gallery-form-inputs';
import { FileInput } from '@repo/design-system/ui/web/file-input';
import { InlineEdit } from '@repo/design-system/ui/web/inline-edit';
import { PhoneInput } from '@repo/design-system/ui/web/phone-input';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

/** The locked field never confirms. */
function ignoreConfirm(): undefined {
  // Nothing to confirm.
}

const layout = stylex.create({
  files: { display: 'flex', flexDirection: 'column', gap: 24, width: 420 },
  phones: { display: 'flex', flexDirection: 'column', gap: 32, width: 360 },
  edits: { display: 'flex', flexDirection: 'column', gap: 16, width: 360 },
  caption: { fontSize: 14, lineHeight: '20px', color: 'var(--fg-muted)' },
});

const FileDemo = Html.component(fileInputSpec).make({
  ...fileInputState,
  view: (h, model) =>
    h.div.class(stylex.props(layout.files).className).children(
      FileInput(h, {
        key: 'images',
        multiple: true,
        ...fileInputLimits,
        onFileChange: (files) => fileInputMessage.ChangedCount({ count: files.length }),
        attrs: { 'aria-label': 'Images' },
      }),
      h.p.class(stylex.props(layout.caption).className).children(fileCountLine(model.count)),
      FileInput(h, { key: 'single', attrs: { 'aria-label': 'Single' } }),
      FileInput(h, { key: 'disabled', disabled: true, attrs: { 'aria-label': 'Disabled' } }),
    ),
});

const PhoneDemo = Html.component(phoneInputSpec).make({
  ...phoneInputState,
  view: (h, model) =>
    h.div.class(stylex.props(layout.phones).className).children(
      PhoneInput(h, {
        key: 'main',
        value: model.phone,
        onChange: (value) => phoneInputMessage.ChangedPhone({ value }),
      }),
      h.p.class(stylex.props(layout.caption).className).children(phoneNumberLine(model.phone)),
      PhoneInput(h, { key: 'gb', value: secondPhone, defaultCountry: 'GB' }),
      PhoneInput(h, { key: 'off', value: '', disabled: true }),
    ),
});

const EditDemo = Html.component(inlineEditSpec).make({
  ...inlineEditState,
  view: (h, model) =>
    h.div.class(stylex.props(layout.edits).className).children(
      InlineEdit(h, {
        key: 'title',
        value: model.title,
        onConfirm: (value) => inlineEditMessage.Renamed({ value }),
        onCancel: () => inlineEditMessage.Cancelled(),
      }),
      InlineEdit(h, {
        key: 'empty',
        value: model.empty,
        onConfirm: (value) => inlineEditMessage.ChangedEmpty({ value }),
        placeholder: 'Add a subtitle',
      }),
      InlineEdit(h, {
        key: 'locked',
        value: 'Locked title',
        onConfirm: ignoreConfirm,
        disabled: true,
      }),
      h.p.class(stylex.props(layout.caption).className).children(lastLine(model.log)),
    ),
});

export function galleryFormInputs<M>(h: Html.H<M>) {
  return {
    'file-input': () => FileDemo(h, { key: 'gallery-file-input' }),
    'phone-input': () => PhoneDemo(h, { key: 'gallery-phone-input' }),
    'inline-edit': () => EditDemo(h, { key: 'gallery-inline-edit' }),
  };
}
