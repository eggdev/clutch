import { Schema } from 'effect';
import type { Component } from 'effect/ui';
import { UiSchema } from 'effect/ui';

export type SidebarNavItem = {
  readonly key: 'activity' | 'tasks' | 'dashboard' | 'spaces' | 'analytics';
  readonly label: string;
  readonly section: string;
  /** Draws the count badge. */
  readonly count?: true;
  /** Draws a quick-add control while the item is hovered or current. */
  readonly plus?: true;
};

export const sidebarNavItems: ReadonlyArray<SidebarNavItem> = [
  { key: 'activity', label: 'Home', section: 'Workspace' },
  { key: 'tasks', label: 'Agent tasks', section: 'Workspace', count: true },
  { key: 'dashboard', label: 'Inbox', section: 'Workspace' },
  { key: 'spaces', label: 'Suppliers', section: 'Objects', plus: true },
  { key: 'analytics', label: 'Inventory', section: 'Objects' },
];
export const sidebarNavSections = ['Workspace', 'Objects'] as const;

export const sidebarNavMessage = UiSchema.TaggedEnum({
  /** The pointer entered an item, or focus moved to it; `null` once it left. */
  Hovered: { key: Schema.NullOr(Schema.String) },
  Chose: { key: Schema.String },
  Typed: { query: Schema.String },
  AddedTask: {},
});
export const sidebarNavSpec = {
  name: 'DesignSystemSidebarNav',
  props: Schema.Struct({
    workspace: Schema.String,
    detail: Schema.String,
    className: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({
    active: Schema.String,
    hovered: Schema.NullOr(Schema.String),
    query: Schema.String,
    badge: Schema.Number,
  }),
  message: sidebarNavMessage,
} as const;
export const sidebarNavState = {
  init: () => ({ active: 'tasks', hovered: null, query: '', badge: 4 }),
  update: (
    $: Component.Update<
      typeof sidebarNavSpec.model.Type,
      typeof sidebarNavMessage.Type,
      never,
      typeof sidebarNavSpec.props.Type
    >,
    m: typeof sidebarNavMessage.Type,
  ) => {
    if (m._tag === 'Hovered') {
      return $.evolve({ hovered: m.key });
    }
    if (m._tag === 'Chose') {
      return $.evolve({ active: m.key });
    }
    if (m._tag === 'Typed') {
      return $.evolve({ query: m.query });
    }
    return $.evolve({ badge: $.model.badge + 1, active: 'tasks' });
  },
};
