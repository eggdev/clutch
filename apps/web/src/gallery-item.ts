import {
  loadingSampleMessage,
  loadingSampleSeconds,
  loadingSampleSpec,
  loadingSampleState,
} from '@repo/application/ui/gallery-loading-state';
import { color, space } from '@repo/design-system/ui/tokens.stylex';
import { button } from '@repo/design-system/ui/web/button';
import { icon as uiIcon } from '@repo/design-system/ui/web/icon';
import { item, itemList } from '@repo/design-system/ui/web/item';
import { loadingState } from '@repo/design-system/ui/web/loading-state';
import { toggleGroup } from '@repo/design-system/ui/web/toggle-group';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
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

const layout = stylex.create({
  items: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[6],
    width: 'calc(var(--spacing) * 105)',
  },
  note: { color: color.fgMuted, fontSize: space[3], lineHeight: space[4] },
  loaders: { display: 'flex', flexDirection: 'column', gap: space[6] },
  toolbarCard: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 'calc(var(--spacing) * 86)',
    paddingInline: space[4],
    paddingBlock: space[6],
    backgroundColor: color.surface,
    color: color.fg,
  },
  toolbars: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: space[2] },
});

function itemDemo<M>(h: Html.H<M>) {
  const glyph = (icon: typeof Pencil) => uiIcon(h, { icon, size: 16 });
  return h.div.class(stylex.props(layout.items).className).children(
    itemList(h, { divided: true }).children(
      item(h, {
        title: 'Profile',
        subtitle: 'Name, photo and contact details',
        leading: glyph(Pencil),
        trailing: glyph(ChevronRight),
      }).key('profile'),
      item(h, {
        title: 'Files',
        subtitle: 'Uploads and exports',
        leading: glyph(Upload),
        trailing: glyph(ChevronRight),
      }).key('files'),
      item(h, { title: 'Search history', leading: glyph(Search) }).key('search'),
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
        element: h.a.attr('href', '#docs'),
        trailing: glyph(ChevronRight),
        content: h.span.class(stylex.props(layout.note).className).children('Opened in this tab'),
      }).key('docs'),
      item(h, { title: 'Not interactive', interactive: false, subtitle: 'No hover state' }).key(
        'static',
      ),
    ),
  );
}

// The loaders mount on a click; the gallery's clock then passes the seconds to the first one.
const LoadingDemo = Html.component(loadingSampleSpec).make({
  ...loadingSampleState,
  view: (h, model) =>
    model.started
      ? h.div.class(stylex.props(layout.loaders).className).children(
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

function toolbarDemo<M>(h: Html.H<M>) {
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
          .children(
            entries.map((entry) =>
              g
                .item(entry.value, { attrs: { 'aria-label': entry.label } })
                .children(uiIcon(h, { icon: entry.icon, size: 16, strokeWidth: 1.5 })),
            ),
          ),
    });
  return h.div
    .class(stylex.props(layout.toolbarCard).className)
    .children(
      h.div
        .class(stylex.props(layout.toolbars).className)
        .children(
          group('marks', 'Text formatting', marks, { type: 'multiple' }),
          group('align', 'Text alignment', alignments, { type: 'single', defaultValue: 'left' }),
        ),
    );
}

export function galleryItem<M>(h: Html.H<M>) {
  return {
    item: () => itemDemo(h),
    'loading-state': () => LoadingDemo(h, { key: 'gallery-loading-state' }),
    'icon-toolbar': () => toolbarDemo(h),
  };
}
