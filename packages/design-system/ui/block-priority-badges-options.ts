/** Priority level for `BlockPriorityBadge`. */
export type Priority = 'urgent' | 'high' | 'medium' | 'low';

/** Options for a single priority badge. */
export type BlockPriorityBadgeOptions = {
  readonly priority: Priority;
  readonly key?: string | undefined;
  readonly className?: string | undefined;
};

/** Options for `BlockPriorityBadges`. Web and native take the same shape. */
export type BlockPriorityBadgesOptions = {
  readonly key?: string | undefined;
  readonly className?: string | undefined;
};
