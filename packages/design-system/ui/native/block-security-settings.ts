import * as Native from '@effect/ui-native/Native';
import type { BlockSecuritySettingsOptions } from '@repo/design-system/ui/block-security-settings-options';
import {
  BlockSecuritySettingsMessage as Message,
  SECURITY_DEVICES,
  blockSecuritySettingsSpec,
  blockSecuritySettingsState,
} from '@repo/design-system/ui/block-security-settings-state';
import type { SecurityDevice } from '@repo/design-system/ui/block-security-settings-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { icon as uiIcon } from '@repo/design-system/ui/native/icon';
import {
  renderNativePasswordForm,
  renderNativeSecuritySetup,
} from '@repo/design-system/ui/native/internal/block-security-settings-forms';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { View } from 'effect/ui';
import { Laptop, Lock, MapPin, ShieldCheck, Smartphone, Tablet, TriangleAlert } from 'lucide';

const sp = nativeMetrics.spacing;

const deviceIcon = (d: SecurityDevice) => {
  if (d.kind === 'laptop') {
    return Laptop;
  }
  if (d.kind === 'phone') {
    return Smartphone;
  }
  return Tablet;
};

const Control = Native.component({ ...blockSecuritySettingsSpec, reads: nativeThemeReads }).make({
  ...blockSecuritySettingsState,
  view: (h, model) => {
    const t = h.reads.theme;
    const chrome = blockChrome(t);
    const present = new Set(model.devices.map((d) => d.id));
    const others = SECURITY_DEVICES.filter((d) => d.flag !== 'this' && present.has(d.id));

    const pill = (label: string, kind: 'on' | 'warn', icon?: typeof TriangleAlert) =>
      h.view
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          gap: sp,
          borderRadius: nativeMetrics.radiusPill,
          paddingHorizontal: sp * 2,
          paddingVertical: 2,
          backgroundColor: kind === 'on' ? t.successTint : t.warningTint,
        })
        .children(
          icon && uiIcon(h, { icon, size: 12, color: kind === 'on' ? t.successFg : t.warningFg }),
          h.text
            .style({
              fontFamily: nativeMetrics.fontFamily,
              fontSize: nativeMetrics.textCaption,
              fontWeight: '500',
              color: kind === 'on' ? t.successFg : t.warningFg,
            })
            .children(label),
        );

    const row = (
      icon: typeof ShieldCheck,
      title: string,
      badge: Exclude<View.Content<typeof Message.Type>, View.Text> | null,
      blurb: string,
      action: Exclude<View.Content<typeof Message.Type>, View.Text>,
    ) =>
      h.view
        .style({ flexDirection: 'row', alignItems: 'center', gap: sp * 3.5, minHeight: sp * 16 })
        .children(
          h.view
            .prop('accessible', false)
            .style({
              width: sp * 9,
              height: sp * 9,
              alignItems: 'center',
              justifyContent: 'center',
            })
            .children(uiIcon(h, { icon, size: 16, color: t.fg })),
          h.view.style({ flex: 1, minWidth: 0, gap: 2 }).children(
            h.view
              .style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2, flexWrap: 'wrap' })
              .children(
                h.text
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: sp * 3.5,
                    fontWeight: '500',
                    color: t.fg,
                  })
                  .children(title),
                badge,
              ),
            h.text
              .style({ fontFamily: nativeMetrics.fontFamily, fontSize: sp * 3.5, color: t.fgMuted })
              .children(blurb),
          ),
          action,
        );

    const twoFactorAction = () => {
      if (model.twoFactor) {
        return button(h, { variant: 'outline', label: 'Turn off', onPress: Message.TurnedOff() });
      }
      if (model.step > 0) {
        return button(h, { label: 'Close setup', onPress: Message.ClosedSetup() });
      }
      return button(h, { label: 'Enable', onPress: Message.OpenedSetup() });
    };

    const deviceFlag = (d: SecurityDevice) => {
      if (d.flag === 'this') {
        return pill('This device', 'on');
      }
      if (d.flag === 'new') {
        return pill('New location', 'warn', TriangleAlert);
      }
      return null;
    };

    const deviceRow = (d: SecurityDevice, i: number) =>
      h.view
        .key(d.id)
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          gap: sp * 3.5,
          paddingVertical: sp * 3.5,
          ...(i > 0 ? chrome.divider.view : {}),
        })
        .children(
          h.view
            .prop('accessible', false)
            .style({
              width: sp * 9,
              height: sp * 9,
              borderRadius: sp * 2,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: d.flag === 'new' ? t.warningTint : 'transparent',
            })
            .children(
              uiIcon(h, {
                icon: deviceIcon(d),
                size: 16,
                color: d.flag === 'new' ? t.warningFg : t.fg,
              }),
            ),
          h.view.style({ flex: 1, minWidth: 0, gap: 2 }).children(
            h.view
              .style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2, flexWrap: 'wrap' })
              .children(
                h.text
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: sp * 3.5,
                    fontWeight: '500',
                    color: t.fg,
                  })
                  .children(d.name),
                deviceFlag(d),
              ),
            h.view
              .style({
                flexDirection: 'row',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: sp * 2.5,
              })
              .children(
                h.text
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: nativeMetrics.textCaption,
                    color: t.fgMuted,
                  })
                  .children(d.app),
                h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp }).children(
                  uiIcon(h, { icon: MapPin, size: 12, color: t.fgMuted }),
                  h.text
                    .style({
                      fontFamily: nativeMetrics.fontFamily,
                      fontSize: nativeMetrics.textCaption,
                      color: t.fgMuted,
                    })
                    .children(d.place),
                ),
                h.text
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: nativeMetrics.textCaption,
                    color: t.fgMuted,
                  })
                  .children(d.seen),
              ),
          ),
          d.flag !== 'this' &&
            button(h, {
              variant: 'outline',
              size: 'sm',
              label: 'Revoke',
              onPress: Message.Revoked({ id: d.id }),
            }).prop('accessibilityLabel', `Revoke ${d.name}`),
        );

    return h.view.style(chrome.card.view).children(
      h.view
        .style({ ...chrome.header.view, flexDirection: 'column', alignItems: 'flex-start', gap: 2 })
        .children(
          h.text.style(chrome.title.text).children('Security for Amara Osei'),
          h.text.style(chrome.subtitle.text).children('amara@harbourstreet.clinic'),
        ),
      h.view.style({ padding: sp * 5, paddingBottom: sp * 10, gap: sp * 4 }).children(
        row(
          ShieldCheck,
          'Two-factor sign-in',
          pill(model.twoFactor ? 'On' : 'Off', model.twoFactor ? 'on' : 'warn'),
          model.twoFactor
            ? `Codes come from your ${model.method === 'app' ? 'authenticator app' : 'text message'}.`
            : 'Ask for a code as well as your password when you sign in.',
          twoFactorAction(),
        ),
        model.step > 0 && renderNativeSecuritySetup(h, model),
        row(
          Lock,
          'Password',
          null,
          `Last changed ${model.changedToday ? 'today' : 'Jul 14, 2026'}`,
          button(h, {
            variant: 'outline',
            label: model.passwordOpen ? 'Cancel' : 'Change',
            onPress: Message.TogglePassword(),
          }),
        ),
        model.passwordOpen && renderNativePasswordForm(h, model),
        h.view
          .style({
            marginTop: sp * 2,
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: sp * 3,
          })
          .children(
            h.view.style({ flex: 1, gap: 2 }).children(
              h.text
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: sp * 3.5,
                  fontWeight: '600',
                  color: t.fg,
                })
                .children('Signed-in devices'),
              h.text
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: sp * 3.5,
                  color: t.fgMuted,
                })
                .children('Sign out any device you do not recognise.'),
            ),
            button(h, {
              variant: 'ghost',
              disabled: others.length === 0,
              label: 'Sign out all others',
              onPress: Message.SignedOutOthers(),
            }),
          ),
        h.view.children(SECURITY_DEVICES.filter((d) => present.has(d.id)).map(deviceRow)),
        h.view
          .prop('accessibilityLiveRegion', 'polite')
          .style({ flexDirection: 'row', alignItems: 'center', gap: sp * 3 })
          .children(
            model.notice !== null &&
              h.text
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: sp * 3.5,
                  color: t.fgMuted,
                })
                .children(model.notice),
            model.undo.length > 0 &&
              button(h, {
                variant: 'ghost',
                size: 'sm',
                label: 'Undo',
                onPress: Message.Undone(),
              }),
          ),
      ),
    );
  },
});

export function blockSecuritySettings<M>(
  h: ThemedH<M>,
  options: BlockSecuritySettingsOptions = {},
) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
