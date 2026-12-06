import type {
  IxPasswordStrengthOptions,
  IxPasswordStrengthTone,
} from '@repo/design-system/ui/ix-password-strength-options';
import {
  evaluateIxPasswordStrength,
  ixPasswordCheckIcon,
} from '@repo/design-system/ui/ix-password-strength-state';
import { ixPasswordStrength } from '@repo/design-system/ui/styles/ix-password-strength';
import { Icon } from '@repo/design-system/ui/web/icon';
import { ixInputsBWeb } from '@repo/design-system/ui/web/internal/ix-inputs-b.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const fillTone = (tone: IxPasswordStrengthTone) => {
  if (tone === 'danger') {
    return ixPasswordStrength.fillDanger;
  }
  if (tone === 'caution') {
    return ixPasswordStrength.fillCaution;
  }
  if (tone === 'safe') {
    return ixPasswordStrength.fillSafe;
  }
  return ixPasswordStrength.fillNone;
};

const textTone = (tone: IxPasswordStrengthTone) => {
  if (tone === 'danger') {
    return ixPasswordStrength.textDanger;
  }
  if (tone === 'caution') {
    return ixPasswordStrength.textCaution;
  }
  if (tone === 'safe') {
    return ixPasswordStrength.textSafe;
  }
  return ixPasswordStrength.textNone;
};

export function IxPasswordStrength<M>(h: Html.H<M>, options: IxPasswordStrengthOptions) {
  const { value, rules, labels, showRules = true, className } = options;
  const evaluated = evaluateIxPasswordStrength(value, { rules, labels });
  const barToneStyle = fillTone(evaluated.tone);
  const labelToneStyle = textTone(evaluated.tone);

  return h.div.class(stylex.props(ixPasswordStrength.root).className, className).children(
    h.div
      .attrs({
        role: 'meter',
        'aria-label': 'Password strength',
        'aria-valuemin': '0',
        'aria-valuemax': String(evaluated.max),
        'aria-valuenow': String(evaluated.score),
        'aria-valuetext': evaluated.label,
      })
      .class(stylex.props(ixPasswordStrength.meter).className)
      .children(
        Array.from({ length: evaluated.max }, (_, index) => {
          const active = index < evaluated.score;
          return h.div
            .key(`segment-${index}`)
            .class(stylex.props(ixPasswordStrength.segment).className)
            .children(
              h.span.class(
                stylex.props(
                  ixPasswordStrength.fill,
                  barToneStyle,
                  !active && ixPasswordStrength.fillEmpty,
                  ixInputsBWeb.pwFill,
                  active && ixInputsBWeb.pwFillActive,
                ).className,
              ),
            );
        }),
      ),
    h.div
      .class(stylex.props(ixPasswordStrength.meta).className)
      .children(
        h.span
          .attr('aria-hidden', 'true')
          .class(stylex.props(ixPasswordStrength.label, labelToneStyle).className)
          .children(evaluated.label),
        evaluated.guessable
          ? h.span
              .attr('aria-hidden', 'true')
              .class(stylex.props(ixPasswordStrength.guessable).className)
              .children('Commonly guessed')
          : null,
      ),
    showRules
      ? h.ul.class(stylex.props(ixPasswordStrength.rules, ixInputsBWeb.pwRules).className).children(
          evaluated.rules.map((rule) =>
            h.li
              .key(rule.id)
              .class(stylex.props(ixPasswordStrength.ruleRow).className)
              .children(
                h.span
                  .attr('aria-hidden', 'true')
                  .class(
                    stylex.props(
                      ixPasswordStrength.checkBox,
                      rule.met && ixPasswordStrength.checkBoxMet,
                      ixInputsBWeb.pwCheckBox,
                    ).className,
                  )
                  .children(
                    rule.met
                      ? Icon(h, { icon: ixPasswordCheckIcon, size: 10, strokeWidth: 2.2 })
                      : null,
                  ),
                h.span
                  .class(
                    stylex.props(
                      ixPasswordStrength.ruleText,
                      rule.met && ixPasswordStrength.ruleTextMet,
                      ixInputsBWeb.pwRuleText,
                    ).className,
                  )
                  .children(rule.label),
                h.span
                  .class(stylex.props(ixInputsBWeb.srOnly).className)
                  .children(rule.met ? 'met' : 'not met'),
              ),
          ),
        )
      : null,
    h.p
      .attrs({ role: 'status', 'aria-live': 'polite' })
      .class(stylex.props(ixInputsBWeb.srOnly).className)
      .children(evaluated.announcement),
  );
}
