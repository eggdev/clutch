import { Pressable } from '@effect/ui-native/kit';
import { statusLabel } from '@repo/design-system/ui/block-colors';
import type { Status } from '@repo/design-system/ui/block-colors';
import {
  STATUS_INK,
  clockAdd,
  incidentDateText,
  serviceByIndex,
} from '@repo/design-system/ui/block-uptime-status-data';
import type { UptimeIncident } from '@repo/design-system/ui/block-uptime-status-data';
import { BlockUptimeStatusMessage as Message } from '@repo/design-system/ui/block-uptime-status-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ArrowLeft, CircleCheck, CircleX, TriangleAlert } from 'lucide';

const STATUS_ICONS = { good: CircleCheck, watch: TriangleAlert, risk: CircleX } as const;

export function nativeStatusMark<M>(h: ThemedH<M>, status: Status, size: number) {
  return Icon(h, { icon: STATUS_ICONS[status], size, color: nativeColor(STATUS_INK[status]) });
}

type H = ThemedH<typeof Message.Type>;

export function renderNativeIncidentsPane(
  h: H,
  args: {
    readonly listed: ReadonlyArray<UptimeIncident>;
    readonly opened: UptimeIncident | undefined;
    readonly selected: number;
  },
) {
  const { theme } = h.reads;
  const chrome = blockChrome(theme);
  const { listed, opened, selected } = args;
  const bodyText = {
    fontFamily: nativeMetrics.fontFamily,
    fontSize: 14,
    lineHeight: 20,
    color: theme.fg,
  };
  const mutedText = { ...bodyText, color: theme.fgMuted };
  const smallMuted = {
    fontFamily: nativeMetrics.fontFamily,
    fontSize: 12,
    lineHeight: 16,
    color: theme.fgMuted,
  };

  const listRow = (inc: UptimeIncident) =>
    Pressable(h, {
      onPress: Message.OpenedIncident({ id: inc.id }),
      props: { pressedStyle: { opacity: 0.85 } },
    })
      .key(`inc-${inc.id}`)
      .prop('accessible', true)
      .prop('accessibilityRole', 'button')
      .prop(
        'accessibilityLabel',
        `${inc.title}, ${incidentDateText(inc)}, ${serviceByIndex(inc.service).name}, ${statusLabel[inc.status]}, ${inc.minutes} min`,
      )
      .style({
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        gap: 12,
        paddingVertical: 10,
      })
      .children(
        h.view.style({ flex: 1, minWidth: 0 }).children(
          h.text
            .prop('numberOfLines', 1)
            .style({ ...bodyText, fontWeight: '500' })
            .children(inc.title),
          h.text
            .style(smallMuted)
            .children(`${incidentDateText(inc)}, ${serviceByIndex(inc.service).name}`),
        ),
        h.view
          .style({ alignItems: 'flex-end' })
          .children(
            h.view
              .style({ flexDirection: 'row', alignItems: 'center', gap: 6 })
              .children(
                nativeStatusMark(h, inc.status, 14),
                h.text.style(bodyText).children(statusLabel[inc.status]),
              ),
            h.text.style(smallMuted).children(`${inc.minutes} min`),
          ),
      );

  const detailRow = (label: string, value: string) =>
    h.view
      .key(`detail-${label}`)
      .style({
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingVertical: 8,
        borderBottomWidth: 1,
        borderColor: theme.line,
      })
      .children(
        h.text.style(mutedText).children(label),
        h.text.style({ ...bodyText, fontVariant: ['tabular-nums'] }).children(value),
      );

  return h.view
    .style({ padding: 20, gap: 10, borderTopWidth: 1, borderColor: theme.line })
    .children(
      opened === undefined
        ? h.view
            .key('list')
            .children(
              h.text.style({ ...bodyText, fontWeight: '500' }).children('Incidents'),
              ...listed.map(listRow),
            )
        : h.view
            .key('detail')
            .style({ gap: 10 })
            .children(
              Pressable(h, {
                onPress: Message.ClosedIncident(),
                props: { pressedStyle: { opacity: 0.85 } },
              })
                .prop('accessible', true)
                .prop('accessibilityRole', 'button')
                .prop('accessibilityLabel', 'All incidents')
                .style({
                  ...chrome.button.view,
                  ...chrome.h8.view,
                  ...chrome.outline.view,
                  alignSelf: 'flex-start',
                })
                .children(
                  Icon(h, { icon: ArrowLeft, size: 16, color: theme.fg }),
                  h.text
                    .style({ ...chrome.button.text, ...chrome.outline.text })
                    .children('All incidents'),
                ),
              h.view
                .style({ flexDirection: 'row', alignItems: 'center', gap: 8 })
                .children(
                  nativeStatusMark(h, opened.status, 16),
                  h.text.style({ ...bodyText, fontWeight: '500' }).children(opened.title),
                ),
              h.text.style(mutedText).children(opened.effect),
              h.view
                .style({ borderTopWidth: 1, borderColor: theme.line })
                .children(
                  detailRow('Service', serviceByIndex(opened.service).name),
                  detailRow('Date', incidentDateText(opened)),
                  detailRow('Started', opened.started),
                  detailRow(
                    'Resolved',
                    opened.day < 0
                      ? 'Not resolved (simulation)'
                      : clockAdd(opened.started, opened.minutes),
                  ),
                  detailRow('Length', `${opened.minutes} min`),
                  detailRow('Status', statusLabel[opened.status]),
                ),
              opened.service === selected
                ? undefined
                : Pressable(h, {
                    onPress: Message.ShownInChart({ index: opened.service }),
                    props: { pressedStyle: { opacity: 0.85 } },
                  })
                    .prop('accessible', true)
                    .prop('accessibilityRole', 'button')
                    .prop(
                      'accessibilityLabel',
                      `Show ${serviceByIndex(opened.service).name} in the chart`,
                    )
                    .style({
                      ...chrome.button.view,
                      ...chrome.h8.view,
                      ...chrome.ghost.view,
                      alignSelf: 'flex-start',
                    })
                    .children(
                      h.text
                        .style({ ...bodyText, fontWeight: '500' })
                        .children(`Show ${serviceByIndex(opened.service).name} in the chart`),
                    ),
            ),
    );
}
