/** The options of `BlockTwoFactorSetup`. Web and native take the same shape. */
export type BlockTwoFactorSetupOptions = {
  /** Tells two cards in one view apart. */
  readonly key?: string | undefined;
  readonly className?: string | undefined;
};
