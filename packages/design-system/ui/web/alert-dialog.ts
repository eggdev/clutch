import type { OverlayOptions } from '@repo/design-system/ui/disclosure-options';
import type { SurfacePartOptions } from '@repo/design-system/ui/options';
import type { Parts } from '@repo/design-system/ui/web/internal/overlay';
import { renderOverlay, header, footer } from '@repo/design-system/ui/web/internal/overlay';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';

export function AlertDialog<M, R = never>(
  h: Html.H<M>,
  options: OverlayOptions<M, Parts<M>, View.Content<M, R>>,
) {
  return renderOverlay(h, 'alert', options);
}
export function AlertDialogHeader<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return header(h, options, true);
}
export function AlertDialogFooter<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return footer(h, options);
}
