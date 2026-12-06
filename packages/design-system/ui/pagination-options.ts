export type PaginationClassOptions = { readonly className?: string };

export type PaginationLinkOptions<M> = PaginationClassOptions & {
  readonly href?: string;
  readonly label?: string;
  readonly onPress?: M;
  readonly isActive?: boolean;
  readonly disabled?: boolean;
  readonly size?: 'sm' | 'default' | 'lg' | 'icon' | 'icon-sm';
};
