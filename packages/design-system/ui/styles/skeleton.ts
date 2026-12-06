import * as stylex from '@stylexjs/stylex';

export const skeleton = stylex.create({
  root: {
    borderRadius: 'calc(var(--spacing) * 1.5)',
    backgroundColor: 'var(--panel-tint)',
    animation: 'var(--animate-skeleton)',
  },
});

/** @public */
export const skeletonNative = { root: { animation: null } } as const;
