import type { MenuNode } from '@repo/design-system/ui/menu-nodes';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import type { Component } from 'effect/ui';

/**
 * One row of a native menu sheet. A menu's nodes are flattened into rows, each
 * tagged with the page it sits on: the root page is `''`, and a submenu's rows
 * are on the page named by its value, which the sheet drills into.
 */
export const sheetEntry = Schema.Struct({
  kind: Schema.Literals(['item', 'checkbox', 'radio', 'label', 'separator', 'sub']),
  key: Schema.String,
  value: Schema.String,
  label: Schema.String,
  shortcut: Schema.String,
  page: Schema.String,
  disabled: Schema.Boolean,
  checked: Schema.Boolean,
  destructive: Schema.Boolean,
  inset: Schema.Boolean,
});
export type SheetEntry = typeof sheetEntry.Type;

const plain = {
  value: '',
  label: '',
  shortcut: '',
  disabled: false,
  checked: false,
  destructive: false,
  inset: false,
} as const;

/** The rows of the nodes, in the order they are drawn, with each submenu's rows on its own page. */
export function sheetEntries<M>(
  nodes: ReadonlyArray<MenuNode<M>>,
  page = '',
): ReadonlyArray<SheetEntry> {
  return nodes.flatMap((node, index): ReadonlyArray<SheetEntry> => {
    const key = `${page}/${index}`;
    switch (node.kind) {
      case 'item': {
        return [
          {
            ...plain,
            kind: 'item',
            key,
            page,
            value: node.value,
            label: node.label,
            shortcut: node.shortcut ?? '',
            disabled: node.disabled,
            destructive: node.destructive,
            inset: node.inset,
          },
        ];
      }
      case 'checkbox': {
        return [
          {
            ...plain,
            kind: 'checkbox',
            key,
            page,
            value: node.value,
            label: node.label,
            shortcut: node.shortcut ?? '',
            disabled: node.disabled,
            checked: node.checked,
          },
        ];
      }
      case 'radioGroup': {
        return node.nodes.map((radio) => ({
          ...plain,
          kind: 'radio',
          key: `${key}/${radio.value}`,
          page,
          value: radio.value,
          label: radio.label,
          disabled: radio.disabled,
          checked: node.value === radio.value,
        }));
      }
      case 'label': {
        return [{ ...plain, kind: 'label', key, page, label: node.label, inset: node.inset }];
      }
      case 'separator': {
        return [{ ...plain, kind: 'separator', key, page }];
      }
      case 'group': {
        return sheetEntries(node.nodes, page).map((entry) => ({
          ...entry,
          key: `${key}${entry.key}`,
        }));
      }
      case 'sub': {
        return [
          {
            ...plain,
            kind: 'sub',
            key,
            page,
            value: node.value,
            label: node.label,
            disabled: node.disabled,
            inset: node.inset,
          },
          ...sheetEntries(node.nodes, node.value),
        ];
      }
      default: {
        return [];
      }
    }
  });
}

export const menuSheetMessage = UiSchema.TaggedEnum({
  Open: {},
  Close: {},
  Press: { value: Schema.String },
  Back: {},
});
export const menuSheetEvent = UiSchema.TaggedEnum({
  OpenChanged: { open: Schema.Boolean },
  Picked: { value: Schema.String, checked: Schema.optional(Schema.Boolean) },
});

/**
 * A menu drawn as a sheet over a modal: its trigger, and its rows on a page
 * that a submenu pushes and Back pops. `trigger` is how the trigger draws and
 * how it opens: a button that opens on a press, an area that opens on a long
 * press, or an item of a menubar that opens on a press.
 */
export const menuSheetSpec = {
  name: 'DesignSystemMenuSheet',
  props: Schema.Struct({
    entries: Schema.Array(sheetEntry),
    label: Schema.String,
    trigger: Schema.Literals(['button', 'area', 'bar']),
    variant: Schema.Literals(['default', 'outline', 'secondary', 'ghost']),
    open: Schema.optional(Schema.Boolean),
    defaultOpen: Schema.optional(Schema.Boolean),
    disabled: Schema.optional(Schema.Boolean),
  }),
  model: Schema.Struct({ open: Schema.Boolean, path: Schema.Array(Schema.String) }),
  message: menuSheetMessage,
  events: menuSheetEvent,
} as const;

type Spec = typeof menuSheetSpec;
type Update = Component.Update<
  Spec['model']['Type'],
  Spec['message']['Type'],
  Spec['events']['Type'],
  Spec['props']['Type']
>;

/** The page of a path: the submenu it ends in, or the root. */
export const pageOf = (path: ReadonlyArray<string>) => path.at(-1) ?? '';

const closing = ($: Update, picked?: Spec['events']['Type']) => {
  const closed = ($.props.open === undefined ? $.evolve({ open: false, path: [] }) : $).emit(
    menuSheetEvent.OpenChanged({ open: false }),
  );
  return picked === undefined ? closed : closed.emit(picked);
};

export const menuSheetState = {
  init: ($: { readonly props: Spec['props']['Type'] }) => ({
    open: $.props.defaultOpen ?? false,
    path: [],
  }),
  update: ($: Update, message: Spec['message']['Type']) => {
    switch (message._tag) {
      case 'Open': {
        return ($.props.open === undefined ? $.evolve({ open: true, path: [] }) : $).emit(
          menuSheetEvent.OpenChanged({ open: true }),
        );
      }
      case 'Close': {
        return closing($);
      }
      case 'Back': {
        return $.evolve({ path: $.model.path.slice(0, -1) });
      }
      case 'Press': {
        const page = pageOf($.model.path);
        const entry = $.props.entries.find(
          (row) => row.value === message.value && row.page === page && row.kind !== 'label',
        );
        if (entry === undefined || entry.disabled) {
          return $.model;
        }
        if (entry.kind === 'sub') {
          return $.evolve({ path: [...$.model.path, entry.value] });
        }
        const picked =
          entry.kind === 'checkbox'
            ? menuSheetEvent.Picked({ value: entry.value, checked: !entry.checked })
            : menuSheetEvent.Picked({ value: entry.value });
        return closing($, picked);
      }
    }
  },
};
