import { Pressable } from '@effect/ui-native/kit';
import {
  BlockSearchResultsMessage as Message,
  SEARCH_KINDS,
  SEARCH_RECENT,
  SEARCH_SUGGESTIONS,
  highlightParts,
  searchAge,
} from '@repo/design-system/ui/block-search-results-state';
import type { SearchItem, SearchKind } from '@repo/design-system/ui/block-search-results-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Button } from '@repo/design-system/ui/native/button';
import { Icon } from '@repo/design-system/ui/native/icon';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Clock, FileText, Folder, Search, Users } from 'lucide';

type M = typeof Message.Type;
const sp = nativeMetrics.spacing;

export const nativeSearchKindIcon = (h: ThemedH<M>, k: SearchKind, size = 16) => {
  if (k === 'doc') {
    return Icon(h, { icon: FileText, size, color: '#38bdf8' });
  }
  if (k === 'person') {
    return Icon(h, { icon: Users, size, color: '#34d399' });
  }
  return Icon(h, { icon: Folder, size, color: '#a78bfa' });
};

export const renderNativeHighlight = (
  h: ThemedH<M>,
  text: string,
  query: string,
  keyPrefix: string,
  baseStyle: Record<string, unknown>,
  lines?: number,
) => {
  const t = h.reads.theme;
  const parts = highlightParts(text, query);
  const node = h.text.style(baseStyle);
  const withLines = lines === undefined ? node : node.prop('numberOfLines', lines);
  return withLines.children(
    parts.map((part, i) =>
      part.hit
        ? h.text
            .key(`${keyPrefix}-${i}`)
            .style({ backgroundColor: t.warningTint, color: t.warningFg })
            .children(part.text)
        : part.text,
    ),
  );
};

export function renderNativeSuggestions(h: ThemedH<M>) {
  const t = h.reads.theme;
  return h.view
    .key('suggestions')
    .style({
      borderRadius: sp * 2.5,
      borderWidth: 1,
      borderStyle: 'solid',
      borderColor: t.line,
      backgroundColor: t.surfaceRaised,
      padding: sp,
      gap: 2,
    })
    .children(
      SEARCH_SUGGESTIONS.map((s, i) =>
        Pressable(h, {
          onPress: Message.PickedSuggestion({ text: s.text }),
          props: { pressedStyle: { opacity: 0.8 } },
        })
          .key(`s-${i}`)
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', `${s.text}, ${s.label}`)
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            gap: sp * 2,
            borderRadius: sp * 2,
            paddingHorizontal: sp * 3,
            paddingVertical: sp * 2,
          })
          .children(
            Icon(h, {
              icon: i < SEARCH_RECENT.length ? Clock : Search,
              size: 16,
              color: t.fgMuted,
            }),
            h.text
              .style({
                flex: 1,
                fontFamily: nativeMetrics.fontFamily,
                fontSize: sp * 3.5,
                color: t.fg,
              })
              .children(s.text),
            h.text
              .style({
                fontFamily: nativeMetrics.fontFamily,
                fontSize: nativeMetrics.textCaption,
                color: t.fgMuted,
              })
              .children(s.label),
          ),
      ),
    );
}

export function renderNativeSearchPreview(
  h: ThemedH<M>,
  active: SearchItem | undefined,
  query: string,
  opened: string,
) {
  const t = h.reads.theme;
  const chrome = blockChrome(t);
  const kind = active === undefined ? undefined : SEARCH_KINDS.find((k) => k.id === active.kind);
  if (active === undefined || kind === undefined) {
    return null;
  }
  return h.view
    .key('preview')
    .style({ ...chrome.divider.view, padding: sp * 5, gap: sp * 3 })
    .children(
      h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2 }).children(
        nativeSearchKindIcon(h, kind.id, 14),
        h.text
          .style({
            fontFamily: nativeMetrics.fontFamily,
            fontSize: nativeMetrics.textCaption,
            color: t.fgMuted,
          })
          .children(`${kind.noun} in ${active.path}`),
      ),
      renderNativeHighlight(h, active.title, query, 'pt', {
        fontFamily: nativeMetrics.fontFamily,
        fontSize: nativeMetrics.textBody,
        fontWeight: '600',
        color: t.fg,
      }),
      renderNativeHighlight(h, active.body, query, 'pb', {
        fontFamily: nativeMetrics.fontFamily,
        fontSize: sp * 3.5,
        lineHeight: 22,
        color: t.fg,
      }),
      h.text
        .style({
          fontFamily: nativeMetrics.fontFamily,
          fontSize: nativeMetrics.textCaption,
          color: t.fgMuted,
        })
        .children(`${active.team}. Edited by ${active.editor} ${searchAge(active.days)}.`),
      h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp * 3 }).children(
        Button(h, {
          variant: 'outline',
          size: 'sm',
          label: kind.open,
          onPress: Message.Opened({ id: active.id }),
        }),
        opened === active.id
          ? h.text
              .prop('accessibilityLiveRegion', 'polite')
              .style({
                fontFamily: nativeMetrics.fontFamily,
                fontSize: nativeMetrics.textCaption,
                color: t.fgMuted,
              })
              .children('Opened.')
          : null,
      ),
    );
}
