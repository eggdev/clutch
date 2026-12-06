import {
  menuCheckboxItem,
  menuGroup,
  menuItem,
  menuLabel,
  menuRadioGroup,
  menuRadioItem,
  menuSeparator,
  menuSub,
  menubarMenu,
} from '@repo/design-system/ui/menu-nodes';
import { Button } from '@repo/design-system/ui/web/button';
import { ContextMenu } from '@repo/design-system/ui/web/context-menu';
import { DropdownMenu } from '@repo/design-system/ui/web/dropdown-menu';
import { Menubar } from '@repo/design-system/ui/web/menubar';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

const view = stylex.create({
  dropdown: { display: 'flex', height: 560, alignItems: 'flex-start', gap: 32 },
  context: { display: 'flex', height: 420, alignItems: 'flex-start', gap: 32 },
  menubar: { height: 360 },
  keys: { height: 320 },
  area: {
    display: 'flex',
    height: 150,
    width: 300,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'var(--line)',
    fontSize: 14,
    lineHeight: '20px',
  },
  w48: { width: 192 },
  w56: { width: 224 },
  w64: { width: 256 },
});
const width = (name: 'w48' | 'w56' | 'w64') => stylex.props(view[name]).className;

const Choice = UiSchema.TaggedEnum({
  SetBookmarks: { value: Schema.Boolean },
  SetUrls: { value: Schema.Boolean },
  SetPerson: { value: Schema.String },
});
const Choices = Schema.Struct({
  bookmarks: Schema.Boolean,
  urls: Schema.Boolean,
  person: Schema.String,
});
const people = [
  { value: 'pedro', name: 'Pedro Duarte' },
  { value: 'colm', name: 'Colm Tuite' },
];

const DropdownDemo = Html.component({
  name: 'DropdownMenuGallery',
  model: Choices,
  message: Choice,
}).make({
  init: () => ({ bookmarks: true, urls: false, person: 'pedro' }),
  update: {
    SetBookmarks: ($, { value }) => $.evolve({ bookmarks: value }),
    SetUrls: ($, { value }) => $.evolve({ urls: value }),
    SetPerson: ($, { value }) => $.evolve({ person: value }),
  },
  view: (h, model) =>
    h.div.class(stylex.props(view.dropdown).className).children(
      DropdownMenu(h, {
        key: 'open',
        trigger: Button(h, { variant: 'outline', label: 'Open' }),
        className: width('w56'),
        nodes: [
          menuLabel({}, 'My Account'),
          menuSeparator(),
          menuGroup(
            menuItem({ value: 'profile', shortcut: '⇧⌘P' }, 'Profile'),
            menuItem({ value: 'billing', shortcut: '⌘B' }, 'Billing'),
            menuItem({ value: 'settings', shortcut: '⌘S' }, 'Settings'),
            menuItem({ value: 'shortcuts', disabled: true }, 'Keyboard shortcuts'),
          ),
          menuSeparator(),
          menuGroup(
            menuItem({ value: 'team' }, 'Team'),
            menuSub(
              { value: 'invite', label: 'Invite users' },
              menuItem({ value: 'email' }, 'Email'),
              menuItem({ value: 'message' }, 'Message'),
              menuSeparator(),
              menuItem({ value: 'more' }, 'More...'),
            ),
            menuItem({ value: 'new-team' }, 'New Team'),
          ),
          menuSeparator(),
          menuItem({ value: 'github' }, 'GitHub'),
          menuItem({ value: 'support' }, 'Support'),
          menuSeparator(),
          menuItem({ value: 'logout', shortcut: '⇧⌘Q' }, 'Log out'),
        ],
      }),
      DropdownMenu(h, {
        key: 'view',
        trigger: Button(h, { variant: 'outline', label: 'View' }),
        className: width('w56'),
        nodes: [
          menuLabel({}, 'Appearance'),
          menuSeparator(),
          menuCheckboxItem(
            {
              value: 'bookmarks',
              checked: model.bookmarks,
              onCheckedChange: (value) => Choice.SetBookmarks({ value }),
            },
            'Show bookmarks',
          ),
          menuCheckboxItem(
            {
              value: 'urls',
              checked: model.urls,
              onCheckedChange: (value) => Choice.SetUrls({ value }),
            },
            'Show full URLs',
          ),
          menuSeparator(),
          menuLabel({ inset: true }, 'People'),
          menuRadioGroup(
            { value: model.person, onValueChange: (value) => Choice.SetPerson({ value }) },
            ...people.map(({ value, name }) => menuRadioItem({ value }, name)),
            menuRadioItem({ value: 'ana', disabled: true }, 'Ana Silva'),
          ),
        ],
      }),
      Button(h, { variant: 'secondary', label: 'Outside' }),
    ),
});

const ContextDemo = Html.component({
  name: 'ContextMenuGallery',
  model: Choices,
  message: Choice,
}).make({
  init: () => ({ bookmarks: true, urls: false, person: 'pedro' }),
  update: {
    SetBookmarks: ($, { value }) => $.evolve({ bookmarks: value }),
    SetUrls: ($, { value }) => $.evolve({ urls: value }),
    SetPerson: ($, { value }) => $.evolve({ person: value }),
  },
  view: (h, model) =>
    h.div.class(stylex.props(view.context).className).children(
      ContextMenu(h, {
        key: 'page',
        trigger: h.div.class(stylex.props(view.area).className).children('Right click here'),
        className: width('w64'),
        nodes: [
          menuItem({ value: 'back', inset: true, shortcut: '⌘[' }, 'Back'),
          menuItem({ value: 'forward', inset: true, disabled: true, shortcut: '⌘]' }, 'Forward'),
          menuItem({ value: 'reload', inset: true, shortcut: '⌘R' }, 'Reload'),
          menuSub(
            { value: 'more', inset: true, label: 'More Tools', contentClassName: width('w48') },
            menuItem({ value: 'save', shortcut: '⇧⌘S' }, 'Save Page As...'),
            menuItem({ value: 'shortcut' }, 'Create Shortcut...'),
            menuItem({ value: 'window' }, 'Name Window...'),
            menuSeparator(),
            menuItem({ value: 'devtools' }, 'Developer Tools'),
          ),
          menuSeparator(),
          menuCheckboxItem(
            {
              value: 'bookmarks',
              checked: model.bookmarks,
              shortcut: '⌘⇧B',
              onCheckedChange: (value) => Choice.SetBookmarks({ value }),
            },
            'Show Bookmarks Bar',
          ),
          menuCheckboxItem(
            {
              value: 'urls',
              checked: model.urls,
              onCheckedChange: (value) => Choice.SetUrls({ value }),
            },
            'Show Full URLs',
          ),
          menuSeparator(),
          menuLabel({ inset: true }, 'People'),
          menuRadioGroup(
            { value: model.person, onValueChange: (value) => Choice.SetPerson({ value }) },
            ...people.map(({ value, name }) => menuRadioItem({ value }, name)),
          ),
        ],
      }),
    ),
});

const BarMessage = UiSchema.TaggedEnum({
  SetBookmarks: { value: Schema.Boolean },
  SetUrls: { value: Schema.Boolean },
  SetProfile: { value: Schema.String },
});
const MenubarDemo = Html.component({
  name: 'MenubarGallery',
  model: Schema.Struct({
    bookmarks: Schema.Boolean,
    urls: Schema.Boolean,
    profile: Schema.String,
  }),
  message: BarMessage,
}).make({
  init: () => ({ bookmarks: false, urls: true, profile: 'benoit' }),
  update: {
    SetBookmarks: ($, { value }) => $.evolve({ bookmarks: value }),
    SetUrls: ($, { value }) => $.evolve({ urls: value }),
    SetProfile: ($, { value }) => $.evolve({ profile: value }),
  },
  view: (h, model) =>
    h.div.class(stylex.props(view.menubar).className).children(
      Menubar(h, {
        key: 'bar',
        menus: [
          menubarMenu(
            { value: 'file', trigger: 'File' },
            menuItem({ value: 'new-tab', shortcut: '⌘T' }, 'New Tab'),
            menuItem({ value: 'new-window', shortcut: '⌘N' }, 'New Window'),
            menuItem({ value: 'incognito', disabled: true }, 'New Incognito Window'),
            menuSeparator(),
            menuSub(
              { value: 'share', label: 'Share' },
              menuItem({ value: 'email' }, 'Email link'),
              menuItem({ value: 'messages' }, 'Messages'),
              menuItem({ value: 'notes' }, 'Notes'),
            ),
            menuSeparator(),
            menuItem({ value: 'print', shortcut: '⌘P' }, 'Print...'),
          ),
          menubarMenu(
            { value: 'edit', trigger: 'Edit' },
            menuItem({ value: 'undo', shortcut: '⌘Z' }, 'Undo'),
            menuItem({ value: 'redo', shortcut: '⇧⌘Z' }, 'Redo'),
            menuSeparator(),
            menuSub(
              { value: 'find', label: 'Find' },
              menuItem({ value: 'search-web' }, 'Search the web'),
              menuSeparator(),
              menuItem({ value: 'find-item' }, 'Find...'),
              menuItem({ value: 'find-next' }, 'Find Next'),
              menuItem({ value: 'find-previous' }, 'Find Previous'),
            ),
            menuSeparator(),
            menuItem({ value: 'cut' }, 'Cut'),
            menuItem({ value: 'copy' }, 'Copy'),
            menuItem({ value: 'paste' }, 'Paste'),
          ),
          menubarMenu(
            { value: 'view', trigger: 'View' },
            menuCheckboxItem(
              {
                value: 'bookmarks',
                checked: model.bookmarks,
                onCheckedChange: (value) => BarMessage.SetBookmarks({ value }),
              },
              'Always Show Bookmarks Bar',
            ),
            menuCheckboxItem(
              {
                value: 'urls',
                checked: model.urls,
                onCheckedChange: (value) => BarMessage.SetUrls({ value }),
              },
              'Always Show Full URLs',
            ),
            menuSeparator(),
            menuItem({ value: 'reload', inset: true, shortcut: '⌘R' }, 'Reload'),
            menuItem(
              { value: 'force-reload', inset: true, disabled: true, shortcut: '⇧⌘R' },
              'Force Reload',
            ),
            menuSeparator(),
            menuItem({ value: 'fullscreen', inset: true }, 'Toggle Fullscreen'),
            menuSeparator(),
            menuItem({ value: 'sidebar', inset: true }, 'Hide Sidebar'),
          ),
          menubarMenu(
            { value: 'profiles', trigger: 'Profiles' },
            menuRadioGroup(
              {
                value: model.profile,
                onValueChange: (value) => BarMessage.SetProfile({ value }),
              },
              menuRadioItem({ value: 'andy' }, 'Andy'),
              menuRadioItem({ value: 'benoit' }, 'Benoit'),
              menuRadioItem({ value: 'luis' }, 'Luis'),
            ),
            menuSeparator(),
            menuItem({ value: 'edit-profile', inset: true }, 'Edit...'),
            menuSeparator(),
            menuItem({ value: 'add-profile', inset: true }, 'Add Profile...'),
          ),
        ],
      }),
    ),
});

/** Disabled items sit at both ends: the arrow keys skip them, and stay put when none lies beyond. */
const KeysDemo = Html.component({
  name: 'MenuKeysGallery',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.div.class(stylex.props(view.keys).className).children(
      Menubar(h, {
        key: 'bar',
        menus: [
          menubarMenu(
            { value: 'edit', trigger: 'Edit' },
            menuItem({ value: 'cut', disabled: true }, 'Cut'),
            menuItem({ value: 'copy' }, 'Copy'),
            menuItem({ value: 'paste' }, 'Paste'),
            menuItem({ value: 'delete', disabled: true }, 'Delete'),
            menuItem({ value: 'select-all', disabled: true }, 'Select all'),
          ),
        ],
      }),
    ),
});

export function galleryMenus<M>(h: Html.H<M>) {
  return {
    'dropdown-menu': () => DropdownDemo(h, { key: 'gallery-dropdown-menu' }),
    'context-menu': () => ContextDemo(h, { key: 'gallery-context-menu' }),
    menubar: () => MenubarDemo(h, { key: 'gallery-menubar' }),
    'menu-keys': () => KeysDemo(h, { key: 'gallery-menu-keys' }),
  };
}
