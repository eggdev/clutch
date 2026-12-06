import type * as Native from '@effect/ui-native/Native';
import { hueColors, withAlpha } from '@repo/design-system/ui/block-colors';
import { BLUE, CORAL, GREEN, fmtPct } from '@repo/design-system/ui/block-revenue-explorer-data';
import type { ExplorerGeometry } from '@repo/design-system/ui/block-revenue-explorer-data';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { chartPath, chartSurface } from '@repo/design-system/ui/native/internal/chart-svg';
import { RollingNumber } from '@repo/design-system/ui/native/rolling-number';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ArrowDown, ArrowUp } from 'lucide';

export function nativeDeltaBadge<M>(h: ThemedH<M>, pct: number, good: 'up' | 'down') {
  const up = pct >= 0;
  const favorable = good === 'up' ? up : !up;
  const tone = favorable ? hueColors.emerald : hueColors.rose;
  const ink = nativeColor(tone.ink);
  return h.view
    .style({
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      borderRadius: 9999,
      backgroundColor: nativeColor(withAlpha(tone.fill, 0.16)),
      paddingHorizontal: 8,
      paddingVertical: 2,
    })
    .children(
      Icon(h, { icon: up ? ArrowUp : ArrowDown, size: 11, color: ink }),
      h.text
        .style({
          fontFamily: nativeMetrics.fontFamily,
          fontSize: 12,
          fontWeight: '500',
          color: ink,
        })
        .children(fmtPct(pct, 1)),
    );
}

export function nativeStatCard<M>(
  h: ThemedH<M>,
  id: string,
  label: string,
  value: string,
  badge: Native.NoTextInput<M, never>,
  note: string,
) {
  const { theme } = h.reads;
  return h.view
    .key(id)
    .style({
      paddingHorizontal: nativeMetrics.spacing * 5,
      paddingVertical: nativeMetrics.spacing * 3,
      borderBottomWidth: 1,
      borderColor: theme.line,
      gap: 4,
    })
    .children(
      h.text
        .style({ fontFamily: nativeMetrics.fontFamily, fontSize: 13, color: theme.fgMuted })
        .children(label),
      h.text
        .style({
          fontFamily: nativeMetrics.fontFamily,
          fontSize: 24,
          fontWeight: '600',
          color: theme.fg,
        })
        .children(RollingNumber(h, { key: `revenue-${id}`, text: value })),
      h.view
        .style({ flexDirection: 'row', alignItems: 'center', gap: 8 })
        .children(
          badge,
          note === ''
            ? null
            : h.text
                .style({ fontFamily: nativeMetrics.fontFamily, fontSize: 12, color: theme.fgMuted })
                .children(note),
        ),
    );
}

export function nativeExplorerPlot<M>(
  h: ThemedH<M>,
  opts: {
    readonly width: number;
    readonly height: number;
    readonly ticks: ReadonlyArray<number>;
    readonly geom: ExplorerGeometry;
    readonly showNew: boolean;
    readonly showUpgrades: boolean;
    readonly showLost: boolean;
    readonly earlier: boolean;
  },
) {
  const { theme } = h.reads;
  const blue = nativeColor(BLUE);
  const green = nativeColor(GREEN);
  const coral = nativeColor(CORAL);
  return chartSurface
    .style({ width: opts.width, height: opts.height })
    .prop('vbWidth', opts.width)
    .prop('vbHeight', opts.height)
    .prop('bbWidth', opts.width)
    .prop('bbHeight', opts.height)
    .children(
      opts.ticks.map((t) =>
        chartPath
          .key(`g-${t}`)
          .prop('d', `M 0,${opts.geom.yAt(t)} L ${opts.width},${opts.geom.yAt(t)}`)
          .prop('stroke', theme.line)
          .prop('strokeOpacity', 0.7)
          .prop('strokeWidth', 1),
      ),
      opts.showNew
        ? chartPath
            .key('new-fill')
            .prop('d', opts.geom.newFill)
            .prop('fill', blue)
            .prop('fillOpacity', 0.58)
        : null,
      opts.showUpgrades
        ? chartPath
            .key('up-fill')
            .prop('d', opts.geom.upgradesFill)
            .prop('fill', green)
            .prop('fillOpacity', 0.5)
        : null,
      opts.showLost
        ? chartPath
            .key('lost-fill')
            .prop('d', opts.geom.lostFill)
            .prop('fill', coral)
            .prop('fillOpacity', 0.55)
        : null,
      opts.earlier && opts.geom.prevLine !== null
        ? chartPath
            .key('prev-net')
            .prop('d', opts.geom.prevLine)
            .prop('fill', 'none')
            .prop('stroke', theme.fgMuted)
            .prop('strokeWidth', 1.25)
        : null,
      opts.earlier
        ? chartPath
            .key('now-net')
            .prop('d', opts.geom.netLine)
            .prop('fill', 'none')
            .prop('stroke', theme.fg)
            .prop('strokeWidth', 1.75)
        : null,
    );
}
