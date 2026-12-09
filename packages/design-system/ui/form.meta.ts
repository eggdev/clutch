import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const formMeta = {
  component: 'Form',
  whenNotToUse: [],
  aliases: ['form state', 'validation'],
  example:
    "Form(h, { key: 'profile', defaultValues: { name: '' }, resolver: (values) => ({ name: values.name ? undefined : 'Enter a name.' }), onSubmit: (values) => Message.Saved({ values }), view: (form) => [form.field('name', { label: 'Name' }), form.submit().children('Save')] })",
} satisfies ComponentMeta;
