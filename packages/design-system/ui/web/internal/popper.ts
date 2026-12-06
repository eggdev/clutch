import type { PopoverAlign, PopoverSide } from '@repo/design-system/ui/popover-options';
import {
  motion,
  origin,
  positioner,
} from '@repo/design-system/ui/web/internal/popper-motion.stylex';
import * as stylex from '@stylexjs/stylex';
import { Effect, Stream } from 'effect';
import { Mount } from 'effect/ui';
import type { Html } from 'effect/ui/html';

type Div<M> = ReturnType<Html.H<M>['div']['attr']>;

/** What the kit's popover and preview card both give a popup's content. */
export type PlacedParts<M> = {
  readonly open: boolean;
  readonly side: string;
  readonly align: string;
  readonly portal: (element: Div<M>) => Div<M> | undefined;
  readonly positioner: (element: Div<M>) => Div<M>;
  readonly popup: (element: Div<M>) => Div<M>;
};

/** The side the popup ended up on, after it flipped, with the writing direction resolved. */
export function physicalSide(side: string): PopoverSide {
  if (side === 'inline-start') {
    return 'left';
  }
  if (side === 'inline-end') {
    return 'right';
  }
  if (side === 'top' || side === 'right' || side === 'left') {
    return side;
  }
  return 'bottom';
}

export function physicalAlign(align: string): PopoverAlign {
  return align === 'start' || align === 'end' ? align : 'center';
}

/**
 * The classes of a popup that fades and scales in from its trigger and out
 * again. `slow` fades over the drawer's duration.
 */
export function motionClass(open: boolean, side: string, align: string, slow = false) {
  const placed = physicalSide(side);
  return stylex.props(
    open ? [motion.open, motion[placed]] : motion.closed,
    slow && motion.slow,
    origin[`${placed}-${physicalAlign(align)}`],
  ).className;
}

/** The positioner's classes. A tooltip's holds its display for the length of the fade. */
export const positionerClass = (hold: 'none' | 'quick' | 'slow' = 'none') =>
  stylex.props(
    positioner.box,
    hold !== 'none' && positioner.hold,
    hold === 'slow' && positioner.holdSlow,
  ).className;

/**
 * Radix rounds the position of a popup to a device pixel, as floating-ui's
 * `roundByDPR` does. The kit writes fractions, which blur the popup's text by
 * half a pixel, so the positioner's `left` and `top` are rounded after each write.
 */
export const SnapToPixel = Mount.makeStream('DesignSystemPopperSnap', {}, (node: unknown) =>
  Stream.callback<never>(() => {
    if (!(node instanceof HTMLElement)) {
      return Effect.void;
    }
    const round = () => {
      const ratio = window.devicePixelRatio || 1;
      for (const side of ['left', 'top'] as const) {
        const written = node.style[side];
        if (!written.endsWith('px')) {
          continue;
        }
        const value = Number(written.slice(0, -2));
        const snapped = Math.round(value * ratio) / ratio;
        if (!Number.isNaN(value) && snapped !== value) {
          node.style[side] = `${snapped}px`;
        }
      }
    };
    const observer = new MutationObserver(round);
    return Effect.acquireRelease(
      Effect.sync(() => {
        observer.observe(node, { attributes: true, attributeFilter: ['style'] });
        round();
      }),
      () => Effect.sync(() => observer.disconnect()),
    );
  }),
);

/**
 * Radix selects the text of the input that takes focus as the popover opens.
 * The first focus into the popup does the same, and then lets go.
 */
const SelectOnFirstFocus = Mount.makeStream('DesignSystemPopperSelect', {}, (node: unknown) =>
  Stream.callback<never>(() => {
    if (!(node instanceof HTMLElement)) {
      return Effect.void;
    }
    const select = (event: FocusEvent) => {
      const { target } = event;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
        target.select();
      }
      node.removeEventListener('focusin', select);
    };
    return Effect.acquireRelease(
      Effect.sync(() => node.addEventListener('focusin', select)),
      () => Effect.sync(() => node.removeEventListener('focusin', select)),
    );
  }),
);

/**
 * The portal, positioner and popup of a popover or a hover card, drawn around
 * the popup that the caller chains its children on. `undefined` once the popup
 * is gone after its exit.
 */
export function popperContent<M>(
  h: Html.H<M>,
  kit: PlacedParts<M>,
  options: {
    readonly className: string | undefined;
    readonly extra?: string | undefined;
    /** The popup's width in pixels, in place of its default. */
    readonly width?: number | undefined;
    readonly select?: boolean;
  },
) {
  const portal = kit.portal(h.div);
  if (!portal) {
    return;
  }
  const popup = kit
    .popup(
      h.div.class(options.className, options.extra, motionClass(kit.open, kit.side, kit.align)),
    )
    .attr('data-state', kit.open ? 'open' : 'closed')
    .style(options.width === undefined ? {} : { width: `${options.width}px` });
  const selecting = options.select ? popup.onMount(SelectOnFirstFocus()) : popup;
  return selecting.forward((node) =>
    portal.children(
      kit.positioner(h.div.class(positionerClass()).onMount(SnapToPixel())).children(node),
    ),
  );
}
