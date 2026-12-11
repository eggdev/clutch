import * as Native from '@effect/ui-native/Native';
import {
  loadingSampleMessage,
  loadingSampleSeconds,
  loadingSampleSpec,
  loadingSampleState,
} from '@repo/application/ui/gallery-loading-state';
import { button } from '@repo/design-system/ui/native/button';
import { icon as uiIcon } from '@repo/design-system/ui/native/icon';
import { item, itemList } from '@repo/design-system/ui/native/item';
import { loadingState } from '@repo/design-system/ui/native/loading-state';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { toggleGroup } from '@repo/design-system/ui/native/toggle-group';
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
  const glyph = (icon: typeof Pencil) => uiIcon(h, { icon, size: 16, color: fgMuted });
  return h.view.style({ width: 420, maxWidth: '100%', gap: 24 }).children(
    itemList(h, { divided: true }).children(
      item(h, {
        title: 'Profile',
        subtitle: 'Name, photo and contact details',
        leading: glyph(Pencil),
        trailing: glyph(ChevronRight),
        divider: true,
      }).key('profile'),
      item(h, {
        title: 'Files',
        subtitle: 'Uploads and exports',
        leading: glyph(Upload),
        trailing: glyph(ChevronRight),
        divider: true,
      }).key('files'),
      item(h, { title: 'Search history', leading: glyph(Search), divider: true }).key('search'),
      item(h, {
        title: 'Gallery',
        subtitle: 'Recent images',
        leading: glyph(Gallery),
        trailing: glyph(ChevronRight),
        disabled: true,
      }).key('gallery'),
    ),
    itemList(h).children(
      item(h, {
        title: 'Docs',
        subtitle: 'Read the guide',
        trailing: glyph(ChevronRight),
        content: h.text
          .style({ color: fgMuted, fontSize: 12, lineHeight: 16 })
          .children('Opened in this tab'),
      }).key('docs'),
      item(h, { title: 'Not interactive', interactive: false, subtitle: 'No hover state' }).key(
        'static',
      ),
    ),
  );
}

// The loaders mount on a press, as on web; the gallery's clock passes the seconds.
const LoadingDemo = Native.component({ ...loadingSampleSpec, reads: nativeThemeReads }).make({
  ...loadingSampleState,
  view: (h, model) =>
    model.started
      ? h.view.style({ gap: 24 }).children(
          loadingState(h, {
            key: 'churning',
            label: 'Churning',
            elapsed: loadingSampleSeconds(model),
          }),
          loadingState(h, { key: 'reading', label: 'Reading files', variant: 'Dots' }),
          loadingState(h, { key: 'indexing', label: 'Indexing', variant: 'Orbit' }),
        )
      : button(h, {
          variant: 'outline',
          size: 'sm',
          label: 'Start',
          onPress: loadingSampleMessage.Started(),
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
    toggleGroup(h, {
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
                uiIcon(h, {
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
