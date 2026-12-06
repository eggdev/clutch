import type {
  InputOTPContext,
  InputOTPGroupOptions,
  InputOTPOptions,
  InputOTPSlotOptions,
} from '@repo/design-system/ui/input-otp-options';
import { otpBindings, otpSpec, otpState, otpView } from '@repo/design-system/ui/input-otp-state';
import { inputOtp } from '@repo/design-system/ui/styles/input-otp';
import { Icon } from '@repo/design-system/ui/web/icon';
import { OtpInput } from '@repo/design-system/ui/web/internal/input-otp-input';
import { inputOtpWeb } from '@repo/design-system/ui/web/internal/input-otp.stylex';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Dot } from 'lucide';

/** The `input-otp` library's own `<noscript>` style: without script the input shows its digits as a plain field. */
const noScriptFallback = `
[data-input-otp] {
  --nojs-bg: white !important;
  --nojs-fg: black !important;

  background-color: var(--nojs-bg) !important;
  color: var(--nojs-fg) !important;
  caret-color: var(--nojs-fg) !important;
  letter-spacing: .25em !important;
  text-align: center !important;
  border: 1px solid var(--nojs-fg) !important;
  border-radius: 4px !important;
  width: 100% !important;
}
@media (prefers-color-scheme: dark) {
  [data-input-otp] {
    --nojs-bg: black !important;
    --nojs-fg: white !important;
  }
}`;
const emptySlot = { char: null, placeholderChar: null, isActive: false, hasFakeCaret: false };

const Control = Html.component(otpSpec).make({
  ...otpState,
  parts: (p, model) => ({
    ...otpView(p.props, model),
    input: p.part('input', (b, args: Parameters<typeof OtpInput>[0]) => b.onMount(OtpInput(args))),
  }),
});

type Content<M, R> = View.Content<M, R> | ReadonlyArray<View.Content<M, R>>;

/**
 * One-time code field: a digit box per slot over one hidden input.
 *
 * ```ts
 * InputOTP(h, {
 *   maxLength: 6,
 *   view: (otp) => [
 *     InputOTPGroup(h).children(InputOTPSlot(h, otp, 0), InputOTPSlot(h, otp, 1), InputOTPSlot(h, otp, 2)),
 *     InputOTPSeparator(h),
 *     InputOTPGroup(h).children(InputOTPSlot(h, otp, 3), InputOTPSlot(h, otp, 4), InputOTPSlot(h, otp, 5)),
 *   ],
 * });
 * ```
 */
export function InputOTP<M, R = never>(h: Html.H<M>, options: InputOTPOptions<M, Content<M, R>>) {
  const bindings = otpBindings(options);
  const { pattern } = bindings.props;
  const { autocomplete = 'one-time-code', ...attrs } = options.attrs ?? {};
  return Control(h, {
    ...bindings,
    view: (p) => {
      const disabled = options.disabled === true;
      const input = p
        .input(h.input, {
          value: p.value,
          maxLength: options.maxLength,
          answered: p.answered,
          pattern,
          pasteTransformer: options.pasteTransformer,
          pushPasswordManagerStrategy: options.pushPasswordManagerStrategy,
        })
        .attrs({
          autocomplete,
          'data-input-otp': 'true',
          'data-input-otp-placeholder-shown': p.value.length === 0 ? 'true' : undefined,
          'data-input-otp-mss': p.start === null ? undefined : String(p.start),
          'data-input-otp-mse': p.end === null ? undefined : String(p.end),
          inputmode: options.inputMode ?? 'numeric',
          pattern,
          'aria-placeholder': options.placeholder,
          maxlength: String(options.maxLength),
          spellcheck: 'false',
        })
        .attrs(attrs)
        .disabled(disabled)
        .class(
          stylex.props(
            inputOtpWeb.input,
            p.willPushBadge && inputOtpWeb.pushed,
            inputOtpWeb[options.textAlign ?? 'left'],
          ).className,
          options.className,
        );
      const container = h.div
        .class(
          stylex.props(
            inputOtp.container,
            inputOtpWeb.container,
            disabled && inputOtp.disabled,
            disabled && inputOtpWeb.containerLocked,
          ).className,
          options.containerClassName,
        )
        .attrs({ 'data-input-otp-container': 'true', translate: 'no' })
        .children(
          options.view({ slots: p.slots }),
          h.div.class(stylex.props(inputOtpWeb.field).className).children(input),
        );
      const fallback =
        options.noScriptCSSFallback === undefined ? noScriptFallback : options.noScriptCSSFallback;
      // A view returns one element, so the `<noscript>` style and the container sit in a
      // wrapper that draws no box. The style stays text: only a browser without script parses it.
      return fallback === null
        ? container
        : h.div
            .class(stylex.props(inputOtpWeb.contents).className)
            .children(h.el('noscript', `<style>${fallback}</style>`), container);
    },
  });
}

export function InputOTPGroup<M>(h: Html.H<M>, options: InputOTPGroupOptions = {}) {
  return h.div.class(stylex.props(inputOtp.group).className, options.className);
}

export function InputOTPSlot<M>(
  h: Html.H<M>,
  otp: InputOTPContext,
  index: number,
  options: InputOTPSlotOptions = {},
) {
  const { char, hasFakeCaret, isActive } = otp.slots[index] ?? emptySlot;
  return h.div
    .class(stylex.props(inputOtp.slot, isActive && inputOtp.active).className, options.className)
    .children(
      char ?? '',
      hasFakeCaret &&
        h.div
          .class(stylex.props(inputOtp.caretBox).className)
          .children(h.div.class(stylex.props(inputOtp.caret, inputOtpWeb.caret).className)),
    );
}

export function InputOTPSeparator<M>(h: Html.H<M>) {
  return h.div
    .attr('role', 'separator')
    .class(stylex.props(inputOtp.separator).className)
    .children(Icon(h, { icon: Dot, size: 16 }));
}
