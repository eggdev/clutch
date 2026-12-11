import * as Native from '@effect/ui-native/Native';
import { fill } from '@repo/design-system/ui/block-analytics';
import type { FieldId, ZoneId } from '@repo/design-system/ui/block-pivot-builder-data';
import { ZONE_IDS, whereOf } from '@repo/design-system/ui/block-pivot-builder-data';
import type { BlockPivotBuilderOptions } from '@repo/design-system/ui/block-pivot-builder-options';
import {
  BlockPivotBuilderMessage as Message,
  blockPivotBuilderEmit,
  blockPivotBuilderProps,
  blockPivotBuilderSpec,
  blockPivotBuilderView,
  pivotMenuNodes,
} from '@repo/design-system/ui/block-pivot-builder-state';
import { blockPivotBuilderState } from '@repo/design-system/ui/block-pivot-builder-update';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { dropdownMenu } from '@repo/design-system/ui/native/dropdown-menu';
import { icon as uiIcon } from '@repo/design-system/ui/native/icon';
import { statusBody } from '@repo/design-system/ui/native/internal/block-analytics';
import { renderPivotTableNative } from '@repo/design-system/ui/native/internal/block-pivot-builder-table';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { switchControl } from '@repo/design-system/ui/native/switch';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { IconNode } from 'lucide';
import { Download, Shuffle, Trash2 } from 'lucide';

const Control = Native.component({ ...blockPivotBuilderSpec, reads: nativeThemeReads }).make({
  ...blockPivotBuilderState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const p = h.props;
    const view = blockPivotBuilderView(p, model);
    const { labels: words } = view;
    const download = Message.Downloaded({ csv: view.csv });
    const { FIELD_INFO, DIMENSIONS, MEASURES, DIM_VALUES, asDimId, labelOf } = view.cube;
    const { zones, hidden } = view;

    const bodyText = {
      fontFamily: nativeMetrics.fontFamily,
      fontSize: 13,
      lineHeight: 18,
      color: theme.fg,
    };
    const mutedText = { ...bodyText, color: theme.fgMuted };

    const chip = (where: 'pool' | ZoneId, field: FieldId) => {
      const info = FIELD_INFO[field] ?? { label: labelOf(field), kind: 'dimension' as const };
      const placedIn = whereOf(zones, field);
      const dim = asDimId(field);
      let suffix = '';
      if (where === 'pool') {
        suffix = placedIn === undefined ? '' : words[placedIn].toLowerCase();
      } else if (where === 'filters' && dim !== undefined) {
        suffix = fill(words.ofCount, {
          n: String(view.selectedOf(dim).length),
          count: String((DIM_VALUES[dim] ?? []).length),
        });
      }
      const triggerLabel = suffix === '' ? info.label : `${info.label} (${suffix})`;

      return dropdownMenu(h, {
        key: `pivot-menu-${where}-${field}`,
        trigger: { label: triggerLabel, variant: 'outline' },
        nodes: pivotMenuNodes(p, zones, hidden, field),
      });
    };

    const toolButton = (
      label: string,
      note: string,
      icon: IconNode,
      message: typeof Message.Type,
    ) =>
      button(h, {
        variant: 'outline',
        size: 'sm',
        onPress: message,
      })
        .prop('accessibilityLabel', `${label} ${note}`)
        .children(
          uiIcon(h, { icon, size: 14, color: theme.fg }),
          h.text.style({ ...bodyText, fontWeight: '500' }).children(label),
        );

    const lead = h.view
      .style(chrome.headerLead.view)
      .children(
        h.text.prop('accessibilityRole', 'header').style(chrome.title.text).children(p.title),
        p.subtitle !== '' && h.text.style(chrome.subtitle.text).children(p.subtitle),
      );
    if (p.status !== 'ready' || view.isEmpty) {
      return h.view
        .key('pivot-builder')
        .style(chrome.card.view)
        .children(
          h.view.style(chrome.header.view).children(lead),
          statusBody(h, {
            status: p.status,
            errorMessage: p.errorMessage,
            retry: p.canRetry ? Message.Retried() : undefined,
            empty: p.empty,
            isEmpty: view.isEmpty,
            labels: words,
            rows: 6,
            ready: () => null,
          }),
        );
    }

    return h.view
      .key('pivot-builder')
      .style(chrome.card.view)
      .children(
        h.view
          .style({ ...chrome.header.view, flexWrap: 'wrap', gap: 12 })
          .children(
            lead,
            h.view
              .style({ flexDirection: 'row', flexWrap: 'wrap', gap: 8 })
              .children(
                toolButton(words.swap, words.swapNote, Shuffle, Message.Swapped()),
                toolButton(words.clear, words.clearNote, Trash2, Message.Cleared()),
                toolButton(words.download, words.downloadNote, Download, download),
              ),
          ),
        h.view
          .style({
            padding: 16,
            gap: 14,
            borderBottomWidth: 1,
            borderStyle: 'solid',
            borderColor: theme.line,
          })
          .children(
            h.view
              .style({ gap: 8 })
              .children(
                h.text.style({ ...bodyText, fontWeight: '600' }).children(words.groupBy),
                h.view
                  .style({ flexDirection: 'row', flexWrap: 'wrap', gap: 8 })
                  .children(DIMENSIONS.map((d) => chip('pool', d))),
              ),
            h.view
              .style({ gap: 8 })
              .children(
                h.text.style({ ...bodyText, fontWeight: '600' }).children(words.figures),
                h.view
                  .style({ flexDirection: 'row', flexWrap: 'wrap', gap: 8 })
                  .children(MEASURES.map((m) => chip('pool', m))),
              ),
            h.view.style({ gap: 10 }).children(
              ZONE_IDS.map((zone) => {
                const list = zones[zone];
                return h.view
                  .key(`zone-${zone}`)
                  .style({
                    borderRadius: 10,
                    borderWidth: 1,
                    borderStyle: 'solid',
                    borderColor: theme.line,
                    padding: 12,
                    gap: 8,
                  })
                  .children(
                    h.text.style({ ...bodyText, fontWeight: '600' }).children(words[zone]),
                    list.length === 0
                      ? h.text.style(mutedText).children(words.noFields)
                      : h.view
                          .style({ flexDirection: 'row', flexWrap: 'wrap', gap: 8 })
                          .children(list.map((f) => chip(zone, f))),
                  );
              }),
            ),
          ),
        h.view
          .style({
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            paddingHorizontal: 16,
            paddingTop: 14,
          })
          .children(
            h.text.style({ ...mutedText, flexShrink: 1 }).children(view.summary),
            h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 8 }).children(
              h.text.style(mutedText).children(words.shade),
              switchControl(h, {
                key: 'pivot-shade',
                checked: model.shade,
                onCheckedChange: (on) => Message.Shaded({ on }),
              }),
            ),
          ),
        h.view.style({ padding: 16 }).children(
          renderPivotTableNative(
            h,
            {
              values: view.values,
              leaves: view.leaves,
              visibleRows: view.visibleRows,
              folded: view.folded,
              hasColumns: view.hasColumns,
              rowHeadingText: view.rowHeadingText,
              cell: view.cell,
              formatMeasure: view.formatMeasure,
              shadeRatio: view.shadeRatio,
              labels: words,
              labelOf,
            },
            view.rowDims.length > 0 || view.colDims.length > 0,
          ),
        ),
      );
  },
});

/**
 * Interactive pivot table builder: place fields into Filters, Columns, Rows,
 * and Values, fold subtotals, and toggle cell shading.
 */
export function blockPivotBuilder<M>(h: ThemedH<M>, options: BlockPivotBuilderOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: blockPivotBuilderProps(options),
    onEmit: blockPivotBuilderEmit(options),
  });
}
