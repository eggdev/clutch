import { Pressable } from '@effect/ui-native/kit';
import { hueColors, withAlpha } from '@repo/design-system/ui/block-colors';
import {
  PROFILE_ACTIVITY,
  PROFILE_FIELDS,
  PROFILE_PROJECTS,
} from '@repo/design-system/ui/block-profile-page-data';
import { BlockProfilePageMessage as Message } from '@repo/design-system/ui/block-profile-page-state';
import type { BlockProfilePageModel } from '@repo/design-system/ui/block-profile-page-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import type { NativePalette } from '@repo/design-system/ui/native-tokens';
import { Button } from '@repo/design-system/ui/native/button';
import { Icon } from '@repo/design-system/ui/native/icon';
import { Input } from '@repo/design-system/ui/native/input';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { chartPath, chartSurface } from '@repo/design-system/ui/native/internal/chart-svg';
import { Label } from '@repo/design-system/ui/native/label';
import { RollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { Sheet, SheetFooter, SheetHeader } from '@repo/design-system/ui/native/sheet';
import { Textarea } from '@repo/design-system/ui/native/textarea';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Pencil, Star } from 'lucide';

export type ProfileMessage = typeof Message.Type;

export function nativeProfileBanner<M>(h: ThemedH<M>) {
  return h.view
    .prop('accessible', false)
    .style({
      width: '100%',
      height: 112,
      overflow: 'hidden',
      backgroundColor: nativeColor(withAlpha(hueColors.sky.fill, 0.2)),
    })
    .children(
      chartSurface
        .prop('vbWidth', 640)
        .prop('vbHeight', 160)
        .prop('bbWidth', 640)
        .prop('bbHeight', 160)
        .style({ width: '100%', height: 112 })
        .children(
          chartPath
            .prop('d', 'M436 70A34 34 0 1 0 504 70A34 34 0 1 0 436 70Z')
            .prop('fill', nativeColor(withAlpha(hueColors.orange.fill, 0.72))),
          chartPath
            .prop('d', 'M0 110C90 70 180 80 270 105S450 140 640 95V160H0Z')
            .prop('fill', nativeColor(withAlpha(hueColors.violet.fill, 0.45))),
          chartPath
            .prop('d', 'M0 130C120 100 230 115 330 132S520 150 640 120V160H0Z')
            .prop('fill', nativeColor(withAlpha(hueColors.green.fill, 0.6))),
        ),
    );
}

export function nativeActivityList<M>(h: ThemedH<M>, theme: NativePalette) {
  const sp = nativeMetrics.spacing;
  return h.view.style({ flexDirection: 'column', gap: sp * 4, paddingVertical: sp * 4 }).children(
    PROFILE_ACTIVITY.map((a) =>
      h.view
        .key(a.text)
        .style({ flexDirection: 'row', alignItems: 'flex-start', gap: sp * 3 })
        .children(
          h.view.style({
            marginTop: 6,
            width: sp * 2,
            height: sp * 2,
            borderRadius: nativeMetrics.radiusPill,
            backgroundColor: nativeColor(a.color),
          }),
          h.view.style({ flex: 1, flexDirection: 'column', gap: 2 }).children(
            h.text
              .style({
                fontFamily: nativeMetrics.fontFamily,
                fontSize: nativeMetrics.textLabel,
                color: theme.fg,
              })
              .children(a.text),
            h.text
              .style({
                fontFamily: nativeMetrics.fontFamily,
                fontSize: nativeMetrics.textCaption,
                color: theme.fgMuted,
              })
              .children(a.when),
          ),
        ),
    ),
  );
}

export function nativeProjectsList(
  h: ThemedH<ProfileMessage>,
  theme: NativePalette,
  starred: ReadonlyArray<string>,
) {
  const sp = nativeMetrics.spacing;
  return h.view.style({ flexDirection: 'column', gap: sp * 3, paddingTop: sp * 4 }).children(
    PROFILE_PROJECTS.map((p) => {
      const on = starred.includes(p.id);
      const count = p.stars + (on ? 1 : 0);
      return h.view
        .key(p.id)
        .style({
          flexDirection: 'column',
          gap: sp * 2,
          borderRadius: sp * 3,
          borderWidth: 1,
          borderStyle: 'solid',
          borderColor: theme.line,
          padding: sp * 4,
        })
        .children(
          h.view
            .style({
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: sp * 3,
            })
            .children(
              h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2 }).children(
                h.view.style({
                  width: sp * 2,
                  height: sp * 2,
                  borderRadius: nativeMetrics.radiusPill,
                  backgroundColor: nativeColor(p.color),
                }),
                h.text
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: nativeMetrics.textLabel,
                    fontWeight: '500',
                    color: theme.fg,
                  })
                  .children(p.title),
              ),
              Pressable(h, { onPress: Message.Starred({ id: p.id }) })
                .prop('accessible', true)
                .prop('accessibilityRole', 'button')
                .prop('accessibilityLabel', `${on ? 'Unstar' : 'Star'} ${p.title}, ${count} stars`)
                .prop('accessibilityState', { selected: on })
                .style({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  paddingHorizontal: sp * 2,
                  paddingVertical: sp,
                  borderRadius: 6,
                })
                .children(
                  Icon(h, { icon: Star, size: 16, color: on ? theme.accent : theme.fg }),
                  RollingNumber(h, { key: `star-${p.id}`, text: String(count) }),
                ),
            ),
          h.text
            .style({
              fontFamily: nativeMetrics.fontFamily,
              fontSize: nativeMetrics.textLabel,
              color: theme.fgMuted,
            })
            .children(p.text),
        );
    }),
  );
}

export function nativeEditProfileSheet(
  h: ThemedH<ProfileMessage>,
  theme: NativePalette,
  model: BlockProfilePageModel,
) {
  const sp = nativeMetrics.spacing;
  const field = (id: (typeof PROFILE_FIELDS)[number]['id'], label: string) => {
    const value = model.draft[id] ?? '';
    const bad = id === 'name' && model.invalid;
    return h.view
      .key(id)
      .style({ flexDirection: 'column', gap: 6 })
      .children(
        Label(h, {}).children(label),
        id === 'bio'
          ? Textarea(h, {})
              .prop('accessibilityLabel', label)
              .value(value)
              .on('input', ({ value: next }) => Message.Edited({ field: id, value: next }))
          : Input(h, {})
              .prop('accessibilityLabel', label)
              .value(value)
              .on('input', ({ value: next }) => Message.Edited({ field: id, value: next })),
        bad
          ? h.text
              .style({
                fontFamily: nativeMetrics.fontFamily,
                fontSize: nativeMetrics.textLabel,
                color: theme.errorFg,
              })
              .children('Your name cannot be empty.')
          : undefined,
      );
  };

  return Sheet(h, {
    key: 'profile-sheet',
    open: model.open,
    onOpenChange: (open) => Message.SetOpen({ open }),
    view: (s) =>
      h.view.children(
        s
          .trigger()
          .prop('accessibilityLabel', 'Edit profile')
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            gap: sp * 2,
            borderRadius: nativeMetrics.radiusControl,
            backgroundColor: theme.accent,
            paddingHorizontal: sp * 3.5,
            paddingVertical: sp * 2,
          })
          .children(
            Icon(h, { icon: Pencil, size: 14, color: theme.onAccent }),
            h.text
              .style({
                fontFamily: nativeMetrics.fontFamily,
                fontSize: nativeMetrics.textLabel,
                fontWeight: '600',
                color: theme.onAccent,
              })
              .children('Edit profile'),
          ),
        s.content()?.children(
          SheetHeader(h, {}).children(
            s.title().children('Edit profile'),
            s.description().children('Colleagues at every Fernhill clinic see this profile.'),
          ),
          h.view
            .style({ flexDirection: 'column', gap: sp * 4, padding: sp * 5 })
            .children(PROFILE_FIELDS.map((f) => field(f.id, f.label))),
          SheetFooter(h, {}).children(
            s
              .close()
              .prop('accessibilityLabel', 'Cancel')
              .style({
                borderRadius: nativeMetrics.radiusControl,
                borderWidth: 1,
                borderStyle: 'solid',
                borderColor: theme.line,
                paddingHorizontal: sp * 3.5,
                paddingVertical: sp * 2,
              })
              .children(
                h.text
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: nativeMetrics.textLabel,
                    fontWeight: '500',
                    color: theme.fg,
                  })
                  .children('Cancel'),
              ),
            Button(h, { onPress: Message.SavedProfile() })
              .prop('accessibilityLabel', 'Save profile')
              .children('Save profile'),
          ),
        ),
      ),
  });
}
