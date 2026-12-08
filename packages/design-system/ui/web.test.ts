import { expect, test } from 'bun:test';

import { Alert } from '@repo/design-system/ui/web/alert';
import { Badge } from '@repo/design-system/ui/web/badge';
import { Button } from '@repo/design-system/ui/web/button';
import { Card } from '@repo/design-system/ui/web/card';
import { Checkbox } from '@repo/design-system/ui/web/checkbox';
import { Combobox } from '@repo/design-system/ui/web/combobox';
import { Dialog } from '@repo/design-system/ui/web/dialog';
import { Heading } from '@repo/design-system/ui/web/heading';
import { CartesianChart } from '@repo/design-system/ui/web/internal/cartesian-chart';
import { List, ListHeader, ListItem, ListNote } from '@repo/design-system/ui/web/list';
import { Menu } from '@repo/design-system/ui/web/menu';
import { Screen } from '@repo/design-system/ui/web/screen';
import { Select } from '@repo/design-system/ui/web/select';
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
} from '@repo/design-system/ui/web/sidebar';
import { Spinner } from '@repo/design-system/ui/web/spinner';
import { Steps } from '@repo/design-system/ui/web/steps';
import { Switch } from '@repo/design-system/ui/web/switch';
import { Tabs } from '@repo/design-system/ui/web/tabs';
import { Text } from '@repo/design-system/ui/web/text';
import { TextArea } from '@repo/design-system/ui/web/text-area';
import { TextField } from '@repo/design-system/ui/web/text-field';
import { Timeline } from '@repo/design-system/ui/web/timeline';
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

const StepsFixture = Html.component({
  name: 'StepsFixture',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    Steps(h, {
      steps: [{ title: 'Account' }, { title: 'Property' }, { title: 'Lease' }],
      currentStep: 1,
    }),
});

test('web steps expose current, completed and inactive states', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(StepsFixture, {});
        const list = play.root.get(HtmlLocator.role('list', { name: 'Steps' }));
        expect(list.children?.map((node) => node.attrs?.['data-state'])).toEqual([
          'completed',
          'current',
          'inactive',
        ]);
        expect(list.children?.[1]?.attrs?.['aria-current']).toBe('step');
        yield* play.expect(Locator.text('Property')).toExist();
      }),
    ).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
  );
});

const AreaGradient = Html.component({
  name: 'WebAreaGradientRenderTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.div.children(CartesianChart(h, 'chart-area-gradient'), CartesianChart(h, 'chart-area')),
});

test('web area gradient chart renders gradient stops and references them from area paths', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(AreaGradient, {});
        const nodes = Locator.elements(play.root.container);
        expect(nodes.find((node) => node.attrs?.['id'] === 'fillMobile')).toBeDefined();
        expect(
          nodes.map((node) => node.attrs).filter((attrs) => attrs?.['stop-opacity'] !== undefined),
        ).toEqual(
          expect.arrayContaining([
            expect.objectContaining({ offset: '5%', 'stop-opacity': '0.8' }),
            expect.objectContaining({ offset: '95%', 'stop-opacity': '0.1' }),
          ]),
        );
        expect(nodes.some((node) => node.attrs?.['fill'] === 'url(#fillMobile)')).toBe(true);
        expect(nodes.some((node) => node.attrs?.['fill'] === '#5e6ad2')).toBe(true);
      }),
    ).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
  );
});

const ComboboxFixture = Html.component({
  name: 'WebComboboxFixture',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    Combobox(h, {
      options: [
        { value: 'next', label: 'Next.js' },
        { value: 'astro', label: 'Astro' },
      ],
    }),
});
test('web combobox filters and selects an option', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(ComboboxFixture, {});
        yield* play.click(HtmlLocator.role('combobox'));
        yield* play.type(HtmlLocator.role('combobox', { name: 'Search framework...' }), 'ast');
        yield* play.expect(HtmlLocator.role('option', { name: 'Astro' })).toExist();
        yield* play.click(HtmlLocator.role('option', { name: 'Astro' }));
        expect(Locator.textOf(play.root.get(HtmlLocator.role('combobox')))).toContain('Astro');
      }),
    ).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
  );
});

const TimelineFixture = Html.component({
  name: 'WebTimelineFixture',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    Timeline(h, {
      items: [
        { title: 'Created', date: '9:00 AM', description: 'Record received.', variant: 'success' },
        { title: 'Needs review', variant: 'warning' },
        { title: 'Rejected', description: 'Invalid file.', variant: 'destructive' },
      ],
    }),
});

test('web timeline exposes event labels and hides decorative rail elements', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(TimelineFixture, {});
        yield* play.expect(HtmlLocator.role('list', { name: 'Timeline' })).toExist();
        yield* play
          .expect(HtmlLocator.role('listitem', { name: 'Created, 9:00 AM, Record received.' }))
          .toExist();
        yield* play.expect(HtmlLocator.role('listitem', { name: 'Needs review' })).toExist();
        const nodes = Locator.elements(play.root.container);
        expect(nodes.filter((node) => node.attrs?.['aria-hidden'] === 'true')).toHaveLength(5);
        yield* play
          .expect(HtmlLocator.role('listitem', { name: 'Rejected, Invalid file.' }))
          .toExist();
      }),
    ).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
  );
});

const SidebarLayoutFixture = Html.component({
  name: 'WebSidebarLayoutFixture',
  model: Schema.Struct({ section: Schema.String }),
  message: UiSchema.TaggedEnum({ Picked: { section: Schema.String } }),
}).make({
  init: () => ({ section: 'workflows' }),
  update: { Picked: ($, { section }) => $.evolve({ section }) },
  view: (h, model) =>
    SidebarLayout(h, { variant: 'inset' }).children(
      Sidebar(h, { variant: 'inset' }).children(
        SidebarHeader(h).children(SidebarTitle(h).children('Factory')),
        SidebarContent(h).children(
          SidebarItem(h, {
            key: 'workflows',
            label: 'Workflows',
            active: model.section === 'workflows',
            onPress: { _tag: 'Picked', section: 'workflows' },
          }),
          SidebarItem(h, {
            key: 'runs',
            label: 'Runs',
            active: model.section === 'runs',
            onPress: { _tag: 'Picked', section: 'runs' },
          }),
        ),
        SidebarFooter(h).children('Box ready'),
      ),
      SidebarInset(h, { variant: 'inset' }).children(
        SidebarInsetHeader(h).children(model.section),
        SidebarInsetContent(h).children(`Content for ${model.section}`),
      ),
    ),
});

test('web sidebar inset layout renders independent sidebar and inset landmarks and switches sections', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(SidebarLayoutFixture, {});
        yield* play.expect(HtmlLocator.role('complementary')).toExist();
        yield* play.expect(HtmlLocator.role('main')).toExist();
        yield* play.expect(Locator.text('Content for workflows')).toExist();
        yield* play.click(HtmlLocator.role('button', { name: 'Runs' }));
        yield* play.expect(Locator.text('Content for runs')).toExist();
        expect(
          play.root.get(HtmlLocator.role('button', { name: 'Runs' })).attrs?.['aria-current'],
        ).toBe('page');
      }),
    ).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
  );
});
