import * as Native from '@effect/ui-native/Native';
import type { BlockSeatManagerOptions } from '@repo/design-system/ui/block-seat-manager-options';
import {
  AVATAR_COLORS,
  BlockSeatManagerMessage as Message,
  DAYS_IN_PERIOD,
  DAYS_LEFT,
  MAX_SEATS,
  MEMBERS,
  PEOPLE,
  SEAT_PRICE,
  blockSeatManagerSpec,
  blockSeatManagerState,
  seatCharge,
  usd,
} from '@repo/design-system/ui/block-seat-manager-state';
import type { SeatInvite } from '@repo/design-system/ui/block-seat-manager-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { avatar } from '@repo/design-system/ui/native/avatar';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import { numberInput } from '@repo/design-system/ui/native/number-input';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { separator } from '@repo/design-system/ui/native/separator';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Mail } from 'lucide';

const sp = nativeMetrics.spacing;

const Control = Native.component({ ...blockSeatManagerSpec, reads: nativeThemeReads }).make({
  ...blockSeatManagerState,
  view: (h, model) => {
    const t = h.reads.theme;
    const chrome = blockChrome(t);
    const invited = model.invites.length;
    const used = MEMBERS + invited;
    const open = Math.max(0, model.paid - used);
    const charge = seatCharge(model.paid, model.target);
    const changed = model.target !== model.paid;
    const diff = model.target - model.paid;

    const legend = (color: string | null, label: string) =>
      h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp * 1.5 }).children(
        h.view.style({
          width: 8,
          height: 8,
          borderRadius: nativeMetrics.radiusPill,
          backgroundColor: color ?? 'transparent',
          ...(color === null ? { borderWidth: 1, borderStyle: 'solid', borderColor: t.line } : {}),
        }),
        h.text
          .style({
            fontFamily: nativeMetrics.fontFamily,
            fontSize: nativeMetrics.textCaption,
            color: t.fgMuted,
          })
          .children(label),
      );

    const inviteRow = (inv: SeatInvite) => {
      const sent = model.resent.includes(inv.id);
      return h.view
        .key(inv.id)
        .style({ flexDirection: 'row', alignItems: 'center', gap: sp * 3 })
        .children(
          h.view
            .style({
              width: 32,
              height: 32,
              borderRadius: nativeMetrics.radiusPill,
              backgroundColor: '#fb923c',
              alignItems: 'center',
              justifyContent: 'center',
            })
            .children(icon(h, { icon: Mail, size: 14, color: '#ffffff' })),
          h.view.style({ flex: 1, minWidth: 0 }).children(
            h.text
              .prop('numberOfLines', 1)
              .style({
                fontFamily: nativeMetrics.fontFamily,
                fontSize: nativeMetrics.spacing * 3.5,
                fontWeight: '500',
                color: t.fg,
              })
              .children(inv.email),
            h.text
              .style({
                fontFamily: nativeMetrics.fontFamily,
                fontSize: nativeMetrics.textCaption,
                color: t.fgMuted,
              })
              .children(`Invited by ${inv.by}, ${inv.when}`),
          ),
          button(h, {
            variant: 'ghost',
            size: 'sm',
            disabled: sent,
            label: sent ? 'Sent' : 'Resend',
            onPress: Message.Resent({ id: inv.id }),
          }).prop('accessibilityLabel', `Resend invite to ${inv.email}`),
          button(h, {
            variant: 'ghost',
            size: 'sm',
            label: 'Revoke',
            onPress: Message.Revoked({ id: inv.id }),
          }).prop('accessibilityLabel', `Revoke invite for ${inv.email}`),
        );
    };

    const chipBg = (i: number) => {
      if (i < MEMBERS) {
        return '#60a5fa';
      }
      if (i < used) {
        return '#fb923c';
      }
      return 'transparent';
    };

    return h.view.style({ ...chrome.card.view, padding: sp * 5, gap: sp * 5 }).children(
      h.view.style({ gap: sp * 2 }).children(
        h.text
          .style({
            fontFamily: nativeMetrics.fontFamily,
            fontSize: 18,
            fontWeight: '500',
            color: t.fg,
          })
          .children('Seats'),
        h.text
          .style({
            fontFamily: nativeMetrics.fontFamily,
            fontSize: nativeMetrics.spacing * 3.5,
            color: t.fgMuted,
          })
          .children(
            `Harbour Street Clinic, Practice plan, $${SEAT_PRICE} a seat a month, renews Dec 1`,
          ),
      ),
      h.view.style({ gap: sp * 3 }).children(
        h.view
          .style({ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' })
          .children(
            h.view.style({ flexDirection: 'row', alignItems: 'center' }).children(
              PEOPLE.slice(0, 5).map((p, i) =>
                h.view
                  .key(`person-${p}`)
                  .style({ marginLeft: i > 0 ? -6 : 0 })
                  .children(
                    avatar(h, {
                      key: `seat-person-${p}`,
                      view: (a) =>
                        a.root().children(
                          a
                            .fallback()
                            ?.style({
                              backgroundColor: AVATAR_COLORS[i % AVATAR_COLORS.length],
                            })
                            .children(p),
                        ),
                    }),
                  ),
              ),
              h.text
                .style({
                  marginLeft: sp * 2,
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: nativeMetrics.textCaption,
                  fontWeight: '600',
                  color: t.fg,
                })
                .children(`+${PEOPLE.length - 5}`),
            ),
            h.text
              .prop('accessibilityLiveRegion', 'polite')
              .style({
                fontFamily: nativeMetrics.fontFamily,
                fontSize: nativeMetrics.spacing * 3.5,
                color: t.fgMuted,
              })
              .children(`${used} of ${model.paid} seats used`),
          ),
        h.view
          .prop('accessibilityLabel', `${MEMBERS} members, ${invited} invited, ${open} open`)
          .style({ flexDirection: 'row', flexWrap: 'wrap', gap: sp })
          .children(
            globalThis.Array.from({ length: model.paid }, (_, i) =>
              h.view.key(`chip-${i}`).style({
                height: 24,
                width: 18,
                borderRadius: sp * 1.5,
                backgroundColor: chipBg(i),
                ...(i >= used ? { borderWidth: 1, borderStyle: 'solid', borderColor: t.line } : {}),
              }),
            ),
          ),
        h.view
          .style({ flexDirection: 'row', alignItems: 'center', gap: sp * 4 })
          .children(
            legend('#60a5fa', `${MEMBERS} members`),
            legend('#fb923c', `${invited} invited`),
            legend(null, `${open} open`),
          ),
      ),
      separator(h),
      h.view.style({ gap: sp * 4 }).children(
        h.view
          .style({ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' })
          .children(
            h.view.style({ gap: 2 }).children(
              h.text
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: nativeMetrics.spacing * 3.5,
                  fontWeight: '500',
                  color: t.fg,
                })
                .children('Seats on the plan'),
              h.text
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: nativeMetrics.textCaption,
                  color: t.fgMuted,
                })
                .children(`${model.paid} seats paid for now`),
            ),
            numberInput(h, {
              value: model.target,
              min: used,
              max: MAX_SEATS,
              variant: 'pill',
              decrementLabel: 'Fewer seats',
              incrementLabel: 'More seats',
              onChange: (seats) => Message.ChangedSeats({ seats }),
            }),
          ),
        h.view
          .style({
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
          })
          .children(
            h.view.style({ gap: 2 }).children(
              h.text
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: nativeMetrics.spacing * 3.5,
                  color: t.fgMuted,
                })
                .children('Due today'),
              h.text
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: nativeMetrics.textCaption,
                  color: t.fgMuted,
                })
                .children(`Prorated for ${DAYS_LEFT} of ${DAYS_IN_PERIOD} days`),
            ),
            rollingNumber(h, { key: 'due-today', text: usd(charge.dueToday) }),
          ),
        h.view
          .style({ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' })
          .children(
            h.text
              .style({
                fontFamily: nativeMetrics.fontFamily,
                fontSize: nativeMetrics.spacing * 3.5,
                color: t.fgMuted,
              })
              .children('From Dec 1'),
            h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 4 }).children(
              rollingNumber(h, { key: 'monthly', text: usd(charge.monthly) }),
              h.text
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: nativeMetrics.spacing * 3.5,
                  color: t.fgMuted,
                })
                .children('a month'),
            ),
          ),
        model.reviewing &&
          h.view
            .style({
              borderRadius: sp * 2,
              borderWidth: 1,
              borderStyle: 'solid',
              borderColor: t.line,
              backgroundColor: t.press,
              padding: sp * 3,
              gap: sp * 3,
            })
            .children(
              h.text
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: nativeMetrics.spacing * 3.5,
                  color: t.fg,
                })
                .children(
                  diff > 0
                    ? `Add ${diff} ${diff === 1 ? 'seat' : 'seats'} for ${usd(charge.dueToday)} today, then ${usd(charge.monthly)} a month from Dec 1.`
                    : `Remove ${-diff} ${diff === -1 ? 'seat' : 'seats'}. You keep them until Dec 1, then pay ${usd(charge.monthly)} a month.`,
                ),
              h.view
                .style({ flexDirection: 'row', justifyContent: 'flex-end', gap: sp * 2 })
                .children(
                  button(h, {
                    variant: 'ghost',
                    size: 'sm',
                    label: 'Back',
                    onPress: Message.Cancelled(),
                  }),
                  button(h, {
                    size: 'sm',
                    label: 'Confirm change',
                    onPress: Message.Confirmed(),
                  }),
                ),
            ),
        model.notice !== null &&
          h.text
            .prop('accessibilityLiveRegion', 'polite')
            .style({
              fontFamily: nativeMetrics.fontFamily,
              fontSize: nativeMetrics.textCaption,
              color: t.successFg,
            })
            .children(model.notice),
        h.view.style({ flexDirection: 'row', justifyContent: 'flex-end', gap: sp * 2 }).children(
          button(h, {
            variant: 'ghost',
            disabled: !changed,
            label: 'Reset',
            onPress: Message.Reset(),
          }),
          button(h, {
            disabled: !changed || model.reviewing,
            label: 'Review change',
            onPress: Message.Reviewed(),
          }),
        ),
      ),
      separator(h),
      h.view.style({ gap: sp * 3 }).children(
        h.text
          .style({
            fontFamily: nativeMetrics.fontFamily,
            fontSize: nativeMetrics.spacing * 3.5,
            fontWeight: '500',
            color: t.fg,
          })
          .children(`Pending invites ${invited}`),
        invited === 0
          ? h.text
              .style({
                fontFamily: nativeMetrics.fontFamily,
                fontSize: nativeMetrics.spacing * 3.5,
                color: t.fgMuted,
              })
              .children('No pending invites.')
          : h.view.style({ gap: sp * 4 }).children(model.invites.map(inviteRow)),
      ),
    );
  },
});

export function blockSeatManager<M>(h: ThemedH<M>, options: BlockSeatManagerOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
