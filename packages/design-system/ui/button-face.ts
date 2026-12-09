import type { ButtonOptions } from '@repo/design-system/ui/options';

/**
 * The label a button shows and the icon before it, after its state: the
 * loading label, or the result of its last action, or else its own.
 */
export function buttonFace(
  options: Pick<
    ButtonOptions<never>,
    'label' | 'loading' | 'loadingLabel' | 'status' | 'successLabel' | 'errorLabel'
  >,
) {
  if (options.loading === true) {
    return { label: options.loadingLabel ?? options.label, lead: 'spinner', live: true } as const;
  }
  if (options.status === 'success') {
    return { label: options.successLabel ?? 'Done', lead: 'success', live: true } as const;
  }
  if (options.status === 'error') {
    return { label: options.errorLabel ?? 'Try again', lead: 'error', live: true } as const;
  }
  return {
    label: options.label,
    lead: 'icon',
    live: options.loadingLabel !== undefined || options.status !== undefined,
  } as const;
}
