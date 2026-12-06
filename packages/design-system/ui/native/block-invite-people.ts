import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import {
  ASSIGNABLE_ROLES,
  COLLEAGUES,
  SEATS,
  TEAM_AVATARS,
  avatarFillAt,
  initialsOf,
} from '@repo/design-system/ui/block-invite-people-data';
import type { SuggestionRow } from '@repo/design-system/ui/block-invite-people-data';
import type { BlockInvitePeopleOptions } from '@repo/design-system/ui/block-invite-people-options';
import {
  BlockInvitePeopleMessage as Message,
  blockInvitePeopleSpec,
  blockInvitePeopleState,
  blockInvitePeopleView,
} from '@repo/design-system/ui/block-invite-people-state';
import { menuRadioGroup, menuRadioItem } from '@repo/design-system/ui/menu-nodes';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Button } from '@repo/design-system/ui/native/button';
import { DropdownMenu } from '@repo/design-system/ui/native/dropdown-menu';
import { Icon } from '@repo/design-system/ui/native/icon';
import { Input } from '@repo/design-system/ui/native/input';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import {
  renderNativeInviteHeader,
  renderNativeInvitePendingSection,
} from '@repo/design-system/ui/native/internal/block-invite-people-parts';
import { RollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { TriangleAlert, UserPlus, X } from 'lucide';

const BAR_COLORS = {
  members: '#60a5fa',
  pending: '#c4b5fd',
  added: '#4ade80',
} as const;

const Control = Native.component({ ...blockInvitePeopleSpec, reads: nativeThemeReads }).make({
  ...blockInvitePeopleState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const { pendingCount, chipInfo, newCount, total, over, denominator, rows, listOpen } =
      blockInvitePeopleView(model);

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

    const header = renderNativeInviteHeader(h, model.members, TEAM_AVATARS, initialsOf);

    const suggestionRow = (r: SuggestionRow) => {
      const disabled = r.reason !== null;
      const index = COLLEAGUES.indexOf(r.c);
      return Pressable(h, {
        onPress: disabled ? undefined : Message.Picked({ id: r.c.id }),
        props: { pressedStyle: { opacity: disabled ? 0.5 : 0.75 } },
      })
        .key(r.c.id)
        .prop('accessible', true)
        .prop('accessibilityLabel', `${r.c.name}, ${r.reason ?? r.c.detail}`)
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          borderRadius: 6,
          paddingHorizontal: 8,
          paddingVertical: 6,
          opacity: disabled ? 0.5 : 1,
        })
        .children(
          h.view
            .style({
              width: 28,
              height: 28,
              borderRadius: 14,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: nativeColor(avatarFillAt(index)),
            })
            .children(
              h.text
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: 10,
                  fontWeight: '600',
                  color: '#ffffff',
                })
                .children(initialsOf(r.c.name)),
            ),
          h.view
            .style({ flex: 1, minWidth: 0 })
            .children(
              h.text.style(bodyText).children(r.c.name),
              h.text.style(smallMuted).children(r.reason ?? r.c.detail),
            ),
        );
    };

    const chip = (c: { text: string; cid: string; reason: string | null }, i: number) => {
      const who = COLLEAGUES.find((x) => x.id === c.cid);
      const fillIndex = who === undefined ? i + 2 : COLLEAGUES.indexOf(who);
      return h.view
        .key(`chip-${i}-${c.text}`)
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          borderRadius: 999,
          borderWidth: 1,
          borderStyle: 'solid',
          borderColor: c.reason === null ? theme.line : theme.danger,
          paddingVertical: 4,
          paddingLeft: 6,
          paddingRight: 8,
        })
        .children(
          h.view
            .style({
              width: 20,
              height: 20,
              borderRadius: 10,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: nativeColor(avatarFillAt(fillIndex)),
            })
            .children(
              h.text
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: 9,
                  fontWeight: '600',
                  color: '#ffffff',
                })
                .children(
                  who === undefined ? (c.text[0] ?? '?').toUpperCase() : initialsOf(who.name),
                ),
            ),
          h.text
            .style({ ...bodyText, color: c.reason === null ? theme.fg : theme.danger })
            .children(c.text),
          Pressable(h, {
            onPress: Message.RemovedChip({ index: i }),
            props: { hitSlop: 6 },
          })
            .prop('accessible', true)
            .prop('accessibilityLabel', `Remove ${c.text}`)
            .children(Icon(h, { icon: X, size: 12, color: theme.fgMuted })),
        );
    };

    const field = h.view.style({ gap: 8 }).children(
      h.text.style({ ...bodyText, fontWeight: '500' }).children('Name or email'),
      Input(h, {})
        .prop('accessibilityLabel', 'Name or email')
        .prop('placeholder', 'Type a name, or paste addresses')
        .prop('value', model.text)
        .on('input', ({ value }) => Message.Typed({ value }))
        .on('focus', Message.Opened()),
      listOpen
        ? h.view
            .style({
              borderRadius: 8,
              borderWidth: 1,
              borderStyle: 'solid',
              borderColor: theme.line,
              backgroundColor: theme.surfaceRaised,
              padding: 4,
            })
            .children(rows.map(suggestionRow))
        : undefined,
      chipInfo.length === 0
        ? undefined
        : h.view
            .style({ flexDirection: 'row', flexWrap: 'wrap', gap: 8 })
            .children(chipInfo.map(chip)),
      h.view
        .style({ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4 })
        .children(
          h.text.style(mutedText).children('Separate addresses with a comma or a new line.'),
          Pressable(h, { onPress: Message.PastedSample() })
            .prop('accessible', true)
            .prop('accessibilityLabel', 'Paste a sample list')
            .children(
              h.text
                .style({ ...mutedText, textDecorationLine: 'underline' })
                .children('Paste a sample list'),
            ),
        ),
    );

    const legendItem = (color: string, label: string, count: number) =>
      h.view
        .style({ flexDirection: 'row', alignItems: 'center', gap: 6 })
        .children(
          h.view.style({ width: 8, height: 8, borderRadius: 4, backgroundColor: color }),
          h.text.style(smallMuted).children(label),
          h.text
            .style({ ...smallMuted, color: theme.fg, fontWeight: '500' })
            .children(String(count)),
        );

    const plan = h.view.style({ gap: 8 }).children(
      h.view
        .style({ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' })
        .children(
          h.text.style({ ...bodyText, fontWeight: '500' }).children('Clinic plan'),
          h.view.style({ flexDirection: 'row', alignItems: 'baseline', gap: 4 }).children(
            RollingNumber(h, {
              key: 'seats',
              text: String(total),
            }).style({ ...bodyText, fontWeight: '600', color: over > 0 ? theme.danger : theme.fg }),
            h.text.style(mutedText).children(`of ${SEATS} seats`),
          ),
        ),
      h.view
        .style({
          flexDirection: 'row',
          height: 8,
          width: '100%',
          gap: 1,
          overflow: 'hidden',
          borderRadius: 999,
          backgroundColor: theme.hover,
        })
        .children(
          h.view.style({
            height: '100%',
            width: `${(model.members / denominator) * 100}%`,
            backgroundColor: BAR_COLORS.members,
          }),
          h.view.style({
            height: '100%',
            width: `${(pendingCount / denominator) * 100}%`,
            backgroundColor: BAR_COLORS.pending,
          }),
          h.view.style({
            height: '100%',
            width: `${(newCount / denominator) * 100}%`,
            backgroundColor: BAR_COLORS.added,
          }),
        ),
      h.view
        .style({ flexDirection: 'row', gap: 16 })
        .children(
          legendItem(BAR_COLORS.members, 'Members', model.members),
          legendItem(BAR_COLORS.pending, 'Pending', pendingCount),
          legendItem(BAR_COLORS.added, 'New', newCount),
        ),
      over > 0
        ? h.view
            .style({ flexDirection: 'row', alignItems: 'center', gap: 6 })
            .children(
              Icon(h, { icon: TriangleAlert, size: 16, color: theme.danger }),
              h.text
                .style({ ...bodyText, color: theme.danger, flexShrink: 1 })
                .children(
                  `${over} over the plan. Remove ${over === 1 ? 'one person' : `${over} people`} or add seats.`,
                ),
            )
        : undefined,
    );

    const controls = h.view
      .style({
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
      })
      .children(
        h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 8 }).children(
          h.text.style(mutedText).children('Invite as'),
          DropdownMenu(h, {
            key: 'invite-role',
            trigger: { label: model.role, variant: 'ghost' },
            nodes: [
              menuRadioGroup(
                { value: model.role, onValueChange: (role) => Message.SetRole({ role }) },
                ...ASSIGNABLE_ROLES.map((role) => menuRadioItem({ value: role }, role)),
              ),
            ],
          }),
        ),
        h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 8 }).children(
          Button(h, {
            variant: 'outline',
            disabled: newCount === 0,
            onPress: Message.Reset(),
            label: 'Reset',
          }),
          Button(h, {
            disabled: newCount === 0,
            onPress: Message.Sent(),
            label:
              newCount === 0
                ? 'Send invites'
                : `Send ${newCount} ${newCount === 1 ? 'invite' : 'invites'}`,
          }).children(
            h.view
              .style({ flexDirection: 'row', alignItems: 'center', gap: 6 })
              .children(
                Icon(h, { icon: UserPlus, size: 16, color: theme.onAccent }),
                h.text
                  .style({ ...bodyText, fontWeight: '600', color: theme.onAccent })
                  .children(
                    newCount === 0
                      ? 'Send invites'
                      : `Send ${newCount} ${newCount === 1 ? 'invite' : 'invites'}`,
                  ),
              ),
          ),
        ),
      );

    return h.view
      .style(chrome.card.view)
      .children(
        header,
        h.view
          .style({ paddingHorizontal: 20, paddingVertical: 16, gap: 20 })
          .children(field, plan, controls),
        renderNativeInvitePendingSection(h, model.invites),
        model.notice === ''
          ? undefined
          : h.text
              .style({ ...mutedText, paddingHorizontal: 20, paddingBottom: 16 })
              .children(model.notice),
      );
  },
});

/**
 * Invite colleagues to a workspace: suggestion list, address chips,
 * seat-capacity meter, role selector and pending-invite management.
 */
export function BlockInvitePeople<M>(h: ThemedH<M>, options: BlockInvitePeopleOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
