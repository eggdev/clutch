import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { BlockMagicLinkOptions } from '@repo/design-system/ui/block-magic-link-options';
import {
  BlockMagicLinkMessage as Message,
  blockMagicLinkEmit,
  blockMagicLinkProps,
  blockMagicLinkSpec,
  blockMagicLinkState,
  magicLinkLabels,
} from '@repo/design-system/ui/block-magic-link-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Alert } from '@repo/design-system/ui/native/alert';
import { Button } from '@repo/design-system/ui/native/button';
import { Icon } from '@repo/design-system/ui/native/icon';
import { Input } from '@repo/design-system/ui/native/input';
import { chartPath, chartSurface } from '@repo/design-system/ui/native/internal/chart-svg';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import {
  Building2,
  CircleAlert,
  CircleCheck,
  CircleX,
  Copy,
  Mail,
  MailOpen,
  ShieldCheck,
  Sprout,
} from 'lucide';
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
        .prop('fill', 'transparent')
        .prop('stroke', warningColor)
        .prop('strokeWidth', 2),
      chartPath
        .prop('d', 'M30 12H66M30 19H58')
        .prop('fill', 'transparent')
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
        .prop('fill', 'transparent')
        .prop('stroke', infoColor)
        .prop('strokeWidth', 2)
        .prop('strokeLinecap', 1)
        .prop('strokeLinejoin', 1),
    );
}

const Control = Native.component({ ...blockMagicLinkSpec, reads: nativeThemeReads }).make({
  ...blockMagicLinkState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const { props } = h;
    const l = magicLinkLabels(props);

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

    const outlineBtn = (
      key: string,
      label: string,
      icon: IconNode,
      onPress: typeof Message.Type,
      loading = false,
    ) => h.view.key(key).children(Button(h, { variant: 'outline', icon, label, loading, onPress }));

    const { error } = model;
    const hasError = error !== null;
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
        h.text.style({ ...titleText, marginTop: 12 }).children(l.title),
        h.text.style({ ...ledeText, marginTop: 4 }).children(l.lede),
        h.view
          .style({ gap: 8, marginTop: 20 })
          .children(
            outlineBtn(
              'work',
              l.workAccount,
              Building2,
              Message.UsedWorkAccount(),
              props.pending === 'workAccount',
            ),
            outlineBtn('sso', l.sso, ShieldCheck, Message.UsedSso(), props.pending === 'sso'),
          ),
        h.view
          .style({ flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 20 })
          .children(
            h.view.style({ flex: 1, height: nativeMetrics.hairline, backgroundColor: theme.line }),
            h.text.style({ ...ledeText, fontSize: 12 }).children(l.orEmail),
            h.view.style({ flex: 1, height: nativeMetrics.hairline, backgroundColor: theme.line }),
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
            .children(l.workEmail),
          Input(h, {})
            .prop('placeholder', l.emailPlaceholder)
            .prop('keyboardType', 'email-address')
            .prop('autoCapitalize', 'none')
            .prop('accessibilityLabel', l.workEmail)
            .prop('value', model.email)
            .on('input', ({ value }) => Message.Edited({ value })),
          (() => {
            if (hasError) {
              return h.text
                .prop('accessibilityRole', 'alert')
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: 12,
                  lineHeight: 16,
                  color: theme.errorFg,
                  paddingTop: 6,
                  minHeight: 20,
                })
                .children(error);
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
                    .children(`${l.didYouMean} `),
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
                    .children(l.keepTyped),
                );
            }
            return h.view.style({ minHeight: 20 });
          })(),
        ),
        props.error === ''
          ? null
          : h.view.style({ marginTop: 8 }).children(
              Alert(h, {
                variant: 'destructive',
                size: 'sm',
                icon: CircleAlert,
                description: props.error,
              }),
            ),
        h.view.style({ marginTop: 14 }).children(
          Button(h, {
            variant: 'primary',
            icon: Mail,
            label: l.submit,
            loading: props.pending === 'email',
            onPress: Message.Submitted(),
          }),
        ),
        props.termsHref === ''
          ? null
          : h.text
              .style({
                fontFamily: nativeMetrics.fontFamily,
                fontSize: 12,
                lineHeight: 20,
                color: theme.fgMuted,
                marginTop: 20,
              })
              .children(`${l.legalLead} ${l.terms} ${l.and} ${l.privacy}.`),
      );

    const copyBtn = () => {
      if (model.copied === 'idle') {
        return outlineBtn('copy', l.copySubject, Copy, Message.CopyPressed());
      }
      return model.copied === 'copied'
        ? outlineBtn('copy', l.copied, CircleCheck, Message.CopyPressed())
        : outlineBtn('copy', l.copyFailed, CircleX, Message.CopyPressed());
    };

    const sentView = h.view
      .key('sent')
      .style({ gap: 0 })
      .children(
        h.view
          .style({ alignItems: 'center', paddingTop: 12 })
          .children(EnvelopeNative(theme.surface, theme.warningFill, theme.infoFg)),
        h.text.style({ ...titleText, marginTop: 24, textAlign: 'center' }).children(l.sentTitle),
        h.text
          .style({ ...ledeText, marginTop: 4, textAlign: 'center' })
          .children(`${l.sentLede} ${props.sentTo ?? ''}. ${l.sentLedeEnd}`),
        h.view
          .style({ gap: 8, marginTop: 20 })
          .children(
            outlineBtn('mail', l.openMail, MailOpen, Message.OpenedMail()),
            props.subject === '' ? null : copyBtn(),
          ),
        props.notice === ''
          ? undefined
          : h.text
              .key('notice')
              .prop('accessibilityLiveRegion', 'polite')
              .style({
                fontFamily: nativeMetrics.fontFamily,
                fontSize: 12,
                color: theme.successFg,
                textAlign: 'center',
                marginTop: 16,
              })
              .children(props.notice),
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
              .prop('accessibilityLabel', l.changeEmail)
              .style({ minHeight: nativeMetrics.spacing * 11, justifyContent: 'center' })
              .children(
                h.text
                  .style({ ...ledeText, color: theme.fg, fontWeight: '600' })
                  .children(l.changeEmail),
              ),
            props.resendInSeconds > 0
              ? h.text
                  .key('wait')
                  .style({ ...ledeText, fontVariant: ['tabular-nums'] })
                  .children(`${l.resendIn} ${props.resendInSeconds} ${l.seconds}`)
              : Pressable(h, {
                  onPress: Message.ResentLink(),
                  props: { pressedStyle: { opacity: 0.7 } },
                })
                  .key('resend')
                  .prop('accessible', true)
                  .prop('accessibilityRole', 'button')
                  .prop('accessibilityLabel', l.resend)
                  .prop('accessibilityState', { busy: props.pending === 'resend' })
                  .style({ minHeight: nativeMetrics.spacing * 11, justifyContent: 'center' })
                  .children(
                    h.text
                      .style({ ...ledeText, color: theme.fg, fontWeight: '600' })
                      .children(l.resend),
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
        h.text.style({ ...titleText, marginTop: 16 }).children(l.doneTitle),
        h.text
          .style({ ...ledeText, marginTop: 4, textAlign: 'center', maxWidth: 280 })
          .children(l.doneLede),
      );

    let activeView = askForm;
    if (props.done) {
      activeView = doneView;
    } else if (props.sentTo !== undefined) {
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

/**
 * Passwordless sign-in: the user asks for a link by email, then checks the
 * inbox. The block checks the address and offers a fix for a mistyped domain;
 * the caller sends the link and answers each intent.
 */
export function BlockMagicLink<M>(h: ThemedH<M>, options: BlockMagicLinkOptions<M> = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: blockMagicLinkProps(options),
    onEmit: blockMagicLinkEmit(options),
  });
}
