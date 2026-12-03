import { expect, test } from 'bun:test';

import { Alert } from '@repo/design-system/ui/web/alert';
import { Badge } from '@repo/design-system/ui/web/badge';
import { Button } from '@repo/design-system/ui/web/button';
import { Card } from '@repo/design-system/ui/web/card';
import { Checkbox } from '@repo/design-system/ui/web/checkbox';
import { Dialog } from '@repo/design-system/ui/web/dialog';
import { Heading } from '@repo/design-system/ui/web/heading';
import { List, ListHeader, ListItem, ListNote } from '@repo/design-system/ui/web/list';
import { Menu } from '@repo/design-system/ui/web/menu';
import { Screen } from '@repo/design-system/ui/web/screen';
import { Select } from '@repo/design-system/ui/web/select';
import { Spinner } from '@repo/design-system/ui/web/spinner';
import { Switch } from '@repo/design-system/ui/web/switch';
import { Tabs } from '@repo/design-system/ui/web/tabs';
import { Text } from '@repo/design-system/ui/web/text';
import { TextArea } from '@repo/design-system/ui/web/text-area';
import { TextField } from '@repo/design-system/ui/web/text-field';
import { Effect, Layer, Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

const Message = UiSchema.TaggedEnum({
  SetTitle: { value: Schema.String },
  SetBody: { value: Schema.String },
  ToggleAgreed: { checked: Schema.Boolean },
  ToggleAlerts: { checked: Schema.Boolean },
  SetSelectOpen: { open: Schema.Boolean },
  SetPriority: { value: Schema.String },
  SetTab: { value: Schema.String },
  SetMenuOpen: { open: Schema.Boolean },
  PickMenu: { value: Schema.String },
  SetDialogOpen: { open: Schema.Boolean },
  ConfirmDialog: {},
});

const Showcase = Html.component({
  name: 'WebDesignSystemShowcase',
  model: Schema.Struct({
    title: Schema.String,
    body: Schema.String,
    agreed: Schema.Boolean,
    alerts: Schema.Boolean,
    selectOpen: Schema.Boolean,
    priority: Schema.NullOr(Schema.String),
    tab: Schema.String,
    menuOpen: Schema.Boolean,
    lastAction: Schema.String,
    dialogOpen: Schema.Boolean,
    confirmed: Schema.Boolean,
  }),
  message: Message,
}).make({
  init: () => ({
    title: '',
    body: '',
    agreed: false,
    alerts: false,
    selectOpen: false,
    priority: 'medium',
    tab: 'overview',
    menuOpen: false,
    lastAction: 'none',
    dialogOpen: false,
    confirmed: false,
  }),
  update: {
    SetTitle: ($, { value }) => $.evolve({ title: value }),
    SetBody: ($, { value }) => $.evolve({ body: value }),
    ToggleAgreed: ($, { checked }) => $.evolve({ agreed: checked }),
    ToggleAlerts: ($, { checked }) => $.evolve({ alerts: checked }),
    SetSelectOpen: ($, { open }) => $.evolve({ selectOpen: open }),
    SetPriority: ($, { value }) => $.evolve({ priority: value, selectOpen: false }),
    SetTab: ($, { value }) => $.evolve({ tab: value }),
    SetMenuOpen: ($, { open }) => $.evolve({ menuOpen: open }),
    PickMenu: ($, { value }) => $.evolve({ lastAction: value, menuOpen: false }),
    SetDialogOpen: ($, { open }) => $.evolve({ dialogOpen: open }),
    ConfirmDialog: ($) => $.evolve({ confirmed: true, dialogOpen: false }),
  },
  view: (h, model) =>
    Screen(h).children(
      Heading(h, 1).children('Design System'),
      Heading(h, 2).children('Controls'),
      Card(h, { raised: true }).children(
        Badge(h, { label: 'Core', tone: 'accent' }),
        Alert(h, {
          title: 'Token check',
          description: 'Semantic tokens only',
          tone: 'neutral',
        }),
        Spinner(h, { label: 'Syncing' }),
        TextField(h, {
          label: 'Title',
          value: model.title,
          onUpdate: (value) => Message.SetTitle({ value }),
        }),
        TextArea(h, {
          label: 'Notes',
          value: model.body,
          onUpdate: (value) => Message.SetBody({ value }),
        }),
        Checkbox(h, {
          key: 'agree',
          label: 'Accept terms',
          checked: model.agreed,
          onToggle: (checked) => Message.ToggleAgreed({ checked }),
        }),
        Switch(h, {
          label: 'Enable alerts',
          checked: model.alerts,
          onToggle: (checked) => Message.ToggleAlerts({ checked }),
        }),
        Select(h, {
          key: 'priority',
          label: 'Priority',
          open: model.selectOpen,
          value: model.priority,
          options: [
            { value: 'low', label: 'Low' },
            { value: 'medium', label: 'Medium' },
            { value: 'high', label: 'High' },
          ],
          onOpenChange: (open) => Message.SetSelectOpen({ open }),
          onSelect: (value) => Message.SetPriority({ value }),
        }),
        Tabs(h, {
          key: 'sections',
          value: model.tab,
          tabs: [
            {
              value: 'overview',
              label: 'Overview',
              content: Text(h).children(`Summary: ${model.title || 'empty'}`),
            },
            {
              value: 'details',
              label: 'Details',
              content: Text(h).children(`Action: ${model.lastAction}`),
            },
          ],
          onSelect: (value) => Message.SetTab({ value }),
        }),
        Menu(h, {
          key: 'actions',
          label: 'Actions',
          open: model.menuOpen,
          items: [
            { value: 'duplicate', label: 'Duplicate', shortcut: 'Mod+D' },
            { value: 'archive', label: 'Archive', shortcut: 'E', destructive: true },
          ],
          onOpenChange: (open) => Message.SetMenuOpen({ open }),
          onSelect: (value) => Message.PickMenu({ value }),
        }),
        Button(h, {
          label: 'Open dialog',
          primary: true,
          onPress: Message.SetDialogOpen({ open: true }),
        }),
        Dialog(h, {
          key: 'confirm',
          open: model.dialogOpen,
          title: 'Confirm action',
          description: 'Proceed with update',
          confirmLabel: 'Confirm',
          onConfirm: Message.ConfirmDialog(),
          onClose: Message.SetDialogOpen({ open: false }),
          content: Text(h).children('Dialog body'),
        }),
      ),
      ListHeader(h).children(Text(h).children(model.confirmed ? 'Confirmed' : 'Pending')),
      ListNote(h).children(`Agreed:${String(model.agreed)} Alerts:${String(model.alerts)}`),
      List(h).children(ListItem(h).children(Text(h).children(`Priority:${model.priority ?? ''}`))),
    ),
});

test('web core components render and handle input, toggles, tabs, menus and dialogs', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Showcase, {});
        yield* play.expect(Locator.text('Design System')).toExist();
        yield* play.expect(Locator.text('Core')).toExist();
        yield* play.expect(Locator.text('Token check')).toExist();
        yield* play.expect(HtmlLocator.role('status', { name: 'Syncing' })).toExist();

        yield* play.type(HtmlLocator.role('textbox', { name: 'Title' }), 'Roadmap');
        yield* play.type(HtmlLocator.role('textbox', { name: 'Notes' }), 'Ship core tier');
        yield* play.expect(Locator.text('Summary: Roadmap')).toExist();

        yield* play.click(HtmlLocator.role('checkbox'));
        yield* play.click(HtmlLocator.role('switch'));
        yield* play.expect(Locator.text('Agreed:true Alerts:true')).toExist();
        expect(play.root.get(HtmlLocator.role('checkbox')).attrs?.['aria-checked']).toBe('true');
        expect(play.root.get(HtmlLocator.role('switch')).attrs?.['aria-checked']).toBe('true');

        yield* play.click(HtmlLocator.role('combobox'));
        yield* play.click(HtmlLocator.role('option', { name: 'High' }));
        yield* play.expect(Locator.text('Priority:high')).toExist();

        yield* play.click(HtmlLocator.role('button', { name: 'Actions' }));
        yield* play.expect(Locator.text('Mod+D')).toExist();
        yield* play.click(HtmlLocator.role('menuitem', { name: 'Archive' }));
        yield* play.click(HtmlLocator.role('tab', { name: 'Details' }));
        yield* play.expect(Locator.text('Action: archive')).toExist();

        yield* play.click(HtmlLocator.role('button', { name: 'Open dialog' }));
        yield* play.expect(Locator.text('Confirm action')).toExist();
        yield* play.expect(Locator.text('Dialog body')).toExist();
        yield* play.click(HtmlLocator.role('button', { name: 'Confirm' }));
        yield* play.expect(Locator.text('Confirmed')).toExist();
      }),
    ).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
  );
});
