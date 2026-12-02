import type { ButtonOptions, ButtonVariant, Tone } from '@repo/design-system/ui/options';

const buttonVariantClasses: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-on-accent hover:bg-accent-hover active:bg-accent-hover',
  danger: 'bg-danger text-on-accent hover:opacity-90 active:opacity-80',
  ghost: 'bg-transparent text-fg hover:bg-hover active:bg-press',
  default: 'border border-line bg-surface text-fg hover:bg-hover active:bg-press',
};

const badgeToneClasses: Record<Tone, string> = {
  accent: 'border border-accent bg-accent text-on-accent',
  danger: 'border border-danger bg-danger text-on-accent',
  neutral: 'border border-line bg-surface text-fg-muted',
};

const alertToneClasses: Record<Tone, string> = {
  accent: 'border-accent bg-surface text-fg',
  danger: 'border-danger bg-surface text-danger',
  neutral: 'border-line bg-surface text-fg',
};

/** Resolves the Tailwind classes of a web Button from the shared options. */
export function buttonVariantClass(
  options: Pick<ButtonOptions<unknown>, 'primary' | 'variant'>,
): string {
  const variant: ButtonVariant = options.variant ?? (options.primary ? 'primary' : 'default');
  return buttonVariantClasses[variant];
}

/** Resolves the Tailwind classes of a web Badge from the shared tone. */
export function badgeToneClass(tone: Tone = 'neutral'): string {
  return badgeToneClasses[tone];
}

/** Resolves the Tailwind classes of a web Alert from the shared tone. */
export function alertToneClass(tone: Tone = 'neutral'): string {
  return alertToneClasses[tone];
}

/** The glyph inside a Checkbox indicator. */
export function checkboxGlyph(checked: boolean, indeterminate?: boolean): string {
  if (indeterminate) {
    return '-';
  }
  return checked ? '✓' : '';
}

export const webClasses = {
  buttonBase:
    'shrink-0 inline-flex items-center justify-center rounded-control font-sans text-label font-semibold outline-none transition-control focus-visible:shadow-focus disabled:opacity-50 aria-disabled:opacity-50',
  textField:
    'min-w-0 h-control w-full flex-1 rounded-control bg-transparent font-sans text-body text-fg placeholder:text-fg-muted outline-none focus-visible:shadow-focus disabled:opacity-50',
  textArea:
    'min-w-0 w-full rounded-control border border-line-strong bg-surface px-3 py-2 font-sans text-body text-fg placeholder:text-fg-muted outline-none transition-field focus-visible:shadow-focus disabled:opacity-50',
  controlRow:
    'inline-flex min-h-control cursor-pointer items-center gap-3 font-sans text-body text-fg',
  checkboxBox:
    'inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-control border outline-none transition-control focus-visible:shadow-focus disabled:opacity-50',
  switchTrack:
    'inline-flex h-6 w-11 shrink-0 items-center rounded-pill p-0.5 outline-none transition-control focus-visible:shadow-focus disabled:opacity-50',
  switchThumb: 'block h-5 w-5 rounded-pill bg-surface shadow-raised',
  selectTrigger:
    'inline-flex h-control w-full items-center justify-between gap-2 rounded-control border border-line-strong bg-surface px-3 font-sans text-body text-fg outline-none transition-control hover:bg-hover focus-visible:shadow-focus disabled:opacity-50',
  popupSurface:
    'mt-1 overflow-hidden rounded-surface border border-line bg-surface-raised p-1 shadow-raised',
  selectItem:
    'flex min-h-control cursor-pointer items-center justify-between rounded-control px-3 font-sans text-body text-fg outline-none hover:bg-hover',
  dialogPopup:
    'flex w-full max-w-md flex-col gap-4 rounded-surface border border-line bg-surface-raised p-6 shadow-raised outline-none',
  dialogClose:
    'inline-flex h-control items-center justify-center rounded-control border border-line bg-surface px-4 font-sans text-label font-semibold text-fg outline-none transition-control hover:bg-hover active:bg-press focus-visible:shadow-focus',
  tabList: 'inline-flex items-center gap-1 rounded-surface border border-line bg-surface p-1',
  tabButton:
    'inline-flex min-h-control flex-1 items-center justify-center rounded-control px-3 font-sans text-label font-semibold outline-none transition-control focus-visible:shadow-focus',
  menuTrigger:
    'inline-flex h-control items-center gap-2 rounded-control border border-line bg-surface px-4 font-sans text-label font-semibold text-fg outline-none transition-control hover:bg-hover active:bg-press focus-visible:shadow-focus disabled:opacity-50',
  menuItem:
    'flex min-h-control cursor-pointer items-center rounded-control px-3 font-sans text-label outline-none hover:bg-hover',
  spinnerBase: 'inline-block animate-spin rounded-pill border-2 border-line border-t-accent',
};
