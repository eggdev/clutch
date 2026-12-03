import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { nativeTokens } from '@repo/design-system/ui/native-tokens';
import { Alert } from '@repo/design-system/ui/native/alert';
import { Badge } from '@repo/design-system/ui/native/badge';
import { Button } from '@repo/design-system/ui/native/button';
import { Card } from '@repo/design-system/ui/native/card';
import { Checkbox } from '@repo/design-system/ui/native/checkbox';
import { Dialog } from '@repo/design-system/ui/native/dialog';
import { Heading } from '@repo/design-system/ui/native/heading';
import { List, ListHeader, ListItem, ListNote, ListRow } from '@repo/design-system/ui/native/list';
import { Menu } from '@repo/design-system/ui/native/menu';
import { Screen } from '@repo/design-system/ui/native/screen';
import { Select } from '@repo/design-system/ui/native/select';
import { Spinner } from '@repo/design-system/ui/native/spinner';
import { Switch } from '@repo/design-system/ui/native/switch';
import { Tabs } from '@repo/design-system/ui/native/tabs';
import { Text } from '@repo/design-system/ui/native/text';
import { TextArea } from '@repo/design-system/ui/native/text-area';
import { TextField } from '@repo/design-system/ui/native/text-field';
import { Header, NativeThemeProvider, nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

const byLabel = (label: string): Locator.Locator =>
  Locator.make(`label ${label}`, (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === label),
  );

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

const Showcase = Native.component({
  name: 'NativeDesignSystemShowcase',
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
  reads: nativeThemeReads,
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
      Header(h).children(Heading(h, 1).children('Design System')),
      Heading(h, 2).children('Controls'),
      Card(h, { raised: true }).children(
        Badge(h, { label: 'Core', tone: 'accent' }),
        Alert(h, { title: 'Token check', description: 'Semantic tokens only', tone: 'danger' }),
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
      ListRow(h, { first: true, last: true }).children(Text(h).children('Row')),
    ),
});

const Root = Native.component({
  name: 'NativeDesignSystemRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => NativeThemeProvider(h, { view: () => Showcase(h, {}) }),
});

test('native core components render, respond to interaction and react to theme changes', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const device = yield* TestDevice.TestDevice;
        const play = yield* Play.make(Root, {});

        yield* play.expect(Locator.text('Design System')).toExist();
        yield* play.expect(Locator.text('Core')).toExist();
        yield* play.expect(byLabel('Syncing')).toExist();

        yield* play.fire(byLabel('Title'), 'input', { value: 'Roadmap' });
        yield* play.fire(byLabel('Notes'), 'input', { value: 'Ship native tier' });
        yield* play.expect(Locator.text('Summary: Roadmap')).toExist();

        yield* play.fire(byLabel('Accept terms'), 'press', {});
        yield* play.fire(byLabel('Enable alerts'), 'change', { checked: true });
        yield* play.expect(Locator.text('Agreed:true Alerts:true')).toExist();

        yield* play.fire(byLabel('Priority'), 'press', {});
        yield* play.fire(byLabel('Cancel'), 'press', {});
        yield* play.expect(Locator.text('Priority:medium')).toExist();

        yield* play.fire(byLabel('Priority'), 'press', {});
        yield* play.fire(byLabel('High'), 'press', {});
        yield* play.expect(Locator.text('Priority:high')).toExist();

        yield* play.fire(byLabel('Actions'), 'press', {});
        yield* play.expect(Locator.text('Mod+D')).toExist();
        yield* play.fire(byLabel('Archive'), 'press', {});
        yield* play.fire(byLabel('Details'), 'press', {});
        yield* play.expect(Locator.text('Action: archive')).toExist();

        yield* play.fire(byLabel('Open dialog'), 'press', {});
        yield* play.expect(Locator.text('Confirm action')).toExist();
        yield* play.expect(Locator.text('Dialog body')).toExist();
        yield* play.fire(byLabel('Confirm'), 'press', {});
        yield* play.expect(Locator.text('Confirmed')).toExist();

        device.setColorScheme('dark');
        yield* TestHost.settle;
        expect(play.root.get(byLabel('Title')).props?.['color']).toBe(nativeTokens.dark.fg);
      }),
    ).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios')))),
  );
});
