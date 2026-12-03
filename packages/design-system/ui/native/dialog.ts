import { Modal } from '@effect/ui-native/kit';
import type * as Native from '@effect/ui-native/Native';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Button } from '@repo/design-system/ui/native/button';
import { Heading } from '@repo/design-system/ui/native/heading';
import { Text } from '@repo/design-system/ui/native/text';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { DialogOptions } from '@repo/design-system/ui/options';

export function Dialog<M, R = never>(
  h: ThemedH<M>,
  options: DialogOptions<M, Native.NoTextInput<M, R>>,
) {
  if (!options.open) {
    return false;
  }
  const colors = h.reads.theme;
  return Modal(h, {
    onRequestClose: options.onClose,
    animationType: 'fade',
    transparent: true,
  }).children(
    h.view
      .style({
        flex: 1,
        justifyContent: 'center',
        padding: nativeMetrics.spacing * 4,
        backgroundColor: colors.scrim,
      })
      .children(
        h.view
          .style({
            gap: nativeMetrics.spacing * 4,
            borderRadius: nativeMetrics.radiusSurface,
            borderWidth: 1,
            borderColor: colors.line,
            backgroundColor: colors.surfaceRaised,
            padding: nativeMetrics.spacing * 6,
          })
          .children(
            Heading(h, 2).children(options.title),
            options.description === undefined
              ? false
              : Text(h).style({ color: colors.fgMuted }).children(options.description),
            options.content,
            h.view
              .style({
                flexDirection: 'row',
                justifyContent: 'flex-end',
                gap: nativeMetrics.spacing * 2,
              })
              .children(
                Button(h, { label: options.closeLabel ?? 'Close', onPress: options.onClose }),
                options.confirmLabel !== undefined && options.onConfirm !== undefined
                  ? Button(h, {
                      label: options.confirmLabel,
                      onPress: options.onConfirm,
                      variant: options.destructive ? 'danger' : 'primary',
                    })
                  : false,
              ),
          ),
      ),
  );
}
