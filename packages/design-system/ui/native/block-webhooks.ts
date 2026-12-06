import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { failing, totals } from '@repo/design-system/ui/block-webhooks-data';
import type { Endpoint } from '@repo/design-system/ui/block-webhooks-data';
import type { BlockWebhooksOptions } from '@repo/design-system/ui/block-webhooks-options';
import {
  BlockWebhooksMessage as Message,
  blockWebhooksSpec,
  blockWebhooksState,
  blockWebhooksView,
} from '@repo/design-system/ui/block-webhooks-state';
import { Icon } from '@repo/design-system/ui/native/icon';
import { Input } from '@repo/design-system/ui/native/input';
import {
  pillLook,
  renderEndpointDetail,
} from '@repo/design-system/ui/native/internal/block-webhooks-detail';
import type { PillTone } from '@repo/design-system/ui/native/internal/block-webhooks-detail';
import { RollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import {
  blockWebhooks,
  blockWebhooksNative,
} from '@repo/design-system/ui/native/styles/block-webhooks';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { CircleCheck, Plus, TriangleAlert } from 'lucide';

const endpointTone = (rate: number | null, bad: number): { tone: PillTone; label: string } => {
  if (rate === null) {
    return { tone: 'neutral', label: 'Waiting' };
  }
  if (bad > 0) {
    return { tone: 'warning', label: `${bad} failing` };
  }
  return { tone: 'success', label: 'Healthy' };
};

const Control = Native.component({ ...blockWebhooksSpec, reads: nativeThemeReads }).make({
  ...blockWebhooksState,
  view: (h, model) => {
    const { theme } = h.reads;
    const own = blockWebhooks(theme);
    const over = blockWebhooksNative(theme);
    const chrome = blockChrome(theme);
    const s = {
      ...own,
      header: { ...own.header, view: { ...own.header.view, ...over.header.view } },
      addForm: { ...own.addForm, view: { ...own.addForm.view, ...over.addForm.view } },
      nameCol: { ...own.nameCol, view: { ...own.nameCol.view, ...over.nameCol.view } },
      addActions: { ...own.addActions, view: { ...own.addActions.view, ...over.addActions.view } },
    };
    const { endpoint: ep, summary } = blockWebhooksView(model);

    const addForm = h.view
      .key('add-form')
      .style(s.addForm.view)
      .children(
        h.view.style(s.nameCol.view).children(
          h.text.style(s.fieldLabel.text).children('Name'),
          Input(h)
            .prop('accessibilityLabel', 'Name')
            .prop('placeholder', 'Room display')
            .value(model.addName)
            .on('input', ({ value }: { readonly value: string }) => Message.TypedName({ value })),
        ),
        h.view.style(s.urlCol.view).children(
          h.text.style(s.fieldLabel.text).children('Endpoint address'),
          Input(h)
            .prop('accessibilityLabel', 'Endpoint address')
            .prop('keyboardType', 'url')
            .value(model.addUrl)
            .on('input', ({ value }: { readonly value: string }) => Message.TypedUrl({ value })),
          model.addError === ''
            ? null
            : h.text
                .prop('accessibilityLiveRegion', 'assertive')
                .style(s.errorText.text)
                .children(model.addError),
        ),
        h.view.style(s.addActions.view).children(
          Pressable(h, {
            onPress: Message.ClosedAdd(),
            props: { pressedStyle: { opacity: 0.7 } },
          })
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', 'Cancel')
            .style({ ...chrome.button.view, ...chrome.h9.view, ...chrome.ghostOnFg.view })
            .children(
              h.text
                .style({ ...chrome.button.text, ...chrome.semibold.text, ...chrome.ghostOnFg.text })
                .children('Cancel'),
            ),
          Pressable(h, {
            onPress: Message.SubmittedAdd(),
            props: { pressedStyle: { opacity: 0.85 } },
          })
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', 'Add')
            .style({ ...chrome.button.view, ...chrome.h9.view, ...chrome.primary.view })
            .children(
              h.text
                .style({ ...chrome.button.text, ...chrome.semibold.text, ...chrome.primary.text })
                .children('Add'),
            ),
        ),
      );

    const endpointRow = (e: Endpoint) => {
      const t = totals(e);
      const bad = failing(e);
      const on = e.id === ep?.id;
      const status = endpointTone(t.rate, bad);
      const look = pillLook(theme, status.tone);
      return Pressable(h, {
        onPress: Message.SelectedEndpoint({ id: e.id }),
        props: { pressedStyle: { opacity: 0.85 } },
      })
        .key(e.id)
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', `${e.name}, ${status.label}`)
        .prop('accessibilityState', { selected: on })
        .style({ ...s.endpointRow.view, ...(on && s.endpointRowOn.view) })
        .children(
          h.view
            .style(s.endpointInfo.view)
            .children(
              h.text.style(s.endpointName.text).children(e.name),
              h.text.prop('numberOfLines', 1).style(s.endpointUrl.text).children(e.url),
            ),
          h.view.style(s.endpointRight.view).children(
            t.rate === null
              ? h.text.style({ ...s.rateText.text, ...s.rateMuted.text }).children('No posts yet')
              : h.text
                  .style(s.rateText.text)
                  .children(
                    RollingNumber(h, { key: `rate-${e.id}`, text: `${t.rate.toFixed(1)}%` }),
                  ),
            h.view.style({ ...s.pill.view, ...look.view }).children(
              t.rate === null
                ? null
                : Icon(h, {
                    icon: bad > 0 ? TriangleAlert : CircleCheck,
                    size: 12,
                    color: look.text.color ?? theme.fg,
                  }),
              h.text.style({ ...s.pill.text, ...look.text }).children(status.label),
            ),
          ),
        );
    };

    const addBtnView = {
      ...chrome.button.view,
      ...chrome.h9.view,
      ...chrome.outline.view,
      ...(model.adding && chrome.disabled.view),
    };
    const addBtnText = { ...chrome.button.text, ...chrome.semibold.text, ...chrome.outline.text };

    return h.view
      .key('webhooks')
      .prop('accessibilityLabel', 'Webhooks')
      .style(chrome.card.view)
      .children(
        h.view.style(s.header.view).children(
          h.view
            .style(s.headerText.view)
            .children(
              h.text
                .prop('accessibilityRole', 'header')
                .style(chrome.title.text)
                .children('Webhooks'),
              h.text
                .style(s.desc.text)
                .children(
                  'Fernhill signs every post with the endpoint secret. A failed post is retried 3 times over the next hour, or you can retry it now.',
                ),
              h.text
                .prop('accessibilityLiveRegion', 'polite')
                .style(s.summary.text)
                .children(summary),
            ),
          (model.adding
            ? h.view
            : Pressable(h, {
                onPress: Message.OpenedAdd(),
                props: { pressedStyle: { opacity: 0.85 } },
              })
          )
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', 'Add endpoint')
            .prop('accessibilityState', { disabled: model.adding })
            .style(addBtnView)
            .children(
              Icon(h, { icon: Plus, size: 14, color: theme.fg }),
              h.text.style(addBtnText).children('Add endpoint'),
            ),
        ),
        model.adding ? addForm : null,
        h.view
          .prop('accessibilityLabel', 'Endpoints')
          .style(s.endpointList.view)
          .children(model.endpoints.map(endpointRow)),
        ep === undefined ? null : renderEndpointDetail(h, model, ep),
      );
  },
});

/**
 * Webhooks monitor: endpoint health, 24-hour delivery bar chart, delivery
 * history, HMAC-SHA-256 signed headers/payload inspection and manual retries.
 */
export function BlockWebhooks<M>(h: ThemedH<M>, options: BlockWebhooksOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
