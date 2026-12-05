import {
  exampleFields,
  profileDefaults,
  profileErrors,
  profileFields,
  profileMessage,
  profileSpec,
  profileState,
  profileSubmit,
} from '@repo/application/ui/gallery-fields';
import { button } from '@repo/design-system/ui/styles/button';
import { Checkbox } from '@repo/design-system/ui/web/checkbox';
import { Field } from '@repo/design-system/ui/web/field';
import { Form } from '@repo/design-system/ui/web/form';
import { Input } from '@repo/design-system/ui/web/input';
import { Label } from '@repo/design-system/ui/web/label';
import { Textarea } from '@repo/design-system/ui/web/textarea';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const layout = stylex.create({
  form: { display: 'flex', flexDirection: 'column', width: 360, maxWidth: '100%', gap: 16 },
  group: { display: 'flex', flexDirection: 'column', gap: 24 },
  field: { width: 360, maxWidth: '100%' },
  labels: { display: 'flex', flexDirection: 'column', gap: 16 },
  stack: { display: 'flex', flexDirection: 'column', gap: 8 },
  row: { display: 'flex', alignItems: 'center', gap: 8 },
  status: { fontSize: 14, lineHeight: '20px', color: 'var(--fg-muted)' },
  input: {
    height: 36,
    width: 256,
    maxWidth: '100%',
    borderRadius: 'calc(var(--spacing) * 1.6)',
    borderStyle: 'solid',
    borderWidth: 1,
    borderColor: 'var(--press)',
    backgroundColor: 'transparent',
    paddingInline: 12,
    fontSize: 14,
    lineHeight: '20px',
  },
});
const Profile = Html.component(profileSpec).make({
  ...profileState,
  view: (h, { status }) =>
    h.div.class(stylex.props(layout.form).className).children(
      Form(h, {
        key: 'profile',
        defaultValues: profileDefaults,
        resolver: profileErrors,
        onSubmit: profileSubmit,
        onInvalid: () => profileMessage.Failed(),
        view: (f) =>
          f
            .root()
            .class(stylex.props(layout.group).className)
            .children(
              profileFields.map(({ name, label, placeholder, description }) => {
                const part = f.field(name);
                return part.item().children(
                  part.label().children(label),
                  name === 'bio'
                    ? part.control(Textarea(h).attr('placeholder', placeholder), {
                        as: 'textarea',
                      })
                    : part.control(Input(h).attr('placeholder', placeholder)),
                  part.description().children(description),
                  part.message(),
                );
              }),
              h.div.class(stylex.props(layout.row).className).children(
                f
                  .submitButton()
                  .class(stylex.props(button.base, button.primary, button.regular).className)
                  .children('Submit'),
                f
                  .resetButton()
                  .class(stylex.props(button.base, button.outline, button.regular).className)
                  .children('Reset'),
              ),
            ),
      }),
      h.p.attr('role', 'status').class(stylex.props(layout.status).className).children(status),
    ),
});
export function galleryFields<M>(h: Html.H<M>) {
  return {
    label: () =>
      h.div.class(stylex.props(layout.labels).className).children(
        h.div
          .class(stylex.props(layout.stack).className)
          .children(
            Label(h, { htmlFor: 'label-demo-email' }).children('Email'),
            Input(h)
              .id('label-demo-email')
              .attrs({ type: 'email', placeholder: 'you@example.com' })
              .class(stylex.props(layout.input).className),
          ),
        h.div.class(stylex.props(layout.row).className).children(
          Checkbox(h, {
            id: 'label-demo-off',
            disabled: true,
            attrs: { 'aria-label': 'Disabled checkbox' },
          }),
          Label(h, { htmlFor: 'label-demo-off', disabled: true }).children('Disabled checkbox'),
        ),
      ),
    field: () =>
      h.div.class(stylex.props(layout.group, layout.field).className).children(
        exampleFields.map((spec) =>
          Field(h, {
            ...spec,
            children: Input(h).attrs({
              type: spec.label === 'Email' ? 'email' : 'text',
              placeholder: 'placeholder' in spec ? spec.placeholder : undefined,
              value: 'value' in spec ? spec.value : undefined,
            }),
          }),
        ),
      ),
    form: () => Profile(h, {}),
  };
}
