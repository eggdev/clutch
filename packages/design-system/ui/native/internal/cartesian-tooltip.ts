import { chartTooltip } from '@repo/design-system/ui/cartesian-behavior';
import type { CartesianScene } from '@repo/design-system/ui/cartesian-chart';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

function small<M>(h: ThemedH<M>, text: string, color: string) {
  return h.text
    .style({ fontFamily: nativeMetrics.fontFamily, fontSize: 12, lineHeight: 16, color })
    .children(text);
}

function indicator<M>(h: ThemedH<M>, s: CartesianScene, color: string) {
  switch (s.indicator) {
    case 'none': {
      return null;
    }
    case 'line': {
      return h.view.style({ width: 2, height: 10, borderRadius: 1, backgroundColor: color });
    }
    case 'dashed': {
      return h.view.style({
        width: 0,
        height: 10,
        borderLeftWidth: 1.5,
        borderStyle: 'dashed',
        borderColor: color,
      });
    }
    default: {
      return h.view.style({ width: 8, height: 8, borderRadius: 2, backgroundColor: color });
    }
  }
}

/** The hovered category's values, as `ChartTooltipContent` draws them. */
export function CartesianTooltip<M>(
  h: ThemedH<M>,
  s: CartesianScene,
  measured: (size: { width: number; height: number }) => M,
) {
  const t = h.reads.theme;
  const tip = chartTooltip(s);
  if (tip === undefined) {
    return null;
  }
  const width = s.config.tooltipWidth;
  return h.view
    .on('layout', (e) => measured({ width: e.layout.width, height: e.layout.height }))
    .style({
      position: 'absolute',
      pointerEvents: 'none',
      borderWidth: 1,
      borderColor: t.line,
      backgroundColor: t.bg,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 8,
      gap: 4,
      ...(width !== undefined && { width }),
      ...(tip.right ? { right: s.width - tip.x + 10 } : { left: tip.x + 10 }),
      ...(tip.bottom ? { bottom: s.height - tip.y + 10 } : { top: tip.y + 10 }),
    })
    .children(
      tip.heading !== undefined && small(h, tip.heading, t.fg).style({ fontWeight: '500' }),
      ...tip.row.values.map((v) =>
        h.view
          .key(v.label)
          .style({ flexDirection: 'row', alignItems: 'center', gap: 12 })
          .children(
            h.view
              .style({ flexDirection: 'row', alignItems: 'center', gap: 6, flexGrow: 1 })
              .children(indicator(h, s, v.color), small(h, v.label, t.fgMuted)),
            small(h, v.value.toLocaleString('en-US'), t.fg).style({ fontWeight: '500' }),
          ),
      ),
    );
}
