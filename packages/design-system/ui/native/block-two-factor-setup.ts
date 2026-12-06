import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import {
  BACKUP_CODES,
  QR_PATH,
  QR_SIZE,
  SCAN_TIPS,
  SECRET,
  STEPS,
} from '@repo/design-system/ui/block-two-factor-setup-data';
import type { BlockTwoFactorSetupOptions } from '@repo/design-system/ui/block-two-factor-setup-options';
import {
  BlockTwoFactorSetupMessage as Message,
  blockTwoFactorSetupSpec,
  blockTwoFactorSetupState,
} from '@repo/design-system/ui/block-two-factor-setup-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Button } from '@repo/design-system/ui/native/button';
import { Checkbox } from '@repo/design-system/ui/native/checkbox';
import { Icon } from '@repo/design-system/ui/native/icon';
import {
  chartPath as path,
  chartSurface as surface,
} from '@repo/design-system/ui/native/internal/chart-svg';
import { IxOtpInput } from '@repo/design-system/ui/native/ix-otp-input';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check, CircleCheck, Copy, Download, Smartphone } from 'lucide';

const Control = Native.component({ ...blockTwoFactorSetupSpec, reads: nativeThemeReads }).make({
  ...blockTwoFactorSetupState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const sp = nativeMetrics.spacing;
    const { step } = model;

    const heading = (text: string) =>
      h.text
        .style({
          fontFamily: nativeMetrics.fontFamily,
          fontSize: sp * 4.5,
          lineHeight: sp * 7,
          fontWeight: '500',
          color: theme.fg,
        })
        .children(text);

    const lede = (text: string) =>
      h.text
        .style({
          marginTop: sp,
          fontFamily: nativeMetrics.fontFamily,
          fontSize: sp * 3.5,
          lineHeight: sp * 5,
          color: theme.fgMuted,
        })
        .children(text);

    const outlineAction = (label: string, icon: typeof Copy, onPress: typeof Message.Type) =>
      Pressable(h, { onPress })
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', label)
        .style({
          ...chrome.button.view,
          ...chrome.h8.view,
          ...chrome.outline.view,
        })
        .children(
          Icon(h, { icon, size: 14, color: theme.fg }),
          h.text
            .style({ ...chrome.button.text, ...chrome.semibold.text, ...chrome.outline.text })
            .children(label),
        );

    const progress = h.view
      .prop('accessibilityLabel', 'Setup steps')
      .style({ flexDirection: 'row', gap: sp * 2 })
      .children(
        STEPS.map((label, i) => {
          const reached = i <= step;
          const activeLabel = i === step || step === 3;
          return h.view
            .key(`step-${label}`)
            .style({ flex: 1, flexDirection: 'column', gap: sp * 2 })
            .children(
              h.view.prop('accessible', false).style({
                height: 3,
                borderRadius: nativeMetrics.radiusPill,
                backgroundColor: reached ? theme.infoFg : theme.line,
              }),
              h.text
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: sp * 3,
                  lineHeight: sp * 4,
                  fontWeight: activeLabel ? '500' : '400',
                  color: activeLabel ? theme.fg : theme.fgMuted,
                })
                .children(`${i + 1}. ${label}`),
            );
        }),
      );

    const scan = h.view
      .key('scan')
      .style({ flexDirection: 'column' })
      .children(
        heading('Scan this code'),
        lede('Open an app that makes time-based codes and add a new account with your camera.'),
        h.view.style({ marginTop: sp * 5, alignItems: 'flex-start', gap: sp * 4 }).children(
          h.view
            .prop('accessible', true)
            .prop('accessibilityRole', 'image')
            .prop(
              'accessibilityLabel',
              'QR code for the setup key. Scan it with an authenticator app, or type the key below.',
            )
            .style({
              borderRadius: nativeMetrics.radiusControl,
              backgroundColor: '#ffffff',
              padding: sp * 4,
            })
            .children(
              surface
                .style({ width: 128, height: 128 })
                .prop('vbWidth', QR_SIZE)
                .prop('vbHeight', QR_SIZE)
                .prop('bbWidth', 128)
                .prop('bbHeight', 128)
                .children(path.prop('d', QR_PATH).prop('fill', '#000000')),
            ),
          h.view.style({ flexDirection: 'column', gap: sp * 2.5 }).children(
            SCAN_TIPS.map((tip) =>
              h.view
                .key(tip)
                .style({ flexDirection: 'row', alignItems: 'center', gap: sp * 3 })
                .children(
                  Icon(h, { icon: Smartphone, size: 16, color: theme.infoFg }),
                  h.text
                    .style({
                      fontFamily: nativeMetrics.fontFamily,
                      fontSize: sp * 3.5,
                      lineHeight: sp * 5,
                      color: theme.fg,
                    })
                    .children(tip),
                ),
            ),
          ),
        ),
        h.view
          .style({
            marginTop: sp * 5,
            borderRadius: nativeMetrics.radiusControl,
            borderWidth: 1,
            borderColor: theme.line,
            backgroundColor: theme.panelTint,
            padding: sp * 3.5,
          })
          .children(
            h.text
              .style({
                fontFamily: nativeMetrics.fontFamily,
                fontSize: sp * 3.5,
                color: theme.fgMuted,
              })
              .children('Cannot scan? Type this key into the app instead.'),
            h.view
              .style({
                marginTop: sp * 3,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: sp * 3,
              })
              .children(
                h.text
                  .prop('accessibilityLabel', 'Setup key')
                  .style({
                    fontFamily: nativeMetrics.monoFamily,
                    fontSize: sp * 3.5,
                    fontWeight: '600',
                    color: theme.fg,
                  })
                  .children(SECRET),
                outlineAction(
                  model.keyLeft > 0 ? 'Copied' : 'Copy',
                  model.keyLeft > 0 ? Check : Copy,
                  Message.CopiedKey(),
                ),
              ),
          ),
        h.view.style({ marginTop: sp * 5 }).children(
          Button(h, {
            label: 'I added it, continue',
            onPress: Message.Continued(),
          }),
        ),
      );

    const confirm = h.view
      .key('confirm')
      .style({ flexDirection: 'column' })
      .children(
        heading('Enter the code from the app'),
        lede('The app now shows a six-digit code for Fernhill. Type it here before it changes.'),
        h.view.style({ marginTop: sp * 5 }).children(
          IxOtpInput(h, {
            key: 'two-factor-otp',
            label: 'Six-digit code from your authenticator app',
            autoFocus: true,
            defaultValue: model.code,
            fill: true,
            status: model.error === null ? 'idle' : 'error',
            errorMessage: model.error ?? '',
            onChange: (value) => Message.CodeEdited({ value }),
            onComplete: (value) => Message.Verified({ value }),
          }),
        ),
        h.text
          .style({
            marginTop: sp * 4,
            fontFamily: nativeMetrics.fontFamily,
            fontSize: sp * 3.5,
            color: theme.fgMuted,
          })
          .children('Sample code for this demo: 482 913'),
        h.view
          .style({
            marginTop: sp * 10,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: sp * 3,
          })
          .children(
            Button(h, { variant: 'outline', label: 'Back', onPress: Message.WentBack() }),
            Button(h, { label: 'Confirm code', onPress: Message.Verified({ value: null }) }),
          ),
      );

    const codes = h.view
      .key('codes')
      .style({ flexDirection: 'column' })
      .children(
        heading('Save your backup codes'),
        lede(
          'If you lose your phone, each code signs you in once. Keep them somewhere other than the phone.',
        ),
        h.view
          .prop('accessibilityLabel', 'Backup codes')
          .style({
            marginTop: sp * 5,
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: sp * 3,
            borderRadius: nativeMetrics.radiusControl,
            borderWidth: 1,
            borderColor: theme.line,
            backgroundColor: theme.panelTint,
            padding: sp * 4,
          })
          .children(
            BACKUP_CODES.map((code, i) =>
              h.view
                .key(code)
                .style({ width: '46%', flexDirection: 'row', alignItems: 'center', gap: sp * 2 })
                .children(
                  h.text
                    .prop('accessible', false)
                    .style({
                      width: sp * 5,
                      textAlign: 'right',
                      fontFamily: nativeMetrics.monoFamily,
                      fontSize: sp * 3.5,
                      color: theme.fgMuted,
                    })
                    .children(String(i + 1)),
                  h.text
                    .style({
                      fontFamily: nativeMetrics.monoFamily,
                      fontSize: sp * 3.5,
                      color: theme.fg,
                    })
                    .children(code),
                ),
            ),
          ),
        h.view
          .style({ marginTop: sp * 3, flexDirection: 'row', gap: sp * 2 })
          .children(
            outlineAction(
              model.codesLeft > 0 ? 'Copied' : 'Copy all',
              model.codesLeft > 0 ? Check : Copy,
              Message.CopiedCodes(),
            ),
            outlineAction('Download', Download, Message.Downloaded()),
          ),
        h.view
          .style({ marginTop: sp * 6, flexDirection: 'row', alignItems: 'center', gap: sp * 2.5 })
          .children(
            Checkbox(h, {
              key: 'two-factor-saved',
              label: 'I saved these codes somewhere safe',
              checked: model.saved,
              onCheckedChange: (on) => Message.Saved({ on }),
            }),
          ),
        h.view
          .style({
            marginTop: sp * 5,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: sp * 3,
          })
          .children(
            Button(h, { variant: 'outline', label: 'Back', onPress: Message.WentBack() }),
            Button(h, {
              disabled: !model.saved,
              label: 'Turn on two-factor',
              onPress: Message.TurnedOn(),
            }),
          ),
      );

    const done = h.view
      .key('done')
      .style({ alignItems: 'center', paddingVertical: sp * 6, gap: sp * 2 })
      .children(
        h.view
          .prop('accessible', false)
          .style({
            width: sp * 11,
            height: sp * 11,
            borderRadius: nativeMetrics.radiusPill,
            backgroundColor: theme.successTint,
            alignItems: 'center',
            justifyContent: 'center',
          })
          .children(Icon(h, { icon: CircleCheck, size: 20, color: theme.successFg })),
        heading('Two-factor sign-in is on'),
        h.text
          .style({
            textAlign: 'center',
            fontFamily: nativeMetrics.fontFamily,
            fontSize: sp * 3.5,
            lineHeight: sp * 5,
            color: theme.fgMuted,
          })
          .children(
            `From now on Fernhill asks for a code from your app after your password. Backup codes left: ${BACKUP_CODES.length}.`,
          ),
        h.view
          .style({ marginTop: sp * 4 })
          .children(
            Button(h, { variant: 'outline', label: 'Start again', onPress: Message.Restarted() }),
          ),
      );

    const activeStep = [scan, confirm, codes, done][step] ?? done;
    return h.view
      .key('two-factor-setup')
      .style(chrome.card.view)
      .children(
        h.view
          .style({
            flexDirection: 'column',
            gap: sp * 3,
            paddingHorizontal: sp * 5,
            paddingTop: sp * 5,
            paddingBottom: sp * 4,
            borderBottomWidth: 1,
            borderBottomColor: theme.line,
          })
          .children(h.text.style(chrome.title.text).children('Two-factor sign-in'), progress),
        h.view.style({ padding: sp * 5 }).children(activeStep),
      );
  },
});

/** Guided two-factor authenticator setup: scan QR, verify 6-digit code, save backup codes. */
export function BlockTwoFactorSetup<M>(h: ThemedH<M>, options: BlockTwoFactorSetupOptions = {}) {
  const props = options.className === undefined ? {} : { className: options.className };
  return Control(h, { key: options.key, props });
}
