import { Pan, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { fill } from '@repo/design-system/ui/block-analytics';
import type {
  AccountStatus,
  BlockCustomerGalaxyOptions,
} from '@repo/design-system/ui/block-customer-galaxy-options';
import { buildGalaxyScene } from '@repo/design-system/ui/block-customer-galaxy-scene';
import {
  BlockCustomerGalaxyMessage as Message,
  blockCustomerGalaxyEmit,
  blockCustomerGalaxyProps,
  blockCustomerGalaxySpec,
  blockCustomerGalaxyState,
  blockCustomerGalaxyView,
} from '@repo/design-system/ui/block-customer-galaxy-state';
import { STATUSES } from '@repo/design-system/ui/block-customer-galaxy-world';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { BlockRangePicker } from '@repo/design-system/ui/native/block-range-picker';
import { Button } from '@repo/design-system/ui/native/button';
import { Icon } from '@repo/design-system/ui/native/icon';
import { StatusBody } from '@repo/design-system/ui/native/internal/block-analytics';
import {
  chartPath,
  chartSurface,
  chartText,
} from '@repo/design-system/ui/native/internal/chart-svg';
import { RollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Maximize, Minus, Plus } from 'lucide';

const STAGE_W = 320;
const STAGE_H = 240;

const ringPath = (cx: number, cy: number, r: number) =>
  `M ${cx - r} ${cy} a ${r} ${r} 0 1 0 ${r * 2} 0 a ${r} ${r} 0 1 0 ${-r * 2} 0`;

const Control = Native.component({ ...blockCustomerGalaxySpec, reads: nativeThemeReads }).make({
  ...blockCustomerGalaxyState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const p = h.props;
    const v = blockCustomerGalaxyView(p, model);
    const { labels: words, flown, ranked, top, status, fmtMoney, fmtCount } = v;
    const statusFill: Readonly<Record<AccountStatus, string>> = {
      healthy: theme.successFg,
      steady: theme.data1Fill,
      risk: theme.warningFg,
      leaving: theme.errorFg,
    };
    const slots = [
      theme.data1Fill,
      theme.data2Fill,
      theme.data3Fill,
      theme.data4Fill,
      theme.data5Fill,
      theme.data6Fill,
      theme.data7Fill,
      theme.data8Fill,
      theme.data9Fill,
    ];
    const toneFill = (tone: { readonly status?: AccountStatus; readonly slot?: number }) =>
      tone.status === undefined
        ? (slots[(tone.slot ?? 1) - 1] ?? theme.data1Fill)
        : statusFill[tone.status];
    const scene = buildGalaxyScene(
      v.world,
      { ...model, group: v.group },
      STAGE_W,
      STAGE_H,
      statusFill,
    );

    const muted12 = {
      fontFamily: nativeMetrics.fontFamily,
      fontSize: 12,
      lineHeight: 16,
      color: theme.fgMuted,
    };

    const header = h.view
      .style({
        paddingHorizontal: 20,
        paddingVertical: 16,
        gap: 12,
        borderBottomWidth: 1,
        borderColor: theme.line,
      })
      .children(
        h.view
          .style({ gap: 2 })
          .children(
            h.text.prop('accessibilityRole', 'header').style(chrome.title.text).children(p.title),
            p.subtitle !== '' && h.text.style(chrome.subtitle.text).children(p.subtitle),
          ),
        BlockRangePicker(h, {
          key: 'customer-galaxy-group',
          label: words.groupBy,
          options: v.groupOptions,
          value: v.group,
          onChange: (group) => Message.SetGroup({ group }),
        }),
      );
    if (p.status !== 'ready' || v.isEmpty) {
      return h.view
        .key('customer-galaxy')
        .prop('accessibilityLabel', p.title)
        .prop('accessibilityState', { busy: p.status === 'loading' })
        .style(chrome.card.view)
        .children(
          header,
          StatusBody(h, {
            status: p.status,
            errorMessage: p.errorMessage,
            retry: p.canRetry ? Message.Retried() : undefined,
            empty: p.empty,
            isEmpty: v.isEmpty,
            labels: words,
            rows: 6,
            ready: () => null,
          }),
        );
    }

    return h.view
      .key('customer-galaxy')
      .prop('accessibilityLabel', p.title)
      .style(chrome.card.view)
      .children(
        header,
        h.view
          .style({
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: 12,
            paddingHorizontal: 20,
            paddingTop: 12,
          })
          .children(
            ...STATUSES.map((name) =>
              h.view
                .key(name)
                .style({ flexDirection: 'row', alignItems: 'center', gap: 6 })
                .children(
                  h.view.style({
                    width: 8,
                    height: 8,
                    borderRadius: 4,
                    backgroundColor: statusFill[name],
                  }),
                  h.text.style(muted12).children(v.statusWord[name]),
                ),
            ),
          ),
        Pan(h, {
          onMove: (g) => Message.Turned({ dyaw: g.dx * 0.01, dpitch: -g.dy * 0.01 }),
        })
          .key('galaxy-pan')
          .style({ alignItems: 'center', paddingTop: 8 })
          .children(
            chartSurface
              .prop('vbWidth', STAGE_W)
              .prop('vbHeight', STAGE_H)
              .prop('bbWidth', STAGE_W)
              .prop('bbHeight', STAGE_H)
              .style({ width: STAGE_W, height: STAGE_H })
              .children(
                ...scene.layers.map((layer) =>
                  chartPath
                    .key(layer.key)
                    .prop('d', layer.d)
                    .prop('fill', layer.color)
                    .prop('fillOpacity', layer.opacity),
                ),
                scene.focusRing === null
                  ? null
                  : chartPath
                      .key('focus-ring')
                      .prop('d', ringPath(scene.focusRing.x, scene.focusRing.y, scene.focusRing.r))
                      .prop('fill', 'none')
                      .prop('stroke', theme.fg)
                      .prop('strokeWidth', 2),
                ...scene.labels.map((lbl) =>
                  chartText(lbl.x, lbl.y, lbl.text, theme.fg, 'middle', 11, '500'),
                ),
              ),
          ),
        h.view
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 20,
            paddingTop: 8,
          })
          .children(
            h.text.style(muted12).children(words.touchHint),
            h.view.style({ flexDirection: 'row', gap: 6 }).children(
              Button(h, {
                variant: 'outline',
                size: 'icon-sm',
                label: words.zoomOut,
                onPress: Message.Zoom({ dir: 'out' }),
              }).children(Icon(h, { icon: Minus, size: 14, color: theme.fg })),
              Button(h, {
                variant: 'outline',
                size: 'icon-sm',
                label: words.zoomIn,
                onPress: Message.Zoom({ dir: 'in' }),
              }).children(Icon(h, { icon: Plus, size: 14, color: theme.fg })),
              Button(h, {
                variant: 'outline',
                size: 'icon-sm',
                label: words.fit,
                onPress: Message.Back(),
              }).children(Icon(h, { icon: Maximize, size: 14, color: theme.fg })),
            ),
          ),
        h.view
          .style({
            flexDirection: 'row',
            gap: 24,
            paddingHorizontal: 20,
            paddingTop: 16,
          })
          .children(
            h.view.children(
              h.text.style(muted12).children(words.revenue),
              h.text
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: 22,
                  lineHeight: 28,
                  fontWeight: '600',
                  color: theme.fg,
                })
                .children(RollingNumber(h, { key: 'cg-revenue', text: fmtMoney(v.totalRevenue) })),
            ),
            h.view.children(
              h.text.style(muted12).children(words.accounts),
              h.text
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: 22,
                  lineHeight: 28,
                  fontWeight: '600',
                  color: theme.fg,
                })
                .children(
                  RollingNumber(h, { key: 'cg-accounts', text: fmtCount(p.accounts.length) }),
                ),
            ),
          ),
        h.view.style({ paddingHorizontal: 20, paddingTop: 12, gap: 10 }).children(
          BlockRangePicker(h, {
            key: 'customer-galaxy-rank',
            label: words.rankBy,
            options: [
              { value: 'revenue', label: words.rankRevenue },
              { value: 'accounts', label: words.accounts },
            ],
            value: model.rank,
            onChange: (rank) => Message.SetRank({ rank }),
          }),
          ...ranked.map((r) => {
            const value = model.rank === 'revenue' ? r.c.revenue : r.c.count;
            const active = model.cluster === r.c.key;
            return Pressable(h, {
              onPress: active ? Message.Back() : Message.Fly({ cluster: r.c.key }),
              element: h.view
                .key(r.c.key)
                .prop('accessible', true)
                .prop('accessibilityRole', 'button')
                .prop(
                  'accessibilityLabel',
                  fill(words.rankRow, {
                    name: r.c.label,
                    revenue: fmtMoney(r.c.revenue),
                    count: fmtCount(r.c.count),
                  }),
                )
                .prop('accessibilityState', { selected: active })
                .style({ paddingVertical: 6, gap: 6 }),
            }).children(
              h.view
                .style({
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                })
                .children(
                  h.text
                    .style({
                      fontFamily: nativeMetrics.fontFamily,
                      fontSize: 14,
                      fontWeight: active ? '600' : '400',
                      color: theme.fg,
                    })
                    .children(r.c.label),
                  h.text
                    .style({
                      fontFamily: nativeMetrics.fontFamily,
                      fontSize: 14,
                      fontVariant: ['tabular-nums'],
                      color: theme.fg,
                    })
                    .children(model.rank === 'revenue' ? fmtMoney(value) : fmtCount(value)),
                ),
              h.view.style({
                height: 3,
                width: `${(value / top) * 100}%`,
                borderRadius: 999,
                backgroundColor: toneFill(r.tone),
              }),
            );
          }),
        ),
        flown === undefined
          ? null
          : h.view.style({ paddingHorizontal: 20, paddingTop: 8, gap: 6 }).children(
              h.text.style(muted12).children(fill(words.largestIn, { name: flown.label })),
              ...flown.members.slice(0, 3).map((id) => {
                const a = p.accounts[id];
                if (a === undefined) {
                  return null;
                }
                return Pressable(h, {
                  onPress: Message.Pick({ account: id }),
                  element: h.view
                    .key(`big-${id}`)
                    .prop('accessible', true)
                    .prop('accessibilityRole', 'button')
                    .prop('accessibilityLabel', `${a.name}, ${fmtMoney(a.revenue)}`)
                    .style({
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      paddingVertical: 4,
                    }),
                }).children(
                  h.text
                    .style({ fontFamily: nativeMetrics.fontFamily, fontSize: 13, color: theme.fg })
                    .children(a.name),
                  h.text
                    .style({ ...muted12, fontVariant: ['tabular-nums'] })
                    .children(fmtMoney(a.revenue)),
                );
              }),
            ),
        h.text
          .prop('role', 'status')
          .style({ ...muted12, paddingHorizontal: 20, paddingVertical: 14, fontSize: 13 })
          .children(status),
      );
  },
});

/**
 * Every account as a dot sized by its revenue and colored by its health,
 * clustered by the grouping picked. Tap a cluster to fly in.
 */
export function BlockCustomerGalaxy<M>(h: ThemedH<M>, options: BlockCustomerGalaxyOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: blockCustomerGalaxyProps(options),
    onEmit: blockCustomerGalaxyEmit(options),
  });
}
