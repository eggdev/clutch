import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import {
  channelIds,
  channels,
  DROP_ORANGE,
  dropNodes,
  fmt,
  journeyCaption,
  linkPath,
  links,
  NODE_W,
  optionLabel,
  percent,
  sourceNodes,
  STEP_GREEN,
  stepNames,
  stepNodes,
  subPath,
  totals,
} from '@repo/design-system/ui/block-journey-flow-data';
import type { JourneyLink } from '@repo/design-system/ui/block-journey-flow-data';
import type { BlockJourneyFlowOptions } from '@repo/design-system/ui/block-journey-flow-options';
import {
  BlockJourneyFlowMessage as Message,
  blockJourneyFlowSpec,
  blockJourneyFlowState,
  blockJourneyFlowView,
} from '@repo/design-system/ui/block-journey-flow-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { BlockRangePicker } from '@repo/design-system/ui/native/block-range-picker';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { chartPath, chartSurface } from '@repo/design-system/ui/native/internal/chart-svg';
import { RollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const rectShape = (x: number, y: number, w: number, h: number, fill: string) =>
  chartPath.prop('d', `M${x} ${y}h${w}v${h}h${-w}Z`).prop('fill', fill);

const Control = Native.component({ ...blockJourneyFlowSpec, reads: nativeThemeReads }).make({
  ...blockJourneyFlowState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const sp = nativeMetrics.spacing;
    const { tab, trace, tracedChannel, visited, attended } = blockJourneyFlowView(model);

    const lit = (l: JourneyLink): boolean => {
      if (trace === '') {
        return true;
      }
      if (trace.startsWith('c:')) {
        return false;
      }
      if (trace.startsWith('l:')) {
        return trace === l.hit;
      }
      return l.from === trace || l.to === trace;
    };

    const shapes = [
      ...links.flatMap((l) => {
        const full = lit(l);
        let dim = 0.12;
        if (trace === '') {
          dim = 0.4;
        } else if (full) {
          dim = 0.5;
        }
        const list = [
          chartPath
            .key(`link-${l.hit}-${l.to}`)
            .prop('d', linkPath(l))
            .prop('fill', nativeColor(l.color))
            .prop('fillOpacity', dim),
        ];
        if (tracedChannel !== undefined) {
          const d = subPath(l, tracedChannel);
          if (d !== '') {
            list.push(
              chartPath
                .key(`sub-${l.hit}-${l.to}`)
                .prop('d', d)
                .prop('fill', nativeColor(l.color))
                .prop('fillOpacity', 0.55),
            );
          }
        }
        return list;
      }),
      ...sourceNodes.map((n, i) => {
        const chId = channelIds[i];
        return rectShape(
          n.x,
          n.top,
          NODE_W,
          n.height,
          chId === undefined ? theme.accent : nativeColor(channels[chId].node),
        ).key(`src-${n.hit}`);
      }),
      ...stepNodes.map((n) =>
        rectShape(n.x, n.top, NODE_W, n.height, nativeColor(STEP_GREEN)).key(`step-${n.hit}`),
      ),
      ...dropNodes.map((n) =>
        rectShape(n.x, n.top, NODE_W, n.height, nativeColor(DROP_ORANGE)).key(`drop-${n.hit}`),
      ),
    ];

    const kpi = (key: string, label: string, text: string, last = false) =>
      h.view
        .key(`kpi-${key}`)
        .style({
          flex: 1,
          paddingHorizontal: sp * 4,
          paddingVertical: sp * 3,
          borderRightWidth: last ? 0 : 1,
          borderStyle: 'solid',
          borderColor: theme.line,
        })
        .children(
          h.text
            .style({ fontFamily: nativeMetrics.fontFamily, fontSize: 12, color: theme.fgMuted })
            .children(label),
          RollingNumber(h, {
            key: `kpi-${key}`,
            text,
          }).style({ fontSize: 22, fontWeight: '600', color: theme.fg }),
        );

    return h.view
      .prop('accessible', true)
      .prop('accessibilityLabel', 'Booking journey')
      .style(chrome.card.view)
      .children(
        h.view.style(chrome.header.view).children(
          h.view
            .style(chrome.headerLead.view)
            .children(
              h.text.style(chrome.title.text).children('Booking journey'),
              h.text.style(chrome.subtitle.text).children('Oct 2 to Oct 31'),
            ),
          BlockRangePicker(h, {
            key: 'journey-channel',
            label: 'Channel',
            options: [
              { value: 'all', label: 'All' },
              { value: 'search', label: 'Search' },
              { value: 'ads', label: 'Ads' },
              { value: 'referral', label: 'Referral' },
            ],
            value: tab,
            onChange: (value) => Message.PickedChannel({ value }),
          }),
        ),
        h.view
          .style({
            flexDirection: 'row',
            borderBottomWidth: 1,
            borderStyle: 'solid',
            borderColor: theme.line,
          })
          .children(
            kpi('visited', 'Visited', fmt(visited)),
            kpi('attended', 'Attended', fmt(attended)),
            kpi('rate', 'Attendance rate', `${percent(attended, visited)}%`, true),
          ),
        h.view.style({ paddingHorizontal: sp * 5, paddingTop: sp * 4, gap: sp * 3 }).children(
          h.text
            .style({ fontFamily: nativeMetrics.fontFamily, fontSize: 13, color: theme.fgMuted })
            .children(journeyCaption(trace)),
          chartSurface
            .prop('vbWidth', 100)
            .prop('vbHeight', 100)
            .prop('bbWidth', '100%')
            .prop('bbHeight', 200)
            .style({ width: '100%', height: 200 })
            .children(shapes),
          h.view
            .style({ flexDirection: 'row', flexWrap: 'wrap', gap: sp * 2, paddingBottom: sp * 4 })
            .children(
              ...stepNodes.map((n, k) => {
                const selected = trace === n.hit;
                return Pressable(h, {
                  onPress: Message.Clicked({ hit: n.hit }),
                })
                  .style({
                    paddingHorizontal: sp * 2.5,
                    paddingVertical: sp * 1.5,
                    borderRadius: nativeMetrics.radiusPill,
                    borderWidth: 1,
                    borderStyle: 'solid',
                    borderColor: selected ? theme.fg : theme.line,
                    backgroundColor: selected ? theme.press : 'transparent',
                  })
                  .key(n.hit)
                  .prop('accessibilityLabel', optionLabel(n.hit))
                  .prop('accessibilityState', { selected })
                  .children(
                    h.text
                      .style({
                        fontFamily: nativeMetrics.fontFamily,
                        fontSize: 12,
                        color: selected ? theme.fg : theme.fgMuted,
                      })
                      .children(`${stepNames[k] ?? ''}: ${fmt(totals[k] ?? 0)}`),
                  );
              }),
            ),
        ),
      );
  },
});

export function BlockJourneyFlow<M>(h: ThemedH<M>, options: BlockJourneyFlowOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
