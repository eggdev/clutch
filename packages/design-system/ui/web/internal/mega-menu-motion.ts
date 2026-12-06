import { megaMenuMessage } from '@repo/design-system/ui/mega-menu-state';
import { drive, rest } from '@repo/design-system/ui/web/internal/mega-menu-driver';
import { springSpec } from '@repo/design-system/ui/web/internal/mega-menu-spring';
import { behaviorOf } from '@repo/design-system/ui/web/internal/navigation-behavior';
import { Schema } from 'effect';

const mega = behaviorOf<typeof megaMenuMessage.Type>();

/** The source's springs and offsets. */
const panelSpring = springSpec(500, 35);
const layerSpring = springSpec(300, 30);
const columnSpring = springSpec(400, 30);
const chevronSpring = springSpec(500, 30);
const exit = { kind: 'tween', seconds: 0.15 } as const;
const panelOffsetY = -8;
export const contentOffsetX = 40;
export const columnOffsetY = 8;
const stagger = 0.04;
const flip = 180;

/** How the panel looks before it enters: the first paint of its element. */
export const panelHidden = { opacity: 0, y: panelOffsetY } as const;

/**
 * The panel: springs in, and on `closing` tweens out and reports `PanelGone`.
 * Opening again partway through springs back from where it was.
 */
export const megaMenuPanel = mega(
  'DesignSystemMegaMenuPanel',
  { closing: Schema.Boolean },
  ({ args, node, send }) => {
    const panel = drive(node, panelHidden);
    let { closing } = args;
    panel.to(closing ? panelHidden : rest, closing ? exit : panelSpring);
    const cleanup = () => panel.stop();
    cleanup.update = (next: typeof args) => {
      if (next.closing === closing) {
        return;
      }
      ({ closing } = next);
      if (closing) {
        panel.to(panelHidden, exit, 0, () => send(megaMenuMessage.PanelGone()));
      } else {
        panel.to(rest, panelSpring);
      }
    };
    return cleanup;
  },
  { restart: 'update' },
);

/**
 * A layer of the panel's content. It enters from the side its trigger is on;
 * once it is no longer the shown one it leaves to the other side, using the
 * direction of that moment, and reports `LayerExited`.
 */
export const megaMenuLayer = mega(
  'DesignSystemMegaMenuLayer',
  {
    id: Schema.String,
    present: Schema.Boolean,
    direction: Schema.Number,
    entered: Schema.Number,
  },
  ({ args, node, send }) => {
    const layer = drive(node, { opacity: 0, x: args.entered * contentOffsetX });
    let { present } = args;
    layer.to(rest, layerSpring);
    const cleanup = () => layer.stop();
    cleanup.update = (next: typeof args) => {
      if (present && !next.present) {
        present = false;
        layer.to({ opacity: 0, x: -next.direction * contentOffsetX }, layerSpring, 0, () =>
          send(megaMenuMessage.LayerExited({ id: next.id })),
        );
      } else if (!present && next.present) {
        present = true;
        layer.to(rest, layerSpring);
      }
    };
    return cleanup;
  },
  { restart: 'update' },
);

/** A column fades and rises in after a stagger that grows with its place. */
export const megaMenuColumn = mega(
  'DesignSystemMegaMenuColumn',
  { index: Schema.Number, rise: Schema.Number },
  ({ args, node }) => {
    const column = drive(node, { opacity: 0, y: args.rise });
    column.to(rest, columnSpring, args.index * stagger);
    return () => column.stop();
  },
  { restart: false },
);

/** The chevron turns over while its trigger is open. */
export const megaMenuChevron = mega(
  'DesignSystemMegaMenuChevron',
  { open: Schema.Boolean },
  ({ args, node }) => {
    const chevron = drive(node, { rotate: args.open ? flip : 0 });
    const cleanup = () => chevron.stop();
    cleanup.update = (next: typeof args) => {
      chevron.to({ rotate: next.open ? flip : 0 }, chevronSpring);
    };
    return cleanup;
  },
  { restart: 'update' },
);

const inset = 2;

/**
 * The pill under the active trigger. It appears where the trigger is, and
 * slides to the next trigger as the active one changes.
 */
export const megaMenuIndicator = mega(
  'DesignSystemMegaMenuIndicator',
  { active: Schema.String },
  ({ args, node }) => {
    const place = (active: string) => {
      const trigger = [
        ...(node.parentElement?.querySelectorAll<HTMLElement>('[data-mega-trigger]') ?? []),
      ].find((candidate) => candidate.dataset['megaTrigger'] === active);
      node.style.width = `${(trigger?.offsetWidth ?? 0) - inset * 2}px`;
      return (trigger?.offsetLeft ?? 0) + inset;
    };
    let { active } = args;
    const pill = drive(node, { x: place(active) });
    const observer = new ResizeObserver(() => pill.jump({ x: place(active) }));
    if (node.parentElement !== null) {
      observer.observe(node.parentElement);
    }
    const cleanup = () => {
      observer.disconnect();
      pill.stop();
    };
    cleanup.update = (next: typeof args) => {
      ({ active } = next);
      pill.to({ x: place(active) }, panelSpring);
    };
    return cleanup;
  },
  { restart: 'update' },
);
