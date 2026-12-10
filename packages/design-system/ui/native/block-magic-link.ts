import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { BlockMagicLinkOptions } from '@repo/design-system/ui/block-magic-link-options';
import {
  BlockMagicLinkMessage as Message,
  blockMagicLinkSpec,
  blockMagicLinkState,
} from '@repo/design-system/ui/block-magic-link-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Icon } from '@repo/design-system/ui/native/icon';
import { Input } from '@repo/design-system/ui/native/input';
import { chartPath, chartSurface } from '@repo/design-system/ui/native/internal/chart-svg';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Building2, CircleCheck, Copy, Mail, MailOpen, ShieldCheck, Sprout } from 'lucide';
import type { IconNode } from 'lucide';

function EnvelopeNative(surface: string, warningColor: string, infoColor: string) {
  return chartSurface
    .style({ width: 96, height: 72 })
    .prop('vbWidth', 96)
    .prop('vbHeight', 72)
    .prop('bbWidth', 96)
    .prop('bbHeight', 72)
    .children(
      chartPath
        .prop(
          'd',
          'M25,2 H71 A3,3 0 0 1 74,5 V33 A3,3 0 0 1 71,36 H25 A3,3 0 0 1 22,33 V5 A3,3 0 0 1 25,2 Z',
        )
        .prop('fill', 'none')
        .prop('stroke', warningColor)
        .prop('strokeWidth', 2),
      chartPath
        .prop('d', 'M30 12H66M30 19H58')
        .prop('fill', 'none')
        .prop('stroke', warningColor)
        .prop('strokeWidth', 2)
        .prop('strokeLinecap', 1),
      chartPath
        .prop('d', 'M2 22H94V62a6 6 0 0 1-6 6H8a6 6 0 0 1-6-6Z')
        .prop('fill', surface)
        .prop('stroke', infoColor)
        .prop('strokeWidth', 2)
        .prop('strokeLinejoin', 1),
      chartPath
        .prop('d', 'M2 22L48 46L94 22')
        .prop('fill', 'none')
        .prop('stroke', infoColor)
        .prop('strokeWidth', 2)
        .prop('strokeLinecap', 1)
        .prop('strokeLinejoin', 1),
    );
}

const Control = Native.component({ ...blockMagicLinkSpec, reads: nativeThemeReads }).make({
  ...blockMagicLinkState,
  view: (h: ThemedH<typeof Message.Type>, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);

    const titleText = {
      fontFamily: nativeMetrics.fontFamily,
      fontSize: 18,
      lineHeight: 26,
      fontWeight: '500' as const,
      color: theme.fg,
    };
    const ledeText = {
      fontFamily: nativeMetrics.fontFamily,
      fontSize: 14,
      lineHeight: 20,
      color: theme.fgMuted,
    };

    const outlineBtn = (key: string, label: string, icon: IconNode, onPress: typeof Message.Type) =>
      Pressable(h, {
        onPress,
        props: { pressedStyle: { opacity: 0.85 } },
      })
        .key(key)
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', label)
        .style({
          ...chrome.button.view,
          ...chrome.h9.view,
          ...chrome.outline.view,
          width: '100%',
        })
        .children(
          Icon(h, { icon, size: 14, color: theme.fg }),
          h.text
            .style({ ...chrome.button.text, ...chrome.outline.text, fontWeight: '600' })
            .children(label),
        );

    const hasError = model.error !== null;
    const hasSuggestion = model.suggestion !== null;

    const askForm = h.view
      .key('ask')
      .style({ gap: 0 })
      .children(
        h.view
          .style({
            width: 36,
            height: 36,
            borderRadius: 10,
            backgroundColor: theme.successFill,
            alignItems: 'center',
            justifyContent: 'center',
          })
          .children(Icon(h, { icon: Sprout, size: 18, color: theme.onAccent })),
        h.text.style({ ...titleText, marginTop: 12 }).children('Sign in without a password'),
        h.text
          .style({ ...ledeText, marginTop: 4 })
          .children('We email you a link. Open it on this device and you are in.'),
        h.view
          .style({ gap: 8, marginTop: 20 })
          .children(
            outlineBtn('work', 'Continue with work account', Building2, Message.UsedWorkAccount()),
            outlineBtn('sso', 'Continue with single sign-on', ShieldCheck, Message.UsedSso()),
          ),
        h.view
          .style({ flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 20 })
          .children(
            h.view.style({ flex: 1, height: 1, backgroundColor: theme.line }),
            h.text.style({ ...ledeText, fontSize: 12 }).children('or use your email'),
            h.view.style({ flex: 1, height: 1, backgroundColor: theme.line }),
          ),
        h.view.style({ marginTop: 22 }).children(
          h.text
            .style({
              fontFamily: nativeMetrics.fontFamily,
              fontSize: 14,
              fontWeight: '500',
              color: theme.fg,
              marginBottom: 8,
            })
            .children('Work email'),
          Input(h, {})
            .prop('placeholder', 'name@yourclinic.org')
            .prop('keyboardType', 'email-address')
            .prop('autoCapitalize', 'none')
            .prop('accessibilityLabel', 'Work email')
            .prop('value', model.email)
            .on('input', ({ value }) => Message.Edited({ value })),
          (() => {
            if (hasError) {
              return h.text
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: 12,
                  lineHeight: 16,
                  color: theme.errorFg,
                  paddingTop: 6,
                  minHeight: 20,
                })
                .children(model.error ?? '');
            }
            if (hasSuggestion) {
              return h.view
                .style({
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  paddingTop: 6,
                  minHeight: 20,
                })
                .children(
                  h.text
                    .style({
                      fontFamily: nativeMetrics.fontFamily,
                      fontSize: 12,
                      lineHeight: 16,
                      color: theme.fgMuted,
                    })
                    .children('Did you mean '),
                  Pressable(h, {
                    onPress: Message.AcceptedSuggestion(),
                    props: { pressedStyle: { opacity: 0.7 } },
                  })
                    .prop('accessible', true)
                    .prop('accessibilityRole', 'button')
                    .prop('accessibilityLabel', model.suggestion ?? '')
                    .children(
                      h.text
                        .style({
                          fontFamily: nativeMetrics.fontFamily,
                          fontSize: 12,
                          lineHeight: 16,
                          fontWeight: '500',
                          color: theme.fg,
                          textDecorationLine: 'underline',
                        })
                        .children(model.suggestion ?? ''),
                    ),
                  h.text
                    .style({
                      fontFamily: nativeMetrics.fontFamily,
                      fontSize: 12,
                      lineHeight: 16,
                      color: theme.fgMuted,
                    })
                    .children('? Tap submit again to keep what you typed.'),
                );
            }
            return h.view.style({ minHeight: 20 });
          })(),
        ),
        Pressable(h, {
          onPress: Message.Submitted(),
          props: { pressedStyle: { opacity: 0.9 } },
        })
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', 'Email me a sign-in link')
          .style({
            ...chrome.button.view,
            ...chrome.h9.view,
            ...chrome.primary.view,
            marginTop: 14,
            width: '100%',
          })
          .children(
            Icon(h, { icon: Mail, size: 14, color: theme.onAccent }),
            h.text
              .style({ ...chrome.button.text, ...chrome.primary.text })
              .children('Email me a sign-in link'),
          ),
        h.text
          .style({
            fontFamily: nativeMetrics.fontFamily,
            fontSize: 12,
            lineHeight: 20,
            color: theme.fgMuted,
            marginTop: 20,
          })
          .children('By continuing you agree to the terms of service and the privacy notice.'),
      );

    const sentView = h.view
      .key('sent')
      .style({ gap: 0 })
      .children(
        h.view
          .style({ alignItems: 'center', paddingTop: 12 })
          .children(EnvelopeNative(theme.surface, theme.warningFill, theme.infoFg)),
        h.text
          .style({ ...titleText, marginTop: 24, textAlign: 'center' })
          .children('Check your inbox'),
        h.text
          .style({ ...ledeText, marginTop: 4, textAlign: 'center' })
          .children(`We sent a sign-in link to ${model.email}. It works once, for 15 minutes.`),
        h.view
          .style({ gap: 8, marginTop: 20 })
          .children(
            outlineBtn('mail', 'Open your mail app', MailOpen, Message.CopiedSubject()),
            outlineBtn(
              'copy',
              model.copyLeft > 0 ? 'Copied' : 'Copy the subject',
              model.copyLeft > 0 ? CircleCheck : Copy,
              Message.CopiedSubject(),
            ),
          ),
        model.notice === null
          ? undefined
          : h.text
              .key('notice')
              .style({
                fontFamily: nativeMetrics.fontFamily,
                fontSize: 12,
                color: theme.successFg,
                textAlign: 'center',
                marginTop: 16,
              })
              .children(model.notice),
        h.view
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginTop: 40,
            gap: 12,
          })
          .children(
            Pressable(h, {
              onPress: Message.ChangedEmail(),
              props: { pressedStyle: { opacity: 0.7 } },
            })
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', 'Use a different email')
              .children(
                h.text
                  .style({ ...ledeText, color: theme.fg, fontWeight: '600' })
                  .children('Use a different email'),
              ),
            model.cooldown > 0
              ? h.text
                  .key('wait')
                  .style({ ...ledeText, fontVariant: ['tabular-nums'] })
                  .children(`Resend in ${model.cooldown} s`)
              : Pressable(h, {
                  onPress: Message.ResentLink(),
                  props: { pressedStyle: { opacity: 0.7 } },
                })
                  .key('resend')
                  .prop('accessible', true)
                  .prop('accessibilityRole', 'button')
                  .prop('accessibilityLabel', 'Resend link')
                  .children(
                    h.text
                      .style({ ...ledeText, color: theme.fg, fontWeight: '600' })
                      .children('Resend link'),
                  ),
          ),
      );

    const doneView = h.view
      .key('done')
      .style({ alignItems: 'center', paddingTop: 24, gap: 0 })
      .children(
        h.view
          .style({
            width: 44,
            height: 44,
            borderRadius: 22,
            backgroundColor: theme.successTint,
            alignItems: 'center',
            justifyContent: 'center',
          })
          .children(Icon(h, { icon: CircleCheck, size: 20, color: theme.successFg })),
        h.text.style({ ...titleText, marginTop: 16 }).children('You are signed in'),
        h.text
          .style({ ...ledeText, marginTop: 4, textAlign: 'center', maxWidth: 280 })
          .children(
            `Signed in with ${model.done ?? ''}. Opening today's schedule at Harbour Street.`,
          ),
        Pressable(h, {
          onPress: Message.Restarted(),
          props: { pressedStyle: { opacity: 0.85 } },
        })
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', 'Start again')
          .style({
            ...chrome.button.view,
            ...chrome.h9.view,
            ...chrome.outline.view,
            marginTop: 24,
          })
          .children(
            h.text.style({ ...chrome.button.text, ...chrome.outline.text }).children('Start again'),
          ),
      );

    let activeView = askForm;
    if (model.done !== null) {
      activeView = doneView;
    } else if (model.sent) {
      activeView = sentView;
    }

    return h.view
      .style({
        ...chrome.card.view,
        maxWidth: 384,
        alignSelf: 'center',
        padding: 24,
        minHeight: 480,
      })
      .children(activeView);
  },
});

export function BlockMagicLink<M>(h: ThemedH<M>, options: BlockMagicLinkOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
