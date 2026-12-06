import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { nativeTokens } from '@repo/design-system/ui/native-tokens';
import { Alert } from '@repo/design-system/ui/native/alert';
import { Avatar } from '@repo/design-system/ui/native/avatar';
import { Badge } from '@repo/design-system/ui/native/badge';
import { Button } from '@repo/design-system/ui/native/button';
import { Card } from '@repo/design-system/ui/native/card';
import { Checkbox } from '@repo/design-system/ui/native/checkbox';
import { Dialog } from '@repo/design-system/ui/native/dialog';
import { Heading } from '@repo/design-system/ui/native/heading';
import { List, ListHeader, ListItem, ListNote, ListRow } from '@repo/design-system/ui/native/list';
import { Menu } from '@repo/design-system/ui/native/menu';
import { Notification } from '@repo/design-system/ui/native/notification';
import { Screen } from '@repo/design-system/ui/native/screen';
import { Select } from '@repo/design-system/ui/native/select';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarInset,
  SidebarInsetContent,
  SidebarInsetHeader,
  SidebarItem,
  SidebarLayout,
  SidebarTitle,
} from '@repo/design-system/ui/native/sidebar';
import { Skeleton } from '@repo/design-system/ui/native/skeleton';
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

const SkeletonView = Native.component({
  name: 'NativeSkeletonTest',
  model: Schema.Null,
  message: Schema.Never,
  reads: nativeThemeReads,
}).make({
  init: () => null,
  update: {},
  view: (h) => Skeleton(h).style({ width: 40, height: 12 }),
});
const SkeletonRoot = Native.component({
  name: 'NativeSkeletonRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => NativeThemeProvider(h, { view: () => SkeletonView(h, {}) }),
});

test('native skeleton pulses at rest, stops for reduced motion, and keeps caller styles chainable', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const device = yield* TestDevice.TestDevice;
        const play = yield* Play.make(SkeletonRoot, {});
        yield* TestHost.settle;
        const skeleton = () =>
          play.root.get(
            Locator.make('skeleton', (root) =>
              Locator.elements(root).filter((node) => node.props?.['width'] === 40),
            ),
          );
        expect(skeleton().props?.['animation']).toMatchObject({ opacity: { value: 0.5 } });
        expect(skeleton().props).toMatchObject({ width: 40, height: 12 });
        device.setAccessibility('reduceMotion', true);
        yield* TestHost.settle;
        expect(skeleton().props?.['animation']).toBeUndefined();
        expect(skeleton().props).toMatchObject({ width: 40, height: 12 });
      }),
    ).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios')))),
  );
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

const NotificationMessage = UiSchema.TaggedEnum({ Dismissed: { id: Schema.String } });
const NotificationSample = Native.component({
  name: 'NativeNotificationAdapterTest',
  model: Schema.Struct({ dismissed: Schema.Boolean }),
  message: NotificationMessage,
  reads: nativeThemeReads,
}).make({
  init: () => ({ dismissed: false }),
  update: { Dismissed: ($) => $.evolve({ dismissed: true }) },
  view: (h, model) =>
    model.dismissed
      ? h.view.children()
      : (Notification(h, {
          id: 'payment',
          title: 'Payment received',
          description: 'March payment processed.',
          onDismiss: () => NotificationMessage.Dismissed({ id: 'payment' }),
        }) ?? h.view.children()),
});
const NotificationRoot = Native.component({
  name: 'NativeNotificationAdapterRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => NativeThemeProvider(h, { view: () => NotificationSample(h, {}) }),
});

test('native notification dismiss dispatch removes it from source state', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* Play.make(NotificationRoot, {});
        yield* play.expect(Locator.text('Payment received')).toExist();
        const dismiss = byLabel('Dismiss');
        yield* play.fire(dismiss, 'press', {});
        yield* TestHost.settle;
        expect(
          Locator.elements(play.root.container).filter((node) => node.text === 'Payment received'),
        ).toHaveLength(0);
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios')))),
    ),
  );
});

const AvatarSample = Native.component({
  name: 'NativeAvatarSample',
  model: Schema.Null,
  message: Schema.Never,
  reads: nativeThemeReads,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    Avatar(h, {
      key: 'avatar-test',
      src: 'https://example.com/avatar.png',
      view: (parts) =>
        parts
          .root()
          .children(
            parts.image({ alt: 'Profile photo' }),
            parts.fallback()?.children(h.text.children('AB')),
          ),
    }),
});
const AvatarRoot = Native.component({
  name: 'NativeAvatarRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => NativeThemeProvider(h, { view: () => AvatarSample(h, {}) }),
});

test('native avatar shows fallback after failure and image after successful load', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(AvatarRoot, {});
      const image = Locator.tag('image');
      const fallback = Locator.text('AB');
      expect(play.root.get(fallback)).toBeDefined();
      yield* play.fire(image, 'error', { error: 'network error' });
      yield* TestHost.settle;
      expect(play.root.get(fallback)).toBeDefined();
      yield* play.fire(image, 'load', {
        source: { uri: 'https://example.com/avatar.png', width: 40, height: 40 },
      });
      yield* TestHost.settle;
      expect(play.root.query(fallback)).toBeUndefined();
      expect(play.root.get(image).props?.['accessible']).toBe(true);
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});

const SidebarInsetSample = Native.component({
  name: 'NativeSidebarInsetSample',
  reads: nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    SidebarLayout(h, { variant: 'inset' }).children(
      Sidebar(h, { variant: 'inset' }).children(
        SidebarHeader(h).children(SidebarTitle(h).children('Factory')),
        SidebarContent(h).children(
          SidebarItem(h, { key: 'home', label: 'Workflows', active: true }),
        ),
        SidebarFooter(h).children(h.text.children('Footer')),
      ),
      SidebarInset(h, { variant: 'inset' }).children(
        SidebarInsetHeader(h).children(h.text.children('Header')),
        SidebarInsetContent(h).children(h.text.children('Inset body')),
      ),
    ),
});
const SidebarInsetRoot = Native.component({
  name: 'NativeSidebarInsetRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => NativeThemeProvider(h, { view: () => SidebarInsetSample(h, {}) }),
});

test('native sidebar inset layout mounts independent scroll views for sidebar and inset', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(SidebarInsetRoot, {});
      expect(play.root.all(Locator.tag('scroll'))).toHaveLength(2);
      expect(play.root.get(Locator.text('Inset body'))).toBeDefined();
      expect(play.root.get(byLabel('Workflows'))).toBeDefined();
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
