import {
  BACKUP_CODES,
  BlockSecuritySettingsMessage as Message,
  QR_PATH,
  QR_SIZE,
  SETUP_KEY,
  SETUP_STEPS,
  STRENGTH_LABELS,
  strengthOf,
} from '@repo/design-system/ui/block-security-settings-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Button } from '@repo/design-system/ui/native/button';
import { Icon } from '@repo/design-system/ui/native/icon';
import { Input } from '@repo/design-system/ui/native/input';
import {
  chartPath as svgPath,
  chartSurface as svgSurface,
} from '@repo/design-system/ui/native/internal/chart-svg';
import { RadioGroup } from '@repo/design-system/ui/native/radio-group';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check } from 'lucide';

type M = typeof Message.Type;
const sp = nativeMetrics.spacing;

export type NativeSecurityModel = {
  readonly step: number;
  readonly method: string;
  readonly code: string;
  readonly codeError: string | null;
  readonly copied: boolean;
  readonly current: string;
  readonly next: string;
  readonly passwordError: string | null;
};

export function renderNativeSecuritySetup(h: ThemedH<M>, model: NativeSecurityModel) {
  const t = h.reads.theme;

  const stepCircle = (i: number) => {
    const n = i + 1;
    const done = model.step > n;
    const active = model.step === n;
    let stateSuffix = '';
    if (done) {
      stateSuffix = ', done';
    } else if (active) {
      stateSuffix = ', current';
    }
    let borderColor = t.line;
    if (done) {
      borderColor = t.successFill;
    } else if (active) {
      borderColor = t.fg;
    }
    const textColor = active ? t.fg : t.fgMuted;
    return h.view
      .key(`step-${n}`)
      .prop('accessibilityLabel', `${SETUP_STEPS[i] ?? ''}${stateSuffix}`)
      .style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2.5 })
      .children(
        h.view
          .style({
            width: 22,
            height: 22,
            borderRadius: nativeMetrics.radiusPill,
            borderWidth: 1,
            borderStyle: 'solid',
            borderColor,
            backgroundColor: done ? t.successFill : 'transparent',
            alignItems: 'center',
            justifyContent: 'center',
          })
          .children(
            done
              ? Icon(h, { icon: Check, size: 12, color: t.onAccent })
              : h.text
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: nativeMetrics.textCaption,
                    color: textColor,
                  })
                  .children(String(n)),
          ),
        h.text
          .style({
            fontFamily: nativeMetrics.fontFamily,
            fontSize: sp * 3.5,
            fontWeight: active ? '600' : '400',
            color: textColor,
          })
          .children(SETUP_STEPS[i] ?? ''),
      );
  };

  const stepBody = () => {
    if (model.step === 1) {
      return h.view
        .key('s1')
        .style({ gap: sp * 3.5 })
        .children(
          h.text
            .style({
              fontFamily: nativeMetrics.fontFamily,
              fontSize: sp * 3.5,
              fontWeight: '500',
              color: t.fg,
            })
            .children('How should codes reach you?'),
          RadioGroup(h, {
            key: 'sec-method',
            variant: 'card',
            value: model.method,
            onValueChange: (method) => Message.PickedMethod({ method }),
            attrs: { 'aria-label': 'How should codes reach you?' },
            view: (g) =>
              g.root().children(
                g.item('app', {
                  label: 'Authenticator app',
                  description: 'A code from an app on your phone. Works offline.',
                }),
                g.item('text', {
                  label: 'Text message',
                  description: 'A code sent to +44 7700 900 412.',
                }),
              ),
          }),
          h.view
            .style({ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' })
            .children(
              Button(h, { variant: 'ghost', label: 'Cancel', onPress: Message.ClosedSetup() }),
              Button(h, { label: 'Continue', onPress: Message.Continued() }),
            ),
        );
    }
    if (model.step === 2) {
      return h.view
        .key('s2')
        .style({ gap: sp * 3.5 })
        .children(
          model.method === 'app'
            ? h.view
                .style({
                  alignSelf: 'flex-start',
                  borderRadius: sp * 2.5,
                  backgroundColor: '#ffffff',
                  padding: sp * 2.5,
                })
                .children(
                  svgSurface
                    .style({ width: 144, height: 144 })
                    .prop('minX', -2)
                    .prop('minY', -2)
                    .prop('vbWidth', QR_SIZE + 4)
                    .prop('vbHeight', QR_SIZE + 4)
                    .prop('bbWidth', 144)
                    .prop('bbHeight', 144)
                    .prop('accessible', true)
                    .prop(
                      'accessibilityLabel',
                      'QR code for the setup key. Scan it with an authenticator app, or type the key beside it.',
                    )
                    .children(svgPath.prop('d', QR_PATH).prop('fill', '#000000')),
                )
            : null,
          h.text
            .style({ fontFamily: nativeMetrics.fontFamily, fontSize: sp * 3.5, color: t.fg })
            .children(
              model.method === 'app'
                ? `Scan the code with your app, or type this key: ${SETUP_KEY}`
                : 'We sent a 6-digit code to +44 7700 900 412.',
            ),
          h.text
            .style({
              fontFamily: nativeMetrics.fontFamily,
              fontSize: sp * 3.5,
              fontWeight: '500',
              color: t.fg,
            })
            .children('6-digit code'),
          h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp * 3 }).children(
            Input(h)
              .style({ width: 128, fontFamily: nativeMetrics.monoFamily })
              .prop('accessibilityLabel', '6-digit code')
              .prop('keyboardType', 'number-pad')
              .prop('maxLength', 6)
              .value(model.code)
              .on('input', ({ value }: { readonly value: string }) => Message.TypedCode({ value }))
              .on('submit', () => Message.ConfirmedCode()),
            Button(h, { label: 'Confirm', onPress: Message.ConfirmedCode() }),
          ),
          model.codeError === null
            ? null
            : h.text
                .prop('accessibilityLiveRegion', 'assertive')
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: nativeMetrics.textCaption,
                  color: t.warningFg,
                })
                .children(model.codeError),
          h.view
            .style({ flexDirection: 'row' })
            .children(Button(h, { variant: 'ghost', label: 'Back', onPress: Message.WentBack() })),
        );
    }
    return h.view
      .key('s3')
      .style({ gap: sp * 3.5 })
      .children(
        h.text
          .style({ fontFamily: nativeMetrics.fontFamily, fontSize: sp * 3.5, color: t.fgMuted })
          .children('Each code works once. Keep them somewhere other than your phone.'),
        h.view
          .prop('accessibilityLabel', 'Backup codes')
          .style({ flexDirection: 'row', flexWrap: 'wrap', gap: sp * 3 })
          .children(
            BACKUP_CODES.map((c) =>
              h.text
                .key(c)
                .style({
                  width: '45%',
                  fontFamily: nativeMetrics.monoFamily,
                  fontSize: sp * 3.5,
                  color: t.fgMuted,
                })
                .children(c),
            ),
          ),
        h.view
          .style({ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' })
          .children(
            Button(h, { variant: 'ghost', label: 'Back', onPress: Message.WentBack() }),
            h.view.style({ flexDirection: 'row', gap: sp * 2 }).children(
              Button(h, {
                variant: 'outline',
                label: model.copied ? 'Copied' : 'Copy codes',
                onPress: Message.CopiedCodes(),
              }),
              Button(h, { label: 'Turn on', onPress: Message.TurnedOn() }),
            ),
          ),
      );
  };

  return h.view
    .key('setup')
    .style({
      borderRadius: sp * 2.5,
      borderWidth: 1,
      borderStyle: 'solid',
      borderColor: t.line,
      padding: sp * 5,
      gap: sp * 5,
    })
    .children(
      h.view.style({ gap: sp * 3 }).children(SETUP_STEPS.map((_, i) => stepCircle(i))),
      stepBody(),
    );
}

export function renderNativePasswordForm(h: ThemedH<M>, model: NativeSecurityModel) {
  const t = h.reads.theme;
  const strength = strengthOf(model.next);
  const strengthColors = [t.errorFg, t.accent, t.warningFill] as const;

  return h.view
    .key('password-form')
    .style({
      borderRadius: sp * 2.5,
      borderWidth: 1,
      borderStyle: 'solid',
      borderColor: t.line,
      padding: sp * 4,
      gap: sp * 4,
    })
    .children(
      h.view.style({ gap: sp * 1.5 }).children(
        h.text
          .style({
            fontFamily: nativeMetrics.fontFamily,
            fontSize: sp * 3.5,
            fontWeight: '500',
            color: t.fg,
          })
          .children('Current password'),
        Input(h)
          .prop('accessibilityLabel', 'Current password')
          .prop('secureTextEntry', true)
          .value(model.current)
          .on('input', ({ value }: { readonly value: string }) => Message.TypedCurrent({ value })),
      ),
      h.view.style({ gap: sp * 1.5 }).children(
        h.text
          .style({
            fontFamily: nativeMetrics.fontFamily,
            fontSize: sp * 3.5,
            fontWeight: '500',
            color: t.fg,
          })
          .children('New password'),
        Input(h)
          .prop('accessibilityLabel', 'New password')
          .prop('secureTextEntry', true)
          .value(model.next)
          .on('input', ({ value }: { readonly value: string }) => Message.TypedNext({ value })),
        model.next === ''
          ? h.text
              .style({
                fontFamily: nativeMetrics.fontFamily,
                fontSize: nativeMetrics.textCaption,
                color: t.fgMuted,
              })
              .children('Use 10 or more characters.')
          : h.view.style({ gap: sp * 1.5 }).children(
              h.view.style({ flexDirection: 'row', gap: sp }).children(
                strengthColors.map((col, i) =>
                  h.view.key(`bar-${i}`).style({
                    flex: 1,
                    height: 4,
                    borderRadius: nativeMetrics.radiusPill,
                    backgroundColor: i < strength ? col : t.press,
                  }),
                ),
              ),
              h.text
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: nativeMetrics.textCaption,
                  color: t.fgMuted,
                })
                .children(`Strength: ${STRENGTH_LABELS[strength]}`),
            ),
      ),
      model.passwordError === null
        ? null
        : h.text
            .prop('accessibilityLiveRegion', 'assertive')
            .style({
              fontFamily: nativeMetrics.fontFamily,
              fontSize: nativeMetrics.textCaption,
              color: t.warningFg,
            })
            .children(model.passwordError),
      h.view
        .style({ flexDirection: 'row', justifyContent: 'flex-end', gap: sp * 2 })
        .children(
          Button(h, { variant: 'ghost', label: 'Cancel', onPress: Message.TogglePassword() }),
          Button(h, { label: 'Save password', onPress: Message.SavedPassword() }),
        ),
    );
}
