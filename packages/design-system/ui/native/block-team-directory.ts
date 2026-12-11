import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import {
  GROUPS,
  PEOPLE,
  emailOf,
  hueAt,
  initialsOf,
} from '@repo/design-system/ui/block-team-directory-data';
import type { DirectoryPerson, Presence } from '@repo/design-system/ui/block-team-directory-data';
import type { BlockTeamDirectoryOptions } from '@repo/design-system/ui/block-team-directory-options';
import {
  BlockTeamDirectoryMessage as Message,
  blockTeamDirectorySpec,
  blockTeamDirectoryState,
  blockTeamDirectoryView,
} from '@repo/design-system/ui/block-team-directory-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Icon } from '@repo/design-system/ui/native/icon';
import { Input } from '@repo/design-system/ui/native/input';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check, Copy, Search } from 'lucide';

const Control = Native.component({ ...blockTeamDirectorySpec, reads: nativeThemeReads }).make({
  ...blockTeamDirectoryState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const sp = nativeMetrics.spacing;
    const { visible, current, countFor } = blockTeamDirectoryView(model);
    if (!current) {
      return h.view;
    }

    const presenceDot: Readonly<globalThis.Record<Presence, string>> = {
      available: theme.statusOnline,
      away: theme.statusAway,
      offline: theme.statusOffline,
    };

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
        h.text.style(chrome.title.text).children(`Directory ${PEOPLE.length} people`),
        h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2 }).children(
          Icon(h, { icon: Search, size: 16, color: theme.fgMuted }),
          h.view.style({ flex: 1 }).children(
            Input(h, {})
              .prop('accessibilityLabel', 'Search people')
              .prop('placeholder', 'Search name or role')
              .value(model.query)
              .on('input', ({ value }) => Message.Searched({ value })),
          ),
        ),
        h.view
          .prop('accessibilityRole', 'radiogroup')
          .prop('accessibilityLabel', 'Team')
          .style({ flexDirection: 'row', flexWrap: 'wrap', gap: sp * 1.5 })
          .children(
            GROUPS.map((group) => {
              const on = model.group === group;
              return Pressable(h, { onPress: Message.SetGroup({ group }) })
                .key(group)
                .prop('accessible', true)
                .prop('accessibilityRole', 'radio')
                .prop('accessibilityLabel', `${group} ${countFor(group)}`)
                .prop('accessibilityState', { checked: on })
                .style({
                  paddingHorizontal: sp * 3.5,
                  paddingVertical: sp * 1.5,
                  borderRadius: nativeMetrics.radiusPill,
                  backgroundColor: on ? theme.bg : theme.press,
                })
                .children(
                  h.text
                    .style({
                      fontFamily: nativeMetrics.fontFamily,
                      fontSize: sp * 3.5,
                      fontWeight: '500',
                      color: on ? theme.fg : theme.fgMuted,
                    })
                    .children(`${group} ${countFor(group)}`),
                );
            }),
          ),
      );

    const row = (p: DirectoryPerson) => {
      const on = p.id === current.id;
      return Pressable(h, { onPress: Message.Select({ id: p.id }) })
        .key(p.id)
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', `${p.name}, ${p.role}`)
        .prop('accessibilityState', { selected: on })
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          gap: sp * 3,
          paddingHorizontal: sp * 3,
          paddingVertical: sp * 2.5,
          borderRadius: nativeMetrics.radiusControl,
          backgroundColor: on ? theme.press : 'transparent',
        })
        .children(
          h.view
            .prop('accessible', false)
            .style({ position: 'relative' })
            .children(
              h.view
                .style({
                  width: sp * 9,
                  height: sp * 9,
                  borderRadius: nativeMetrics.radiusPill,
                  backgroundColor: nativeColor(hueAt(PEOPLE.indexOf(p))),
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
                    .children(initialsOf(p.name)),
                ),
              h.view.style({
                position: 'absolute',
                right: -2,
                bottom: -2,
                width: sp * 3,
                height: sp * 3,
                borderRadius: nativeMetrics.radiusPill,
                borderWidth: 2,
                borderColor: theme.surface,
                backgroundColor: presenceDot[p.presence],
              }),
            ),
          h.view.style({ flex: 1, minWidth: 0 }).children(
            h.text
              .prop('numberOfLines', 1)
              .style({
                fontFamily: nativeMetrics.fontFamily,
                fontSize: sp * 3.5,
                fontWeight: '500',
                color: theme.fg,
              })
              .children(p.name),
            h.text
              .prop('numberOfLines', 1)
              .style({
                fontFamily: nativeMetrics.fontFamily,
                fontSize: sp * 3,
                color: theme.fgMuted,
              })
              .children(p.role),
          ),
        );
    };

    const list = h.view
      .style({ padding: sp * 3, borderBottomWidth: 1, borderBottomColor: theme.line })
      .children(
        visible.length === 0
          ? h.text
              .style({
                paddingHorizontal: sp * 3,
                paddingVertical: sp * 6,
                fontFamily: nativeMetrics.fontFamily,
                fontSize: sp * 3.5,
                color: theme.fgMuted,
              })
              .children('Nobody matches that search in this team.')
          : visible.map(row),
      );

    const fact = (label: string, value: string) =>
      h.view
        .key(label)
        .style({ flexDirection: 'row', gap: sp * 3 })
        .children(
          h.text
            .style({
              width: sp * 24,
              fontFamily: nativeMetrics.fontFamily,
              fontSize: sp * 3.5,
              color: theme.fgMuted,
            })
            .children(label),
          h.text
            .style({
              flex: 1,
              fontFamily: nativeMetrics.fontFamily,
              fontSize: sp * 3.5,
              color: theme.fg,
            })
            .children(value),
        );

    const detail = h.view
      .prop('accessibilityLabel', `${current.name}'s profile`)
      .style({ flexDirection: 'column', gap: sp * 4, padding: sp * 5 })
      .children(
        h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp * 4 }).children(
          h.view
            .prop('accessible', false)
            .style({
              width: sp * 16,
              height: sp * 16,
              borderRadius: nativeMetrics.radiusPill,
              backgroundColor: nativeColor(hueAt(PEOPLE.indexOf(current))),
              alignItems: 'center',
              justifyContent: 'center',
            })
            .children(
              h.text
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: sp * 5,
                  fontWeight: '600',
                  color: '#ffffff',
                })
                .children(initialsOf(current.name)),
            ),
          h.view.style({ flex: 1 }).children(
            h.text
              .style({
                fontFamily: nativeMetrics.fontFamily,
                fontSize: sp * 4.5,
                fontWeight: '600',
                color: theme.fg,
              })
              .children(current.name),
            h.text
              .style({
                fontFamily: nativeMetrics.fontFamily,
                fontSize: sp * 3.5,
                color: theme.fgMuted,
              })
              .children(current.role),
          ),
        ),
        h.text
          .style({
            paddingBottom: sp * 4,
            borderBottomWidth: 1,
            borderBottomColor: theme.line,
            fontFamily: nativeMetrics.fontFamily,
            fontSize: sp * 3.5,
            lineHeight: sp * 5,
            color: theme.fg,
          })
          .children(current.bio),
        fact('Status', current.status),
        fact('Team', current.team),
        fact('Working on', current.working),
        fact('Where', current.where),
        h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp * 3 }).children(
          h.text
            .style({
              width: sp * 24,
              fontFamily: nativeMetrics.fontFamily,
              fontSize: sp * 3.5,
              color: theme.fgMuted,
            })
            .children('Email'),
          h.text
            .prop('numberOfLines', 1)
            .style({
              flex: 1,
              fontFamily: nativeMetrics.fontFamily,
              fontSize: sp * 3.5,
              color: theme.fg,
            })
            .children(emailOf(current)),
          Pressable(h, { onPress: Message.Copy() })
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', `Copy ${current.name}'s email`)
            .style({ flexDirection: 'row', alignItems: 'center', gap: sp * 1.5, padding: sp * 1.5 })
            .children(
              Icon(h, { icon: model.copied ? Check : Copy, size: 16, color: theme.fg }),
              h.text
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: sp * 3.5,
                  fontWeight: '600',
                  color: theme.fg,
                })
                .children(model.copied ? 'Copied' : 'Copy'),
            ),
        ),
      );

    return h.view.key('team-directory').style(chrome.card.view).children(header, list, detail);
  },
});

/** Searchable team directory with group filter tabs, selectable people list, and profile detail pane. */
export function BlockTeamDirectory<M>(h: ThemedH<M>, options: BlockTeamDirectoryOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
