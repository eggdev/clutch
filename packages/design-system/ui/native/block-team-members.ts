import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { hueColors } from '@repo/design-system/ui/block-colors';
import {
  ASSIGNABLE_ROLES,
  SEATS,
  TEAM,
  emailFor,
  hueAt,
  initialsOf,
} from '@repo/design-system/ui/block-team-members-data';
import type { BlockTeamMembersOptions } from '@repo/design-system/ui/block-team-members-options';
import {
  BlockTeamMembersMessage as Message,
  blockTeamMembersSpec,
  blockTeamMembersState,
  blockTeamMembersView,
} from '@repo/design-system/ui/block-team-members-state';
import { menuRadioGroup, menuRadioItem } from '@repo/design-system/ui/menu-nodes';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Button } from '@repo/design-system/ui/native/button';
import { DropdownMenu } from '@repo/design-system/ui/native/dropdown-menu';
import { Icon } from '@repo/design-system/ui/native/icon';
import { Input } from '@repo/design-system/ui/native/input';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { RollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Search, Trash2, X } from 'lucide';

const MEMBER_COLOR = nativeColor(hueColors.sky.fill);
const PENDING_COLOR = nativeColor(hueColors.violet.ink);

const Control = Native.component({ ...blockTeamMembersSpec, reads: nativeThemeReads }).make({
  ...blockTeamMembersState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const sp = nativeMetrics.spacing;
    const bodyText = { fontFamily: nativeMetrics.fontFamily, fontSize: sp * 3.5, color: theme.fg };
    const mutedText = { ...bodyText, color: theme.fgMuted };
    const subText = { ...mutedText, fontSize: sp * 3 };
    const rowPad = { paddingHorizontal: sp * 5, paddingVertical: sp * 2 };
    const { memberCount, used, free, chipInfo, validCount, over, canSend, shown } =
      blockTeamMembersView(model);

    const roleMenu = (
      key: string,
      value: string,
      onChange: (role: string) => typeof Message.Type,
    ) =>
      DropdownMenu(h, {
        key,
        trigger: { label: value, variant: 'outline' },
        nodes: [
          menuRadioGroup(
            { value, onValueChange: onChange },
            ...ASSIGNABLE_ROLES.map((role) => menuRadioItem({ value: role }, role)),
          ),
        ],
      });

    const header = h.view
      .style({
        flexDirection: 'column',
        gap: sp * 3,
        paddingHorizontal: sp * 5,
        paddingVertical: sp * 4,
        borderBottomWidth: 1,
        borderBottomColor: theme.line,
      })
      .children(
        h.view
          .style({ flexDirection: 'column', gap: sp })
          .children(
            h.text.style(chrome.title.text).children('Members'),
            h.text
              .style(chrome.subtitle.text)
              .children('Manage who works in the Harbour Street workspace.'),
          ),
        h.view.style({ flexDirection: 'column', gap: sp * 1.5 }).children(
          h.view
            .style({ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' })
            .children(
              h.text
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: sp * 3.5,
                  color: theme.fgMuted,
                })
                .children('Seats'),
              h.view.style({ flexDirection: 'row', alignItems: 'center' }).children(
                h.text
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: sp * 3.5,
                    fontWeight: '600',
                    color: theme.fg,
                  })
                  .children(RollingNumber(h, { key: 'used', text: String(used) })),
                h.text
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: sp * 3.5,
                    color: theme.fgMuted,
                  })
                  .children(` of ${SEATS} used`),
              ),
            ),
          h.view
            .prop('accessible', true)
            .prop(
              'accessibilityLabel',
              `${memberCount} members and ${model.invites.length} pending invites use ${used} of ${SEATS} seats`,
            )
            .style({
              flexDirection: 'row',
              height: sp * 1.5,
              borderRadius: nativeMetrics.radiusPill,
              overflow: 'hidden',
              backgroundColor: theme.press,
            })
            .children(
              h.view
                .key('m')
                .style({ width: `${(memberCount / SEATS) * 100}%`, backgroundColor: MEMBER_COLOR }),
              h.view.key('p').style({
                width: `${(model.invites.length / SEATS) * 100}%`,
                backgroundColor: PENDING_COLOR,
              }),
            ),
        ),
      );

    let inviteHintColor = theme.fgMuted;
    let inviteHintText =
      'Separate addresses with a comma or press Enter. Invites expire after 7 days.';
    if (over) {
      inviteHintColor = theme.errorFg;
      inviteHintText = `Only ${free} ${free === 1 ? 'seat is' : 'seats are'} free. Remove ${validCount - free} or add seats to the plan.`;
    } else if (model.notice !== null && model.chips.length === 0) {
      inviteHintColor = theme.successFg;
      inviteHintText = model.notice;
    }

    const inviteBox = h.view
      .style({
        flexDirection: 'column',
        gap: sp * 3,
        paddingHorizontal: sp * 5,
        paddingVertical: sp * 4,
        borderBottomWidth: 1,
        borderBottomColor: theme.line,
      })
      .children(
        h.text
          .style({
            fontFamily: nativeMetrics.fontFamily,
            fontSize: sp * 3.5,
            fontWeight: '500',
            color: theme.fg,
          })
          .children('Invite people'),
        h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2 }).children(
          h.view.style({ flex: 1 }).children(
            Input(h, {})
              .prop('accessibilityLabel', 'Email addresses')
              .prop('placeholder', 'name@harbourstreet.clinic')
              .value(model.text)
              .on('input', ({ value }) => Message.TypedInvite({ value }))
              .on('blur', Message.BlurredInvite()),
          ),
          roleMenu('invite-role', model.inviteRole, (role) => Message.SetInviteRole({ role })),
          Button(h, {
            label: 'Send invites',
            disabled: !canSend,
            onPress: Message.SentInvites(),
          }),
        ),
        chipInfo.length > 0
          ? h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: sp * 2 }).children(
              chipInfo.map((c, i) =>
                h.view
                  .key(`chip-${i}-${c.text}`)
                  .style({
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: sp * 1.5,
                    borderRadius: nativeMetrics.radiusPill,
                    borderWidth: 1,
                    borderColor: c.reason === null ? theme.line : theme.danger,
                    paddingVertical: sp,
                    paddingHorizontal: sp * 2,
                  })
                  .children(
                    h.text
                      .style({
                        fontFamily: nativeMetrics.fontFamily,
                        fontSize: sp * 3.5,
                        color: c.reason === null ? theme.fg : theme.errorFg,
                      })
                      .children(c.text),
                    Pressable(h, { onPress: Message.RemovedChip({ index: i }) })
                      .prop('accessible', true)
                      .prop('accessibilityRole', 'button')
                      .prop('accessibilityLabel', `Remove ${c.text}`)
                      .children(Icon(h, { icon: X, size: 12, color: theme.fgMuted })),
                  ),
              ),
            )
          : null,
        h.text
          .style({
            fontFamily: nativeMetrics.fontFamily,
            fontSize: sp * 3.5,
            color: inviteHintColor,
          })
          .children(inviteHintText),
      );

    const team = h.view
      .style({ flexDirection: 'column', gap: sp * 3, paddingVertical: sp * 4 })
      .children(
        h.view
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: sp * 3,
            paddingHorizontal: sp * 5,
          })
          .children(
            h.text
              .style({
                fontFamily: nativeMetrics.fontFamily,
                fontSize: sp * 3.5,
                fontWeight: '500',
                color: theme.fg,
              })
              .children(`Team ${memberCount}`),
            h.view
              .style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2, flex: 1 })
              .children(
                Icon(h, { icon: Search, size: 16, color: theme.fgMuted }),
                h.view.style({ flex: 1 }).children(
                  Input(h, {})
                    .prop('accessibilityLabel', 'Search members')
                    .prop('placeholder', 'Search by name or email')
                    .value(model.search)
                    .on('input', ({ value }) => Message.Searched({ value })),
                ),
              ),
          ),
        shown.length === 0
          ? h.text
              .style({
                paddingHorizontal: sp * 5,
                paddingVertical: sp * 6,
                fontFamily: nativeMetrics.fontFamily,
                fontSize: sp * 3.5,
                color: theme.fgMuted,
              })
              .children(`Nobody matches “${model.search.trim()}”.`)
          : h.view.style({ flexDirection: 'column' }).children(
              shown.map((m) => {
                const t = TEAM.find((x) => x.id === m.id);
                if (!t) {
                  return null;
                }
                const index = TEAM.indexOf(t);
                const owner = m.role === 'Owner';
                const removing = model.removing === m.id;
                return h.view
                  .key(m.id)
                  .style({ ...rowPad, flexDirection: 'row', alignItems: 'center', gap: sp * 3 })
                  .children(
                    h.view
                      .prop('accessible', false)
                      .style({
                        width: sp * 9,
                        height: sp * 9,
                        borderRadius: nativeMetrics.radiusPill,
                        backgroundColor: nativeColor(hueAt(index)),
                        alignItems: 'center',
                        justifyContent: 'center',
                      })
                      .children(
                        h.text
                          .style({
                            fontFamily: nativeMetrics.fontFamily,
                            fontSize: sp * 3.5,
                            fontWeight: '600',
                            color: '#ffffff',
                          })
                          .children(initialsOf(t.name)),
                      ),
                    h.view.style({ flex: 1, minWidth: 0 }).children(
                      h.text
                        .prop('numberOfLines', 1)
                        .style({ ...bodyText, fontWeight: '500' })
                        .children(owner ? `${t.name} (you)` : t.name),
                      h.text.prop('numberOfLines', 1).style(subText).children(emailFor(t.name)),
                    ),
                    removing
                      ? h.view
                          .style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2 })
                          .children(
                            h.text.style(mutedText).children('Removing in a moment'),
                            Button(h, {
                              variant: 'outline',
                              size: 'sm',
                              label: 'Undo',
                              onPress: Message.UndoRemove(),
                            }),
                          )
                      : h.view
                          .style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2 })
                          .children(
                            owner
                              ? h.text.style(mutedText).children('Owner')
                              : roleMenu(`role-${m.id}`, m.role, (role) =>
                                  Message.SetRole({ id: m.id, role }),
                                ),
                            Pressable(h, {
                              props: { disabled: owner },
                              onPress: Message.Removed({ id: m.id }),
                            })
                              .prop('accessible', true)
                              .prop('accessibilityRole', 'button')
                              .prop('accessibilityLabel', `Remove ${t.name}`)
                              .style({ padding: sp * 1.5, opacity: owner ? 0.4 : 1 })
                              .children(Icon(h, { icon: Trash2, size: 16, color: theme.fgMuted })),
                          ),
                  );
              }),
            ),
      );

    const pending =
      model.invites.length === 0
        ? null
        : h.view
            .style({
              flexDirection: 'column',
              gap: sp * 2,
              borderTopWidth: 1,
              borderTopColor: theme.line,
              paddingVertical: sp * 4,
            })
            .children(
              h.text
                .style({ ...bodyText, paddingHorizontal: sp * 5, fontWeight: '500' })
                .children(`Pending invites ${model.invites.length}`),
              model.invites.map((inv) =>
                h.view
                  .key(inv.id)
                  .style({ ...rowPad, flexDirection: 'row', alignItems: 'center', gap: sp * 3 })
                  .children(
                    h.view.style({ flex: 1, minWidth: 0 }).children(
                      h.text
                        .prop('numberOfLines', 1)
                        .style({ ...bodyText, fontWeight: '500' })
                        .children(inv.email),
                      h.text.style(subText).children(`${inv.role}, sent ${inv.when}`),
                    ),
                    Button(h, {
                      variant: 'ghost',
                      label: 'Resend',
                      onPress: Message.Resent({ id: inv.id }),
                    }),
                    Pressable(h, { onPress: Message.Revoked({ id: inv.id }) })
                      .prop('accessible', true)
                      .prop('accessibilityRole', 'button')
                      .prop('accessibilityLabel', `Revoke the invite to ${inv.email}`)
                      .style({ padding: sp * 1.5 })
                      .children(Icon(h, { icon: X, size: 16, color: theme.fgMuted })),
                  ),
              ),
            );

    return h.view
      .key('team-members')
      .style(chrome.card.view)
      .children(header, inviteBox, team, pending);
  },
});

/** Workspace team member management: invite chips, seat meter, role menu, search and undoable removal. */
export function BlockTeamMembers<M>(h: ThemedH<M>, options: BlockTeamMembersOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
