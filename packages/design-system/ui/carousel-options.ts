import type { ButtonOptions, SurfacePartOptions } from '@repo/design-system/ui/options';

type CarouselOrientation = 'horizontal' | 'vertical';

export type CarouselSelection = { readonly index: number; readonly count: number };

export type CarouselButtonOptions = SurfacePartOptions & {
  readonly variant?: ButtonOptions<never>['variant'];
  readonly size?: ButtonOptions<never>['size'];
};

/**
 * The parts a carousel hands to its view. `content` holds the slides, `item` is one slide
 * and `previous` and `next` are the buttons that sit over the viewport.
 */
export type CarouselParts<Box> = {
  readonly content: (options?: SurfacePartOptions) => Box;
  readonly item: (options?: SurfacePartOptions) => Box;
  readonly previous: (options?: CarouselButtonOptions) => Box;
  readonly next: (options?: CarouselButtonOptions) => Box;
};

export type CarouselOptions<M, Parts, Content> = SurfacePartOptions & {
  /** Tells two carousels in one view apart. */
  readonly key?: string;
  /** The number of slides the view builds with `item`. */
  readonly count: number;
  readonly orientation?: CarouselOrientation;
  /** Previous at the first slide goes to the last, and next at the last goes to the first. */
  readonly loop?: boolean;
  /** Whether a drag moves the slides. A keyboard and the buttons always do. */
  readonly draggable?: boolean;
  /** The selected snap. Set it to control the carousel, and move it from `onSelect`. */
  readonly index?: number;
  readonly defaultIndex?: number;
  /** A message when the user moves to another snap: `index` and the snap `count`. */
  readonly onSelect?: (selected: CarouselSelection) => M | undefined;
  readonly view: (parts: Parts) => Content;
};
