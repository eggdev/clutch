import {
  BACKUP_CODES,
  CODES_TEXT,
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
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { Button } from '@repo/design-system/ui/web/button';
import { Checkbox } from '@repo/design-system/ui/web/checkbox';
import { Icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockTwoFactorSetupWeb as web } from '@repo/design-system/ui/web/internal/block-two-factor-setup.stylex';
import { IxOtpInput } from '@repo/design-system/ui/web/ix-otp-input';
import * as stylex from '@stylexjs/stylex';
import { Effect, Schema, Stream } from 'effect';
import { Component, Mount } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Check, CircleCheck, Copy, Download, Smartphone } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const FocusTitle = Mount.make(
  'TwoFactorFocusTitle',
  { args: { seq: Schema.Number } },
  (node: unknown, _args, changes) =>
    Stream.runForEach(changes, ({ seq }) =>
      Effect.sync(() => {
        if (seq === 0 || !(node instanceof HTMLElement)) {
          return;
        }
        requestAnimationFrame(() => {
          const target = node.querySelector('[data-step-title]');
          if (target instanceof HTMLElement) {
            target.focus({ preventScroll: false });
          }
        });
      }),
    ).pipe(Effect.as(Component.noop)),
);

const CopyText = Mount.make(
  'TwoFactorCopyText',
  { args: { seq: Schema.Number, text: Schema.String } },
  (_node: unknown, _args, changes) =>
    Stream.runForEach(changes, ({ seq, text }) =>
      Effect.promise(async () => {
        if (seq === 0) {
          return;
        }
        try {
          await navigator.clipboard.writeText(text);
        } catch {
          // Clipboard access can be denied in tests or restricted contexts.
        }
      }),
    ).pipe(Effect.as(Component.noop)),
);

const DownloadText = Mount.make(
  'TwoFactorDownloadText',
  { args: { seq: Schema.Number, name: Schema.String, text: Schema.String } },
  (_node: unknown, _args, changes) =>
    Stream.runForEach(changes, ({ seq, name, text }) =>
      Effect.sync(() => {
        if (seq === 0 || typeof document === 'undefined') {
          return;
        }
        const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = name;
        link.click();
        URL.revokeObjectURL(url);
      }),
    ).pipe(Effect.as(Component.noop)),
);

const Control = Html.component(blockTwoFactorSetupSpec).make({
  ...blockTwoFactorSetupState,
  view: (h, model) => {
    const { step } = model;
    const stepTitle = (text: string, extra?: stylex.StyleXStyles) =>
      h.h2
        .class(css(web.stepTitle, extra))
        .attr('data-step-title', step === 1 ? undefined : '')
        .attr('tabindex', '-1')
        .children(text);
    const lede = (text: string) => h.p.class(css(web.lede)).children(text);

    const copyButton = (
      label: string,
      copied: boolean,
      message: typeof Message.Type,
      mount: ReturnType<typeof CopyText>,
    ) =>
      Button(h, {
        variant: 'outline',
        size: 'sm',
        className: css(blockChrome.semibold),
        onPress: message,
      })
        .attr('aria-live', 'polite')
        .onMount(mount)
        .children(Icon(h, { icon: copied ? Check : Copy, size: 14 }), copied ? 'Copied' : label);

    const progress = h.ol
      .class(css(web.progressList))
      .attr('aria-label', 'Setup steps')
      .children(
        STEPS.map((label, i) => {
          const reached = i <= step;
          const done = i < step || step === 3;
          const current = i === step && step < 3;
          const activeLabel = i === step || step === 3;
          return h.li
            .key(`step-${label}`)
            .class(css(web.progressItem))
            .attr('aria-current', current ? 'step' : undefined)
            .children(
              h.span
                .class(css(web.progressTrack))
                .attr('aria-hidden', 'true')
                .children(
                  h.span.class(
                    css(web.progressFill, reached ? web.progressFillOn : web.progressFillOff),
                  ),
                ),
              h.span
                .class(css(web.stepLabel, activeLabel && web.stepLabelOn))
                .children(
                  `${i + 1}. ${label}`,
                  done ? h.span.class(css(blockChromeWeb.srOnly)).children(', done') : '',
                ),
            );
        }),
      );

    const scan = h.div
      .key('scan')
      .class(css(web.col))
      .children(
        stepTitle('Scan this code'),
        lede('Open an app that makes time-based codes and add a new account with your camera.'),
        h.div.class(css(web.scanRow)).children(
          h.div.class(css(web.qrBox)).children(
            h.svg
              .attrs({
                viewBox: `0 0 ${QR_SIZE} ${QR_SIZE}`,
                class: css(web.qrSvg),
                role: 'img',
                'aria-label':
                  'QR code for the setup key. Scan it with an authenticator app, or type the key below.',
                'shape-rendering': 'crispEdges',
              })
              .children(h.path.attrs({ d: QR_PATH, class: css(web.qrPath) })),
          ),
          h.ul.class(css(web.tipList)).children(
            SCAN_TIPS.map((text) =>
              h.li
                .key(text)
                .class(css(web.tipItem))
                .children(
                  Icon(h, { icon: Smartphone, size: 16, className: css(web.tipIcon) }),
                  text,
                ),
            ),
          ),
        ),
        h.div
          .class(css(web.keyPanel))
          .children(
            h.p.class(css(web.lede)).children('Cannot scan? Type this key into the app instead.'),
            h.div
              .class(css(web.keyRow))
              .children(
                h.code.class(css(web.secretCode)).attr('aria-label', 'Setup key').children(SECRET),
                copyButton(
                  'Copy',
                  model.keyLeft > 0,
                  Message.CopiedKey(),
                  CopyText({ seq: model.keySeq, text: SECRET.replaceAll(' ', '') }),
                ),
              ),
          ),
        Button(h, {
          className: css(web.fullButton),
          onPress: Message.Continued(),
          label: 'I added it, continue',
        }),
      );

    const confirm = h.form
      .key('confirm')
      .class(css(web.col))
      .on('submit', Message.Verified({ value: null }), { preventDefault: true })
      .children(
        stepTitle('Enter the code from the app'),
        lede('The app now shows a six-digit code for Fernhill. Type it here before it changes.'),
        h.div.class(css(web.otpWrap)).children(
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
        h.p.class(css(web.sampleHint)).children('Sample code for this demo: 482 913'),
        h.div
          .class(css(web.navRow))
          .children(
            Button(h, { variant: 'outline', onPress: Message.WentBack(), label: 'Back' }),
            Button(h, { label: 'Confirm code', onPress: Message.Verified({ value: model.code }) }),
          ),
      );

    const codes = h.div
      .key('codes')
      .class(css(web.col))
      .children(
        stepTitle('Save your backup codes'),
        lede(
          'If you lose your phone, each code signs you in once. Keep them somewhere other than the phone.',
        ),
        h.ol
          .class(css(web.codesGrid))
          .attr('aria-label', 'Backup codes')
          .children(
            BACKUP_CODES.map((code, i) =>
              h.li
                .key(code)
                .class(css(web.codeItem))
                .children(
                  h.span
                    .class(css(web.codeNum, blockChromeWeb.tabular))
                    .attr('aria-hidden', 'true')
                    .children(String(i + 1)),
                  code,
                ),
            ),
          ),
        h.div.class(css(web.codeActions)).children(
          copyButton(
            'Copy all',
            model.codesLeft > 0,
            Message.CopiedCodes(),
            CopyText({ seq: model.codesSeq, text: CODES_TEXT }),
          ),
          Button(h, {
            variant: 'outline',
            size: 'sm',
            className: css(blockChrome.semibold),
            onPress: Message.Downloaded(),
          })
            .onMount(
              DownloadText({
                seq: model.downloadSeq,
                name: 'fernhill-backup-codes.txt',
                text: CODES_TEXT,
              }),
            )
            .children(Icon(h, { icon: Download, size: 14 }), 'Download'),
        ),
        h.div.class(css(web.savedRow)).children(
          Checkbox(h, {
            key: 'two-factor-saved',
            id: 'two-factor-saved',
            checked: model.saved,
            onCheckedChange: (on) => Message.Saved({ on }),
          }),
          h.label
            .attr('for', 'two-factor-saved')
            .class(css(web.savedLabel))
            .children('I saved these codes somewhere safe'),
        ),
        h.div.class(css(web.codesNavRow)).children(
          Button(h, { variant: 'outline', onPress: Message.WentBack(), label: 'Back' }),
          Button(h, {
            disabled: !model.saved,
            onPress: Message.TurnedOn(),
            label: 'Turn on two-factor',
          }),
        ),
      );

    const done = h.div
      .key('done')
      .class(css(web.doneWrap))
      .attr('role', 'status')
      .children(
        h.span
          .class(css(web.doneBadge))
          .attr('aria-hidden', 'true')
          .children(Icon(h, { icon: CircleCheck, size: 20 })),
        stepTitle('Two-factor sign-in is on', web.doneTitle),
        h.p
          .class(css(web.doneCopy))
          .children(
            `From now on Fernhill asks for a code from your app after your password. Backup codes left: ${BACKUP_CODES.length}.`,
          ),
        Button(h, {
          variant: 'outline',
          className: css(web.doneBtn),
          onPress: Message.Restarted(),
          label: 'Start again',
        }),
      );

    const activeStep = () => {
      if (step === 0) {
        return scan;
      }
      if (step === 1) {
        return confirm;
      }
      if (step === 2) {
        return codes;
      }
      return done;
    };

    return h.section
      .class(css(blockChrome.card, web.card), h.props.className)
      .attr('aria-labelledby', 'two-factor-title')
      .onMount(FocusTitle({ seq: model.focusSeq }))
      .children(
        h.header
          .class(css(web.header))
          .children(
            h.h1
              .attr('id', 'two-factor-title')
              .class(css(blockChrome.title))
              .children('Two-factor sign-in'),
            progress,
          ),
        h.div.class(css(web.body)).children(activeStep()),
      );
  },
});

/** Guided two-factor authenticator setup: scan QR, verify 6-digit code, save backup codes. */
export function BlockTwoFactorSetup<M>(h: Html.H<M>, options: BlockTwoFactorSetupOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
