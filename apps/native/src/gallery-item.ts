import * as Native from '@effect/ui-native/Native';
import { Button } from '@repo/design-system/ui/native/button';
import { Icon } from '@repo/design-system/ui/native/icon';
import { Item, ItemList } from '@repo/design-system/ui/native/item';
import { LoadingState } from '@repo/design-system/ui/native/loading-state';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ToggleGroup } from '@repo/design-system/ui/native/toggle-group';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import {
  Bold,
  ChevronRight,
  Image as Gallery,
  Italic,
  Pencil,
  Search,
  TextAlignCenter,
  TextAlignEnd,
  TextAlignJustify,
  TextAlignStart,
  Underline,
  Upload,
} from 'lucide';

function itemDemo<M>(h: ThemedH<M>) {
  const { fgMuted } = h.reads.theme;
  const glyph = (icon: typeof Pencil) => Icon(h, { icon, size: 16, color: fgMuted });
  return h.view.style({ width: 420, maxWidth: '100%', gap: 24 }).children(
    ItemList(h, { divided: true }).children(
      Item(h, {
        title: 'Profile',
        subtitle: 'Name, photo and contact details',
        leading: glyph(Pencil),
        trailing: glyph(ChevronRight),
        divider: true,
      }).key('profile'),
      Item(h, {
        title: 'Files',
        subtitle: 'Uploads and exports',
        leading: glyph(Upload),
        trailing: glyph(ChevronRight),
        divider: true,
      }).key('files'),
      Item(h, { title: 'Search history', leading: glyph(Search), divider: true }).key('search'),
      Item(h, {
        title: 'Gallery',
        subtitle: 'Recent images',
        leading: glyph(Gallery),
        trailing: glyph(ChevronRight),
        disabled: true,
      }).key('gallery'),
    ),
    ItemList(h).children(
      Item(h, {
        title: 'Docs',
        subtitle: 'Read the guide',
        trailing: glyph(ChevronRight),
        content: h.text
          .style({ color: fgMuted, fontSize: 12, lineHeight: 16 })
          .children('Opened in this tab'),
      }).key('docs'),
      Item(h, { title: 'Not interactive', interactive: false, subtitle: 'No hover state' }).key(
        'static',
      ),
    ),
  );
}

const Started = UiSchema.TaggedEnum({ Started: {} });
// The elapsed counter ticks from mount, so the loaders mount on a press, as on web.
const LoadingDemo = Native.component({
  name: 'GalleryLoadingState',
  reads: nativeThemeReads,
  model: Schema.Struct({ started: Schema.Boolean }),
  message: Started,
}).make({
  init: () => ({ started: false }),
  update: { Started: ($) => $.evolve({ started: true }) },
  view: (h, model) =>
    model.started
      ? h.view
          .style({ gap: 24 })
          .children(
            LoadingState(h, { key: 'churning', label: 'Churning' }),
            LoadingState(h, { key: 'reading', label: 'Reading files', variant: 'Dots' }),
            LoadingState(h, { key: 'indexing', label: 'Indexing', variant: 'Orbit' }),
          )
      : Button(h, {
          variant: 'outline',
          size: 'sm',
          label: 'Start',
          onPress: Started.Started(),
        }),
});

const marks = [
  { value: 'bold', label: 'Bold', icon: Bold },
  { value: 'italic', label: 'Italic', icon: Italic },
  { value: 'underline', label: 'Underline', icon: Underline },
] as const;
const alignments = [
  { value: 'left', label: 'Align left', icon: TextAlignStart },
  { value: 'center', label: 'Align center', icon: TextAlignCenter },
  { value: 'right', label: 'Align right', icon: TextAlignEnd },
  { value: 'justify', label: 'Justify', icon: TextAlignJustify },
] as const;

function toolbarDemo<M>(h: ThemedH<M>) {
  const group = (
    key: string,
    label: string,
    entries: ReadonlyArray<{ value: string; label: string; icon: typeof Bold }>,
    options: { type: 'single' | 'multiple'; defaultValue?: string },
  ) =>
    ToggleGroup(h, {
      key,
      ...options,
      variant: 'toolbar',
      spacing: '0',
      attrs: { 'aria-label': label },
      view: (g) =>
        g
          .root()
          .style({ alignSelf: 'center' })
          .children(
            entries.map((entry) =>
              g.item(entry.value, { attrs: { 'aria-label': entry.label } }).children(
                Icon(h, {
                  icon: entry.icon,
                  size: 16,
                  strokeWidth: 1.5,
                  color: h.reads.theme.fg,
                }),
              ),
            ),
          ),
    });
  return h.view
    .style({
      width: 344,
      maxWidth: '100%',
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 16,
      paddingVertical: 24,
      gap: 8,
      backgroundColor: h.reads.theme.surface,
    })
    .children(
      group('marks', 'Text formatting', marks, { type: 'multiple' }),
      group('align', 'Text alignment', alignments, { type: 'single', defaultValue: 'left' }),
    );
}

export function galleryItem<M>(h: ThemedH<M>) {
  return {
    item: () => itemDemo(h),
    'loading-state': () => LoadingDemo(h, { key: 'gallery-loading-state' }),
    'icon-toolbar': () => toolbarDemo(h),
  };
}
