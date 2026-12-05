import {
  sampleInputMessage,
  sampleInputSpec,
  sampleInputState,
} from '@repo/application/ui/gallery-specialty-inputs';
import { NumberInput } from '@repo/design-system/ui/web/number-input';
import { PasswordInput } from '@repo/design-system/ui/web/password-input';
import { SearchInput } from '@repo/design-system/ui/web/search-input';
import { TagInput } from '@repo/design-system/ui/web/tag-input';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { Html } from 'effect/ui/html';

const layout = stylex.create({
  stack: { display: 'flex', flexDirection: 'column', gap: 16, maxWidth: '100%' },
  number: { width: 240 },
  normal: { width: 360 },
  tags: { width: 420 },
  summary: { color: 'var(--fg-muted)', fontSize: 14, lineHeight: '20px' },
});
const Sample = Html.component({
  ...sampleInputSpec,
  props: Schema.Struct({ kind: sampleInputSpec.props }),
}).make({
  ...sampleInputState,
  view: (h, model) => {
    const stack = (size: 'number' | 'normal' | 'tags') =>
      h.div.class(stylex.props(layout.stack, layout[size]).className);
    const summary = h.p.class(stylex.props(layout.summary).className);
    switch (h.props.kind) {
      case 'number-input': {
        return stack('number').children(
          NumberInput(h, {
            value: model.quantity,
            min: 0,
            max: 10,
            onChange: (value) => sampleInputMessage.NumberChanged({ value }),
            attrs: { 'aria-label': 'Quantity' },
          }),
          NumberInput(h, {
            value: 5,
            disabled: true,
            attrs: { 'aria-label': 'Disabled quantity' },
          }),
        );
      }
      case 'password-input': {
        return stack('normal').children(
          PasswordInput(h, {
            key: 'password',
            attrs: { placeholder: 'Password', 'aria-label': 'Password' },
          }),
          PasswordInput(h, {
            key: 'disabled',
            attrs: { placeholder: 'Disabled', disabled: '', 'aria-label': 'Disabled password' },
          }),
        );
      }
      case 'search-input': {
        return stack('normal').children(
          SearchInput(h, {
            value: model.query,
            attrs: { placeholder: 'Search residents', 'aria-label': 'Search residents' },
            onInput: (value) => sampleInputMessage.Typed({ value }),
            onClear: () => sampleInputMessage.Typed({ value: '' }),
          }),
          SearchInput(h, {
            attrs: {
              placeholder: 'Disabled search',
              disabled: '',
              'aria-label': 'Disabled search',
            },
          }),
        );
      }
      case 'tag-input': {
        return stack('tags').children(
          TagInput(h, {
            key: 'tags',
            value: model.tags,
            onChange: (tags) => sampleInputMessage.TagsChanged({ tags }),
            attrs: { 'aria-label': 'Tags' },
          }),
          summary.children(`Tags: ${model.tags.join(', ') || 'none'}`),
          TagInput(h, {
            key: 'limited',
            value: model.limited,
            maxTags: 3,
            onChange: (limited) => sampleInputMessage.LimitedChanged({ limited }),
            placeholder: 'Up to three',
            attrs: { 'aria-label': 'Limited' },
          }),
          TagInput(h, {
            key: 'locked',
            disabled: true,
            value: ['locked'],
            attrs: { 'aria-label': 'Locked' },
          }),
        );
      }
    }
  },
});
export function gallerySpecialtyInputs<M>(h: Html.H<M>) {
  return {
    'tag-input': () => Sample(h, { key: 'tag-input', props: { kind: 'tag-input' } }),
    'number-input': () => Sample(h, { key: 'number-input', props: { kind: 'number-input' } }),
    'search-input': () => Sample(h, { key: 'search-input', props: { kind: 'search-input' } }),
    'password-input': () => Sample(h, { key: 'password-input', props: { kind: 'password-input' } }),
  };
}
