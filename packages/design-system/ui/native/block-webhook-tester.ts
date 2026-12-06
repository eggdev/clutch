import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import {
  EVENTS,
  TESTER_MASKED,
  TESTER_SECRET,
} from '@repo/design-system/ui/block-webhook-tester-data';
import type { BlockWebhookTesterOptions } from '@repo/design-system/ui/block-webhook-tester-options';
import {
  BlockWebhookTesterMessage as Message,
  blockWebhookTesterSpec,
  blockWebhookTesterState,
  blockWebhookTesterView,
} from '@repo/design-system/ui/block-webhook-tester-state';
import { CopyButton } from '@repo/design-system/ui/native/copy-button';
import { Icon } from '@repo/design-system/ui/native/icon';
import { Input } from '@repo/design-system/ui/native/input';
import {
  renderTesterDeliveries,
  renderTesterResult,
} from '@repo/design-system/ui/native/internal/block-webhook-tester-sections';
import { Select } from '@repo/design-system/ui/native/select';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import {
  blockWebhookTester,
  blockWebhookTesterNative,
} from '@repo/design-system/ui/native/styles/block-webhook-tester';
import { Textarea } from '@repo/design-system/ui/native/textarea';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { CircleCheck, Eye, EyeOff, LoaderCircle, PenLine, Send, TriangleAlert } from 'lucide';

const Control = Native.component({ ...blockWebhookTesterSpec, reads: nativeThemeReads }).make({
  ...blockWebhookTesterState,
  view: (h, model) => {
    const { theme } = h.reads;
    const own = blockWebhookTester(theme);
    const over = blockWebhookTesterNative(theme);
    const chrome = blockChrome(theme);
    const s = {
      ...own,
      header: { ...own.header, view: { ...own.header.view, ...over.header.view } },
      step: { ...own.step, view: { ...own.step.view, ...over.step.view } },
      stepLast: { ...own.stepLast, view: { ...own.stepLast.view, ...over.stepLast.view } },
      controls: { ...own.controls, view: { ...own.controls.view, ...over.controls.view } },
      eventField: { ...own.eventField, view: { ...own.eventField.view, ...over.eventField.view } },
      secretField: {
        ...own.secretField,
        view: { ...own.secretField.view, ...over.secretField.view },
      },
      sendRow: { ...own.sendRow, view: { ...own.sendRow.view, ...over.sendRow.view } },
    };
    const {
      checked,
      endpointValid,
      busy,
      canSend,
      statusMessage,
      sendLabel,
      done1,
      done2,
      activeStep,
      responseSub,
    } = blockWebhookTesterView(model);

    const steps = [
      {
        label: 'Signed',
        sub: 'HMAC SHA-256',
        icon: PenLine,
        done: done1 || model.phase === 'sending',
      },
      { label: 'Sent', sub: 'POST', icon: Send, done: done2 },
      { label: 'Response', sub: responseSub, icon: CircleCheck, done: done2 },
    ] as const;

    const badgeColorFor = (done: boolean, active: boolean) => {
      if (done) {
        return theme.trendUp;
      }
      return active ? theme.accent : theme.fgMuted;
    };

    const sendBtnLook = {
      view: {
        ...chrome.button.view,
        ...chrome.h9.view,
        ...chrome.primary.view,
        ...(!canSend && chrome.disabled.view),
      },
      text: { ...chrome.button.text, ...chrome.semibold.text, ...chrome.primary.text },
    };

    const formatLook = {
      view: {
        ...chrome.button.view,
        ...chrome.h8.view,
        ...chrome.ghostOnFg.view,
        ...(!checked.ok && chrome.disabled.view),
      },
      text: { ...chrome.button.text, ...chrome.semibold.text, ...chrome.ghostOnFg.text },
    };

    return h.view
      .key('webhook-tester')
      .prop('accessibilityLabel', 'Webhook tester')
      .style(chrome.card.view)
      .children(
        h.view.style(s.header.view).children(
          h.view
            .style(s.headerText.view)
            .children(
              h.text
                .prop('accessibilityRole', 'header')
                .style(chrome.title.text)
                .children('Test a webhook'),
              h.text
                .style(s.subtitle.text)
                .children(
                  'Send a signed sample event to your endpoint and check that it answers 2xx.',
                ),
            ),
          h.view
            .prop('accessibilityLabel', 'Progress of the test')
            .style(s.stepper.view)
            .children(
              steps.map((step, i) => {
                const isActive = activeStep === i;
                const nextStep = steps[i + 1];
                const lineDone = nextStep !== undefined && nextStep.done;
                return h.view
                  .key(step.label)
                  .style(i === steps.length - 1 ? s.stepLast.view : s.step.view)
                  .children(
                    h.view.style(s.stepTop.view).children(
                      h.view
                        .style({
                          ...s.stepBadge.view,
                          ...(step.done && s.stepBadgeDone.view),
                          ...(!step.done && isActive && s.stepBadgeActive.view),
                        })
                        .children(
                          Icon(h, {
                            icon: isActive ? LoaderCircle : step.icon,
                            size: 12,
                            color: badgeColorFor(step.done, isActive),
                          }),
                        ),
                      i < steps.length - 1
                        ? h.view.style({ ...s.stepLine.view, ...(lineDone && s.stepLineDone.view) })
                        : null,
                    ),
                    h.text.style(s.stepLabel.text).children(step.label),
                    h.text.style(s.stepSub.text).children(step.sub),
                  );
              }),
            ),
        ),
        h.view.style(s.controls.view).children(
          h.view.style({ ...s.field.view, ...s.endpointField.view }).children(
            h.text.style(s.fieldLabel.text).children('Endpoint'),
            h.view.style(s.endpointRow.view).children(
              h.view
                .style(s.methodPill.view)
                .children(h.text.style(s.methodPill.text).children('POST')),
              Input(h)
                .prop('accessibilityLabel', 'Endpoint')
                .prop('keyboardType', 'url')
                .value(model.endpoint)
                .on('input', ({ value }: { readonly value: string }) =>
                  Message.TypedEndpoint({ value }),
                ),
            ),
          ),
          h.view.style({ ...s.field.view, ...s.eventField.view }).children(
            h.text.style(s.fieldLabel.text).children('Event'),
            Select(h, {
              key: 'webhook-tester-event',
              id: 'webhook-tester-event',
              value: model.event,
              onValueChange: (value) => Message.PickedEvent({ value }),
              items: EVENTS,
              view: (sel) => [
                sel.trigger({ attrs: { 'aria-label': 'Event' } }, sel.value()),
                sel.content({}, ...EVENTS.map((e) => sel.item({ value: e.value }))),
              ],
            }),
          ),
          h.view.style({ ...s.field.view, ...s.secretField.view }).children(
            h.text.style(s.fieldLabel.text).children('Signing secret'),
            h.view.style(s.secretBox.view).children(
              h.text
                .prop('numberOfLines', 1)
                .style(s.secretText.text)
                .children(model.secretShown ? TESTER_SECRET : TESTER_MASKED),
              Pressable(h, {
                onPress: Message.ToggledSecret(),
                props: { hitSlop: 8, pressedStyle: { opacity: 0.7 } },
              })
                .prop('accessible', true)
                .prop('accessibilityRole', 'button')
                .prop(
                  'accessibilityLabel',
                  model.secretShown ? 'Hide signing secret' : 'Show signing secret',
                )
                .prop('accessibilityState', { selected: model.secretShown })
                .style({ ...chrome.button.view, ...s.iconBtn.view })
                .children(
                  Icon(h, { icon: model.secretShown ? EyeOff : Eye, size: 14, color: theme.fg }),
                ),
              CopyButton(h, {
                key: 'webhook-tester-copy-secret',
                value: TESTER_SECRET,
                label: 'Copy signing secret',
              }),
            ),
          ),
        ),
        h.view.style(s.editorSection.view).children(
          Textarea(h)
            .prop('accessibilityLabel', 'Test payload, JSON')
            .style({ ...s.textarea.text, minHeight: 200 })
            .value(model.text)
            .on('input', ({ value }: { readonly value: string }) =>
              Message.TypedPayload({ value }),
            ),
          h.view.style(s.statusBar.view).children(
            h.view.style(s.statusRow.view).children(
              Icon(h, {
                icon: checked.ok && endpointValid ? CircleCheck : TriangleAlert,
                size: 14,
                color: checked.ok && endpointValid ? theme.trendUp : theme.errorFg,
              }),
              h.text
                .prop('numberOfLines', 1)
                .style(checked.ok && endpointValid ? s.statusOk.text : s.statusErr.text)
                .children(statusMessage),
            ),
            (checked.ok
              ? Pressable(h, {
                  onPress: Message.Formatted(),
                  props: { pressedStyle: { opacity: 0.7 } },
                })
              : h.view
            )
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', 'Format')
              .prop('accessibilityState', { disabled: !checked.ok })
              .style(formatLook.view)
              .children(h.text.style(formatLook.text).children('Format')),
          ),
        ),
        h.view.style(s.sendRow.view).children(
          (canSend
            ? Pressable(h, {
                onPress: Message.SendPressed(),
                props: { pressedStyle: { opacity: 0.85 } },
              })
            : h.view
          )
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', sendLabel)
            .prop('accessibilityState', { disabled: !canSend, busy })
            .style(sendBtnLook.view)
            .children(
              Icon(h, { icon: busy ? LoaderCircle : Send, size: 14, color: theme.onAccent }),
              h.text.style(sendBtnLook.text).children(sendLabel),
            ),
        ),
        renderTesterResult(h, model),
        renderTesterDeliveries(h, model),
      );
  },
});

/**
 * Webhook tester: edit a JSON test payload, sign it with HMAC-SHA-256, send it
 * to a simulated endpoint, inspect response body/headers/request and retry failures.
 */
export function BlockWebhookTester<M>(h: ThemedH<M>, options: BlockWebhookTesterOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
