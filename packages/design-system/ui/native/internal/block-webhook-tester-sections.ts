import { Pressable } from '@effect/ui-native/kit';
import {
  BlockWebhookTesterMessage as Message,
  blockWebhookTesterView,
} from '@repo/design-system/ui/block-webhook-tester-state';
import type { BlockWebhookTesterModel } from '@repo/design-system/ui/block-webhook-tester-state';
import { formatClock } from '@repo/design-system/ui/block-webhooks-data';
import { CopyButton } from '@repo/design-system/ui/native/copy-button';
import { Icon } from '@repo/design-system/ui/native/icon';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import {
  blockWebhookTesterPanels,
  blockWebhookTesterPanelsNative,
} from '@repo/design-system/ui/native/styles/block-webhook-tester-panels';
import { Tabs } from '@repo/design-system/ui/native/tabs';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { CircleCheck, CircleX, LoaderCircle, RotateCw } from 'lucide';

type H = ThemedH<typeof Message.Type>;

export function renderTesterResult(h: H, model: BlockWebhookTesterModel) {
  const { theme } = h.reads;
  const p = blockWebhookTesterPanels(theme);
  const over = blockWebhookTesterPanelsNative(theme);
  const { busy, copyResultText, copyResultLabel } = blockWebhookTesterView(model);
  const { answer } = model;

  return h.view.style(p.resultSection.view).children(
    Tabs(h, {
      key: 'webhook-tester-tabs',
      variant: 'underline',
      value: model.tab,
      onValueChange: (value) => Message.PickedTab({ value }),
      tabs: ['body', 'headers', 'request'],
      view: (t) =>
        t.root().children(
          h.view.style({ ...p.resultBar.view, ...over.resultBar.view }).children(
            t
              .list()
              .children(
                t.trigger('body').children('Body'),
                t.trigger('headers').children('Headers'),
                t.trigger('request').children('Request'),
              ),
            answer === null
              ? null
              : h.view.style(p.resultMeta.view).children(
                  h.view
                    .style({
                      ...p.pill.view,
                      ...(answer.status < 300 ? p.pillSuccess.view : p.pillDanger.view),
                    })
                    .children(
                      h.text
                        .style({
                          ...p.pill.text,
                          ...(answer.status < 300 ? p.pillSuccess.text : p.pillDanger.text),
                        })
                        .children(`${answer.status} ${answer.statusText}`),
                    ),
                  h.text
                    .style(answer.verified ? p.verifiedOk.text : p.verifiedErr.text)
                    .children(answer.verified ? 'Signature verified' : 'Signature mismatch'),
                  CopyButton(h, {
                    key: 'webhook-tester-copy-result',
                    value: copyResultText,
                    label: copyResultLabel,
                  }),
                ),
          ),
          answer === null
            ? h.view
                .style(p.emptyBox.view)
                .children(
                  h.text
                    .style(p.emptyText.text)
                    .children(
                      busy
                        ? 'Waiting for the endpoint to answer.'
                        : 'Send a test event to see what the endpoint answers.',
                    ),
                )
            : h.view.style(p.panelWrap.view).children(
                t
                  .content('body')
                  ?.children(
                    h.view
                      .style(p.panel.view)
                      .children(h.text.style(p.panelCode.text).children(answer.body)),
                  ),
                t.content('headers')?.children(
                  h.view.style(p.panel.view).children(
                    answer.headers.map((x) =>
                      h.view
                        .key(x.k)
                        .style({ ...p.headerPair.view, ...over.headerPair.view })
                        .children(
                          h.text
                            .style({ ...p.headerKey.text, ...over.headerKey.view })
                            .children(x.k),
                          h.text.style(p.headerVal.text).children(x.v),
                        ),
                    ),
                  ),
                ),
                t
                  .content('request')
                  ?.children(
                    h.view
                      .style(p.panel.view)
                      .children(h.text.style(p.panelCode.text).children(answer.request)),
                  ),
              ),
        ),
    }),
  );
}

export function renderTesterDeliveries(h: H, model: BlockWebhookTesterModel) {
  const { theme } = h.reads;
  const p = blockWebhookTesterPanels(theme);
  const over = blockWebhookTesterPanelsNative(theme);
  const chrome = blockChrome(theme);
  const { failed } = blockWebhookTesterView(model);

  return h.view
    .prop('accessibilityLabel', 'Recent deliveries')
    .style(p.deliveries.view)
    .children(
      h.view
        .style(p.deliveriesHead.view)
        .children(
          h.text
            .prop('accessibilityRole', 'header')
            .style(p.deliveriesTitle.text)
            .children('Recent deliveries'),
          h.text
            .style(p.deliveryMeta.text)
            .children(failed === 0 ? 'All delivered' : `${failed} failed`),
        ),
      h.view.style(p.deliveriesList.view).children(
        model.deliveries.map((d) => {
          const ok = d.status < 300;
          const pillStyle = ok ? p.pillSuccess : p.pillDanger;
          return h.view
            .key(d.id)
            .style({ ...p.deliveryRow.view, ...over.deliveryRow.view })
            .children(
              h.view.style({ ...p.pill.view, ...pillStyle.view }).children(
                Icon(h, {
                  icon: ok ? CircleCheck : CircleX,
                  size: 12,
                  color: pillStyle.text.color ?? theme.fg,
                }),
                h.text.style({ ...p.pill.text, ...pillStyle.text }).children(String(d.status)),
              ),
              h.text.prop('numberOfLines', 1).style(p.deliveryEvent.text).children(d.event),
              h.text
                .style({ ...p.deliveryMeta.text, fontVariant: ['tabular-nums'] })
                .children(formatClock(d.at, true)),
              h.text
                .style({ ...p.deliveryMeta.text, fontVariant: ['tabular-nums'] })
                .children(`${d.ms} ms`),
              ok
                ? null
                : (d.retrying
                    ? h.view
                    : Pressable(h, {
                        onPress: Message.Retried({ id: d.id }),
                        props: { pressedStyle: { opacity: 0.7 } },
                      })
                  )
                    .prop('accessible', true)
                    .prop('accessibilityRole', 'button')
                    .prop(
                      'accessibilityLabel',
                      d.retrying
                        ? `Retrying ${d.event}`
                        : `Retry ${d.event} from ${formatClock(d.at, true)}`,
                    )
                    .prop('accessibilityState', { disabled: d.retrying, busy: d.retrying })
                    .style({
                      ...chrome.button.view,
                      ...chrome.h8.view,
                      ...chrome.ghostOnFg.view,
                      ...(d.retrying && chrome.disabled.view),
                    })
                    .children(
                      Icon(h, {
                        icon: d.retrying ? LoaderCircle : RotateCw,
                        size: 14,
                        color: theme.fg,
                      }),
                      h.text
                        .style({
                          ...chrome.button.text,
                          ...chrome.semibold.text,
                          ...chrome.ghostOnFg.text,
                        })
                        .children(d.retrying ? 'Retrying' : 'Retry'),
                    ),
            );
        }),
      ),
    );
}
