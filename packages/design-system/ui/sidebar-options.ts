import type { IconOptions } from '@repo/design-system/ui/options';

/** The class a caller adds to a sidebar part. */
export type SidebarClassOptions = { readonly className?: string | undefined };

export type SidebarVariant = 'default' | 'inset';

export type SidebarLayoutOptions = SidebarClassOptions & {
  /** `inset` frames the main `SidebarInset` as a distinct rounded surface beside the sidebar. */
  readonly variant?: SidebarVariant | undefined;
};

export type SidebarInsetOptions = SidebarClassOptions & {
  /** `inset` renders the inset panel as a bordered, rounded surface container. */
  readonly variant?: SidebarVariant | undefined;
};

export type SidebarOptions = SidebarClassOptions & {
  /** A rail of icons, 4rem wide, in place of the 16rem sidebar. */
  readonly collapsed?: boolean | undefined;
  /** A border on every side with rounded corners, for a sidebar that sits inside a page. */
  readonly framed?: boolean | undefined;
  /** `inset` removes the right hairline border so the adjacent `SidebarInset` owns the boundary. */
  readonly variant?: SidebarVariant | undefined;
};

export type SidebarGroupOptions = SidebarClassOptions & {
  /** Sets the group apart from the one above it. */
  readonly spaced?: boolean | undefined;
};

export type SidebarItemOptions<M> = SidebarClassOptions & {
  readonly key?: string | undefined;
  /** Lucide icon shapes, drawn at 16 points. */
  readonly icon?: IconOptions['icon'] | undefined;
  /** The visible label, and the accessible name when the sidebar is collapsed. */
  readonly label: string;
  readonly active?: boolean | undefined;
  readonly collapsed?: boolean | undefined;
  readonly onPress?: M | undefined;
};
