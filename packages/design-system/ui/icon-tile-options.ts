export type IconTileVariant = 'outline' | 'elevated' | 'soft' | 'solid' | 'frame';
export type IconTileSize = 'xs' | 'sm' | 'default' | 'lg' | 'xl';
export type IconTileRadius = 'default' | 'full';

export type IconTileOptions<Element = never> = {
  readonly variant?: IconTileVariant;
  readonly size?: IconTileSize;
  readonly radius?: IconTileRadius;
  readonly className?: string | undefined;
  /** Apply the tile treatment to a caller-provided element. */
  readonly element?: Element | undefined;
};
