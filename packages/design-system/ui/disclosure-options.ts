import type { SurfacePartOptions } from '@repo/design-system/ui/options';

export type LegacyDialogOptions<M, Content = undefined> = {
  readonly key?: string;
  readonly open: boolean;
  readonly title: string;
  readonly description?: string;
  readonly closeLabel?: string;
  readonly onClose: M;
  readonly confirmLabel?: string;
  readonly onConfirm?: M;
  readonly destructive?: boolean;
  readonly content?: Content;
};

export type AccordionItemParts<Box, Trigger> = {
  readonly open: boolean;
  readonly disabled: boolean;
  readonly trigger: (options?: SurfacePartOptions & { readonly element?: Trigger }) => Trigger;
  readonly content: (options?: SurfacePartOptions) => Box;
};

export type AccordionParts<Box, Trigger, Content> = {
  readonly value: ReadonlyArray<string>;
  readonly root: (element?: Box) => Box;
  readonly item: (
    options: SurfacePartOptions & {
      readonly value: string;
      readonly disabled?: boolean;
      readonly view: (parts: AccordionItemParts<Box, Trigger>) => Content;
    },
  ) => Content;
};

export type AccordionOptions<M, Box, Trigger, Content> = {
  readonly key: string;
  readonly type: 'single' | 'multiple';
  readonly collapsible?: boolean;
  readonly value?: string | ReadonlyArray<string>;
  readonly defaultValue?: string | ReadonlyArray<string>;
  readonly disabled?: boolean;
  readonly orientation?: 'vertical' | 'horizontal';
  readonly dir?: 'ltr' | 'rtl';
  /** `bordered` boxes each item; `flush` drops item rules and tightens the rows. */
  readonly variant?: 'default' | 'bordered' | 'flush';
  readonly onValueChange?: (value: string | ReadonlyArray<string>) => M | undefined;
  readonly view: (parts: AccordionParts<Box, Trigger, Content>) => Content;
};

export type CollapsibleOptions<M, Box, Trigger, Content> = {
  readonly key?: string;
  readonly open?: boolean;
  readonly defaultOpen?: boolean;
  readonly disabled?: boolean;
  readonly onOpenChange?: (open: boolean) => M | undefined;
  readonly view: (parts: {
    readonly open: boolean;
    readonly disabled: boolean;
    readonly root: (element?: Box) => Box;
    readonly trigger: (element?: Trigger) => Trigger;
    readonly content: (element?: Box) => Box;
  }) => Content;
};

export type OverlaySide = 'top' | 'right' | 'bottom' | 'left';
export type DrawerSnapPoint = number | `${number}px`;
export type DrawerOptions<M, Parts, Content> = OverlayOptions<M, Parts, Content> & {
  readonly direction?: OverlaySide;
  readonly dismissible?: boolean;
  readonly snapPoints?: ReadonlyArray<DrawerSnapPoint>;
  readonly activeSnapPoint?: DrawerSnapPoint | null;
  readonly onSnapPointChange?: (point: DrawerSnapPoint | null) => M | undefined;
  readonly closeThreshold?: number;
  readonly handleOnly?: boolean;
  readonly fadeFromIndex?: number;
  readonly snapToSequentialPoint?: boolean;
  readonly shouldScaleBackground?: boolean;
  readonly setBackgroundColorOnScale?: boolean;
  readonly noBodyStyles?: boolean;
  readonly scrollLockTimeout?: number;
};
export type OverlayContentOptions = SurfacePartOptions & {
  readonly showCloseButton?: boolean;
  readonly side?: OverlaySide;
  /** A left or right sheet's width: `sm` 20rem, `md` 24rem (the default), `lg` 32rem, never past 75% of the screen. */
  readonly size?: 'sm' | 'md' | 'lg' | undefined;
};
export type OverlayParts<Box, Trigger, Title, Description> = {
  readonly open: boolean;
  readonly trigger: (element?: Trigger) => Trigger;
  readonly close: (element?: Trigger) => Trigger;
  readonly content: (options?: OverlayContentOptions) => Box | undefined;
  readonly title: (options?: SurfacePartOptions) => Title;
  readonly description: (options?: SurfacePartOptions) => Description;
  readonly action: (options?: SurfacePartOptions) => Trigger;
  readonly cancel: (options?: SurfacePartOptions) => Trigger;
};
export type OverlayOptions<M, Parts, Content> = {
  readonly key?: string;
  readonly open?: boolean;
  readonly defaultOpen?: boolean;
  readonly onOpenChange?: (open: boolean) => M | undefined;
  readonly modal?: boolean | 'trap-focus';
  /**
   * Default `viewport`: the overlay covers the screen. `parent` draws it in
   * place, over the nearest positioned parent only, as a side panel of one
   * pane, and leaves the rest of the screen usable.
   */
  readonly container?: 'viewport' | 'parent' | undefined;
  /** Default `true`: Escape and a press outside close it. `false` leaves its own buttons. */
  readonly dismissible?: boolean | undefined;
  readonly view: (parts: Parts) => Content;
};

export type DialogOptions<M, Content, Parts = never, Body = Content> =
  | LegacyDialogOptions<M, Content>
  | OverlayOptions<M, Parts, Body>;
