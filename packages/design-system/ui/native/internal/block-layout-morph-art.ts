import { hueColors, withAlpha } from '@repo/design-system/ui/block-colors';
import { morphPriceLine } from '@repo/design-system/ui/block-layout-morph-data';
import type { MorphRoom } from '@repo/design-system/ui/block-layout-morph-data';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import type { NativePalette } from '@repo/design-system/ui/native-tokens';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { chartPath, chartSurface } from '@repo/design-system/ui/native/internal/chart-svg';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const rectPath = (x: number, y: number, w: number, h: number) =>
  `M ${x},${y} h ${w} v ${h} h ${-w} Z`;
const circlePath = (cx: number, cy: number, r: number) =>
  `M ${cx - r},${cy} a ${r},${r} 0 1,0 ${2 * r},0 a ${r},${r} 0 1,0 ${-2 * r},0`;

export function morphNativePicture(
  room: MorphRoom,
  theme: NativePalette,
  width = 160,
  height = 96,
) {
  const fill = nativeColor(hueColors[room.hue].fill);
  const bg = nativeColor(withAlpha(hueColors[room.hue].fill, 0.22));
  const mid = nativeColor(withAlpha(hueColors[room.hue].fill, 0.55));

  const shapesForArt = () => {
    switch (room.art) {
      case 'bed': {
        return [
          chartPath
            .key('a')
            .prop('d', rectPath(14, 48, 56, 10))
            .prop('fill', fill),
          chartPath
            .key('b')
            .prop('d', rectPath(14, 42, 16, 8))
            .prop('fill', mid),
          chartPath
            .key('c')
            .prop('d', 'M20 58v12M64 58v12')
            .prop('fill', 'none')
            .prop('stroke', fill)
            .prop('strokeWidth', 2.5),
        ];
      }
      case 'studio': {
        return [
          chartPath
            .key('a')
            .prop('d', rectPath(10, 66, 32, 7))
            .prop('fill', fill),
          chartPath
            .key('b')
            .prop('d', rectPath(48, 66, 32, 7))
            .prop('fill', mid),
          chartPath
            .key('c')
            .prop('d', circlePath(98, 62, 10))
            .prop('fill', fill),
          chartPath
            .key('d')
            .prop('d', rectPath(10, 14, 4, 46))
            .prop('fill', mid),
        ];
      }
      case 'pair': {
        return [
          chartPath
            .key('a')
            .prop('d', rectPath(16, 40, 18, 22))
            .prop('fill', fill),
          chartPath
            .key('b')
            .prop('d', rectPath(52, 40, 18, 22))
            .prop('fill', fill),
          chartPath
            .key('c')
            .prop('d', rectPath(36, 56, 14, 4))
            .prop('fill', mid),
          chartPath
            .key('d')
            .prop('d', 'M38 60v10M48 60v10')
            .prop('fill', 'none')
            .prop('stroke', fill)
            .prop('strokeWidth', 1.5),
        ];
      }
      default: {
        return [
          chartPath
            .key('a')
            .prop('d', rectPath(10, 50, 62, 9))
            .prop('fill', fill),
          chartPath
            .key('b')
            .prop('d', 'M16 59v11M66 59v11')
            .prop('fill', 'none')
            .prop('stroke', fill)
            .prop('strokeWidth', 2.5),
          chartPath
            .key('c')
            .prop('d', rectPath(88, 56, 12, 14))
            .prop('fill', mid),
          chartPath
            .key('d')
            .prop('d', circlePath(94, 48, 9))
            .prop('fill', fill),
        ];
      }
    }
  };
  const shapes = shapesForArt();

  return chartSurface
    .style({ width: '100%', height: '100%' })
    .prop('vbWidth', 120)
    .prop('vbHeight', 90)
    .prop('bbWidth', width)
    .prop('bbHeight', height)
    .children(
      chartPath
        .key('sky')
        .prop('d', rectPath(0, 0, 120, 90))
        .prop('fill', bg),
      chartPath
        .key('floor')
        .prop('d', rectPath(0, 62, 120, 28))
        .prop('fill', mid)
        .prop('opacity', 0.45),
      chartPath
        .key('window')
        .prop('d', rectPath(78, 12, 28, 26))
        .prop('fill', theme.surface)
        .prop('opacity', 0.8),
      chartPath
        .key('frame')
        .prop('d', 'M92 12v26M78 25h28')
        .prop('fill', 'none')
        .prop('stroke', fill)
        .prop('strokeWidth', 1.2)
        .prop('opacity', 0.5),
      ...shapes,
    );
}

export function morphNativeCardFace<M>(
  h: ThemedH<M>,
  room: MorphRoom,
  theme: NativePalette,
  list: boolean,
) {
  const hue = hueColors[room.hue];
  const tileBg = nativeColor(withAlpha(hue.fill, 0.15));
  const ink = nativeColor(hue.ink);

  if (list) {
    return h.view
      .style({
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        padding: 8,
      })
      .children(
        h.view
          .style({
            width: 56,
            height: 44,
            borderRadius: 6,
            overflow: 'hidden',
            backgroundColor: tileBg,
          })
          .children(room.art === 'price' ? null : morphNativePicture(room, theme, 56, 44)),
        h.view.style({ flex: 1, minWidth: 0, gap: 2 }).children(
          h.text
            .prop('numberOfLines', 1)
            .style({
              fontFamily: nativeMetrics.fontFamily,
              fontSize: 14,
              fontWeight: '500',
              color: theme.fg,
            })
            .children(room.name),
          h.text
            .prop('numberOfLines', 1)
            .style({ fontFamily: nativeMetrics.fontFamily, fontSize: 12, color: theme.fgMuted })
            .children(room.building),
        ),
        h.text
          .style({
            fontFamily: nativeMetrics.fontFamily,
            fontSize: 13,
            fontWeight: '600',
            color: theme.fg,
          })
          .children(morphPriceLine(room)),
      );
  }

  return h.view.style({ flex: 1 }).children(
    room.art === 'price'
      ? h.view
          .style({ flex: 1, justifyContent: 'flex-end', padding: 10, backgroundColor: tileBg })
          .children(
            h.text
              .style({
                fontFamily: nativeMetrics.fontFamily,
                fontSize: 24,
                fontWeight: '600',
                color: ink,
              })
              .children(`$${room.price}`),
          )
      : h.view.style({ flex: 1, overflow: 'hidden' }).children(morphNativePicture(room, theme)),
    h.view.style({ padding: 10, gap: 2 }).children(
      h.text
        .prop('numberOfLines', 1)
        .style({
          fontFamily: nativeMetrics.fontFamily,
          fontSize: 13,
          fontWeight: '500',
          color: theme.fg,
        })
        .children(room.name),
      h.text
        .prop('numberOfLines', 1)
        .style({ fontFamily: nativeMetrics.fontFamily, fontSize: 11, color: theme.fgMuted })
        .children(
          room.art === 'price'
            ? `an hour, ${room.building}`
            : `${morphPriceLine(room)}, ${room.building}`,
        ),
    ),
  );
}
