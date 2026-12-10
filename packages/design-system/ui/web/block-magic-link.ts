import type { BlockMagicLinkOptions } from '@repo/design-system/ui/block-magic-link-options';
import {
  BlockMagicLinkMessage as Message,
  MAGIC_LINK_SUBJECT,
  blockMagicLinkSpec,
  blockMagicLinkState,
} from '@repo/design-system/ui/block-magic-link-state';
import { Button } from '@repo/design-system/ui/web/button';
import { Icon } from '@repo/design-system/ui/web/icon';
import { Input } from '@repo/design-system/ui/web/input';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import {
  magicLinkCopyText,
  magicLinkFocusTitle,
} from '@repo/design-system/ui/web/internal/block-magic-link-mount';
import { blockMagicLinkWeb as web } from '@repo/design-system/ui/web/internal/block-magic-link.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Building2, CircleCheck, Copy, Mail, MailOpen, ShieldCheck, Sprout } from 'lucide';
import type { IconNode } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

function Envelope<M>(h: Html.H<M>) {
  return h.svg
    .attrs({
      viewBox: '0 0 96 72',
      fill: 'none',
      'stroke-width': '2',
      'stroke-linejoin': 'round',
      'stroke-linecap': 'round',
      'aria-hidden': 'true',
      class: css(web.envelopeSvg),
    })
    .children(
      h.rect.attrs({
        x: '22',
        y: '2',
        width: '52',
        height: '34',
        rx: '3',
        stroke: 'var(--warning-fill)',
      }),
      h.path.attrs({
        d: 'M30 12H66M30 19H58',
        stroke: 'var(--warning-fill)',
      }),
      h.path.attrs({
        d: 'M2 22H94V62a6 6 0 0 1-6 6H8a6 6 0 0 1-6-6Z',
        fill: 'var(--surface)',
        stroke: 'var(--info-fg)',
      }),
      h.path.attrs({
        d: 'M2 22L48 46L94 22',
        stroke: 'var(--info-fg)',
      }),
    );
}

const Control = Html.component(blockMagicLinkSpec).make({
  ...blockMagicLinkState,
  view: (h, model) => {
    const title = (text: string, ...extra: ReadonlyArray<stylex.StyleXStyles | false>) =>
      h.h2
        .class(css(web.title, ...extra))
        .attr('id', 'magic-link-title')
        .attr('data-step-title', '')
        .attr('tabindex', '-1')
        .children(text);

    const lede = (content: string, ...extra: ReadonlyArray<stylex.StyleXStyles | false>) =>
      h.p.class(css(web.lede, ...extra)).children(content);

    const method = (key: string, label: string, icon: IconNode, message: typeof Message.Type) =>
      Button(h, {
        variant: 'outline',
        onPress: message,
        className: css(web.fullBtn),
      })
        .key(key)
        .children(Icon(h, { icon, size: 14, className: css(web.btnIcon) }), label);

    const legal = (label: string, id: string) =>
      h.a.attr('href', `#${id}`).class(css(web.legalLink, blockChromeWeb.hoverInk)).children(label);

    const hasSuggestion = model.suggestion !== null;
    const hasError = model.error !== null;
    const messageId = 'magic-link-email-message';

    const detailNode =
      model.suggestion === null
        ? undefined
        : h.span.children(
            'Did you mean ',
            h.button
              .attr('type', 'button')
              .class(css(web.suggestBtn, blockChromeWeb.interactive))
              .on('click', Message.AcceptedSuggestion())
              .children(model.suggestion),
            '? Press Enter again to keep what you typed.',
          );

    let msgRole: 'alert' | 'status' | undefined;
    if (hasError) {
      msgRole = 'alert';
    } else if (hasSuggestion) {
      msgRole = 'status';
    }

    const askForm = h.form
      .key('ask')
      .class(css(web.col))
      .attr('novalidate', '')
      .on('submit', Message.Submitted(), { preventDefault: true })
      .children(
        h.span
          .class(css(web.logoTile))
          .attr('aria-hidden', 'true')
          .children(Icon(h, { icon: Sprout, size: 18, className: css(web.logoIcon) })),
        title('Sign in without a password', web.titleMt3),
        lede('We email you a link. Open it on this device and you are in.'),
        h.div
          .class(css(web.methods))
          .children(
            method('work', 'Continue with work account', Building2, Message.UsedWorkAccount()),
            method('sso', 'Continue with single sign-on', ShieldCheck, Message.UsedSso()),
          ),
        h.div
          .class(css(web.divider))
          .children(
            h.span.class(css(web.dividerLine)).attr('aria-hidden', 'true'),
            'or use your email',
            h.span.class(css(web.dividerLine)).attr('aria-hidden', 'true'),
          ),
        h.div.class(css(web.field)).children(
          h.label.attr('for', 'magic-link-email').class(css(web.fieldLabel)).children('Work email'),
          Input(h, { className: css(web.emailInput) })
            .attrs({
              id: 'magic-link-email',
              type: 'email',
              name: 'email',
              autocomplete: 'email',
              inputmode: 'email',
              placeholder: 'name@yourclinic.org',
              'aria-invalid': hasError ? 'true' : undefined,
              'aria-describedby': hasError || hasSuggestion ? messageId : undefined,
            })
            .value(model.email)
            .on('input', ({ value }) => Message.Edited({ value })),
          h.p
            .class(css(web.fieldMsg, hasError && web.fieldError))
            .attr('id', messageId)
            .attr('role', msgRole)
            .children(hasError ? (model.error ?? '') : (detailNode ?? '')),
        ),
        Button(h, {
          onPress: Message.Submitted(),
          className: css(web.submitBtn),
        })
          .attr('type', 'submit')
          .children(
            Icon(h, { icon: Mail, size: 14, className: css(web.btnIcon) }),
            'Email me a sign-in link',
          ),
        h.p
          .class(css(web.legal))
          .children(
            'By continuing you agree to the ',
            legal('terms of service', 'terms-of-service'),
            ' and the ',
            legal('privacy notice', 'privacy-notice'),
            '.',
          ),
      );

    const resend =
      model.cooldown > 0
        ? h.span.key('wait').class(css(web.cooldownText)).children(`Resend in ${model.cooldown} s`)
        : Button(h, {
            variant: 'link',
            onPress: Message.ResentLink(),
            className: css(web.linkBtn),
          })
            .key('resend')
            .children('Resend link');

    const sentView = h.div
      .key('sent')
      .class(css(web.col))
      .children(
        h.div.class(css(web.envelopeWrap)).children(Envelope(h)),
        title('Check your inbox', web.titleMt6, web.textCenter),
        h.p
          .class(css(web.lede, web.textCenter))
          .children(
            h.span.children(
              'We sent a sign-in link to ',
              h.strong.class(css(web.ledeStrong)).children(model.email),
              '. It works once, for 15 minutes.',
            ),
          ),
        h.div.class(css(web.methods)).children(
          Button(h, {
            variant: 'outline',
            element: h.a.attr('href', 'mailto:'),
            className: css(web.fullBtn),
          }).children(
            Icon(h, { icon: MailOpen, size: 14, className: css(web.btnIcon) }),
            'Open your mail app',
          ),
          Button(h, {
            variant: 'outline',
            onPress: Message.CopiedSubject(),
            className: css(web.fullBtn),
          })
            .onMount(magicLinkCopyText({ seq: model.copySeq, text: MAGIC_LINK_SUBJECT }))
            .children(
              Icon(h, {
                icon: model.copyLeft > 0 ? CircleCheck : Copy,
                size: 14,
                className: css(web.btnIcon),
              }),
              model.copyLeft > 0 ? 'Copied' : 'Copy the subject',
            ),
        ),
        model.notice === null
          ? ''
          : h.p.key('notice').class(css(web.notice)).attr('role', 'status').children(model.notice),
        h.div.class(css(web.sentFooter)).children(
          Button(h, {
            variant: 'link',
            onPress: Message.ChangedEmail(),
            className: css(web.linkBtn),
          }).children('Use a different email'),
          resend,
        ),
      );

    const doneView = h.div
      .key('done')
      .class(css(web.doneWrap))
      .attr('role', 'status')
      .children(
        h.span
          .class(css(web.doneBadge))
          .attr('aria-hidden', 'true')
          .children(Icon(h, { icon: CircleCheck, size: 20, className: css(web.doneIcon) })),
        title('You are signed in', web.titleMt4),
        lede(
          `Signed in with ${model.done ?? ''}. Opening today's schedule at Harbour Street.`,
          web.ledeMax,
        ),
        Button(h, {
          variant: 'outline',
          onPress: Message.Restarted(),
          className: css(web.restartBtn),
        }).children('Start again'),
      );

    const sentOrAsk = model.sent ? sentView : askForm;

    return h.section
      .class(css(web.card))
      .attr('aria-labelledby', 'magic-link-title')
      .onMount(magicLinkFocusTitle({ seq: model.focusSeq }))
      .children(model.done === null ? sentOrAsk : doneView);
  },
});

export function BlockMagicLink<M>(h: Html.H<M>, options: BlockMagicLinkOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
