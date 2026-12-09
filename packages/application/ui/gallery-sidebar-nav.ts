import { sidebarNavIcons } from '@repo/design-system/ui/sidebar-nav-icons';
import type { SidebarNavSection } from '@repo/design-system/ui/sidebar-nav-options';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

/** The gallery's ice-cream workspace: what both hosts' SidebarNav samples show. */
export const sidebarNavWorkspace = { name: 'Creamery Ops', detail: 'Production workspace' };

export const sidebarNavSampleMessage = UiSchema.TaggedEnum({
  Went: { key: Schema.String },
  AddedTask: {},
  Added: { key: Schema.String },
});
export const sidebarNavSampleSpec = {
  name: 'GallerySidebarNav',
  model: Schema.Struct({ active: Schema.String, tasks: Schema.Number, note: Schema.String }),
  message: sidebarNavSampleMessage,
} as const;
type Model = typeof sidebarNavSampleSpec.model.Type;

export const sidebarNavSampleState = {
  init: (): Model => ({ active: 'tasks', tasks: 4, note: '' }),
  update: ($: { readonly model: Model }, message: typeof sidebarNavSampleMessage.Type): Model =>
    sidebarNavSampleMessage.match(message, {
      Went: ({ key }) => ({ ...$.model, active: key }),
      AddedTask: () => ({ ...$.model, active: 'tasks', tasks: $.model.tasks + 1 }),
      Added: ({ key }) => ({ ...$.model, note: `Add to ${key}` }),
    }),
};

/** The sections the sample draws, with the live task count. */
export const sidebarNavSections = (model: Model): ReadonlyArray<SidebarNavSection> => [
  {
    label: 'Workspace',
    items: [
      { key: 'activity', label: 'Home', icon: sidebarNavIcons.activity },
      { key: 'tasks', label: 'Agent tasks', icon: sidebarNavIcons.tasks, count: model.tasks },
      { key: 'dashboard', label: 'Inbox', icon: sidebarNavIcons.dashboard },
    ],
  },
  {
    label: 'Objects',
    items: [
      { key: 'spaces', label: 'Suppliers', icon: sidebarNavIcons.spaces, addLabel: 'Add supplier' },
      { key: 'analytics', label: 'Inventory', icon: sidebarNavIcons.analytics },
    ],
  },
];
