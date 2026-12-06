import { Pressable } from '@effect/ui-native/kit';
import type * as Native from '@effect/ui-native/Native';
import {
  LOGIN_DAYS,
  LOGIN_HOUR_LINES,
  LOGIN_SCHEDULE,
} from '@repo/design-system/ui/block-login-data';
import type {
  LoginFlagField,
  LoginFlow,
  LoginTextField,
} from '@repo/design-system/ui/block-login-data';
import { BlockLoginMessage as Message } from '@repo/design-system/ui/block-login-state';
import type { BlockLoginModel } from '@repo/design-system/ui/block-login-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import type { NativePalette } from '@repo/design-system/ui/native-tokens';
import { Icon } from '@repo/design-system/ui/native/icon';
import { Input } from '@repo/design-system/ui/native/input';
import { chartPath, chartSurface } from '@repo/design-system/ui/native/internal/chart-svg';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { CircleCheck, Eye, EyeOff, Sprout } from 'lucide';
import type { IconNode } from 'lucide';

export type LoginNativeH = ThemedH<typeof Message.Type>;
export type LoginNativeContent = Native.NoTextInput<typeof Message.Type, never>;

export function loginNativeLogoTile(theme: NativePalette, h: LoginNativeH, small = false) {
  const size = small ? 28 : 36;
  return h.view
    .style({
      width: size,
      height: size,
      borderRadius: small ? 8 : 10,
      backgroundColor: theme.successFill,
      alignItems: 'center',
      justifyContent: 'center',
    })
    .children(Icon(h, { icon: Sprout, size: small ? 14 : 18, color: theme.onAccent }));
}

export function loginNativeField(
  h: LoginNativeH,
  theme: NativePalette,
  opts: {
    readonly label: string;
    readonly note?: string | undefined;
    readonly error?: string | undefined;
    readonly hint?: string | undefined;
    readonly marginTop?: number;
  },
  control: LoginNativeContent,
) {
  const msg = opts.error ?? opts.hint;
  return h.view.style({ gap: 6, marginTop: opts.marginTop ?? 0 }).children(
    h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 4 }).children(
      h.text
        .style({
          fontFamily: nativeMetrics.fontFamily,
          fontSize: 14,
          fontWeight: '500',
          color: theme.fg,
        })
        .children(opts.label),
      opts.note === undefined
        ? null
        : h.text
            .style({
              fontFamily: nativeMetrics.fontFamily,
              fontSize: 13,
              color: theme.fgMuted,
            })
            .children(opts.note),
    ),
    control,
    h.text
      .style({
        minHeight: 16,
        fontFamily: nativeMetrics.fontFamily,
        fontSize: 12,
        lineHeight: 16,
        color: opts.error === undefined ? theme.fgMuted : theme.errorFg,
      })
      .children(msg ?? ''),
  );
}

export function loginNativeTextInput(
  h: LoginNativeH,
  field: LoginTextField,
  value: string,
  placeholder?: string,
) {
  let input = Input(h, {})
    .value(value)
    .on('input', ({ value: next }) => Message.Edited({ field, value: next }));
  if (placeholder !== undefined) {
    input = input.prop('placeholder', placeholder);
  }
  return input;
}

export function loginNativePasswordInput(
  h: LoginNativeH,
  theme: NativePalette,
  model: BlockLoginModel,
  field: 'pw' | 'suPw',
  value: string,
  shown: boolean,
  flag: LoginFlagField,
) {
  const chrome = blockChrome(theme);
  return h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 8 }).children(
    h.view.style({ flex: 1 }).children(
      Input(h, {})
        .prop('secureTextEntry', !shown)
        .value(value)
        .on('input', ({ value: next }) => Message.Edited({ field, value: next })),
    ),
    Pressable(h, {
      onPress: Message.Flagged({ field: flag, on: !shown }),
      props: { pressedStyle: { opacity: 0.85 } },
    })
      .key(`${field}-toggle-${model.layout}`)
      .prop('accessible', true)
      .prop('accessibilityRole', 'button')
      .prop('accessibilityLabel', shown ? 'Hide password' : 'Show password')
      .style({ ...chrome.button.view, ...chrome.outline.view, width: 40, height: 40 })
      .children(Icon(h, { icon: shown ? EyeOff : Eye, size: 16, color: theme.fg })),
  );
}

export function loginNativeMethodBtn(
  h: LoginNativeH,
  theme: NativePalette,
  key: string,
  label: string,
  icon: IconNode,
  onPress: typeof Message.Type,
  quiet = false,
) {
  const chrome = blockChrome(theme);
  return Pressable(h, {
    onPress,
    props: { pressedStyle: { opacity: 0.85 } },
  })
    .key(key)
    .prop('accessible', true)
    .prop('accessibilityRole', 'button')
    .prop('accessibilityLabel', label)
    .style({
      ...chrome.button.view,
      ...chrome.h9.view,
      ...(quiet ? chrome.secondary.view : chrome.outline.view),
      width: '100%',
    })
    .children(
      Icon(h, { icon, size: 14, color: quiet ? theme.fgMuted : theme.fg }),
      h.text
        .style({
          ...chrome.button.text,
          ...(quiet ? chrome.secondary.text : chrome.outline.text),
          fontWeight: quiet ? '500' : '600',
        })
        .children(label),
    );
}

export function loginNativePrimaryBtn(
  h: LoginNativeH,
  theme: NativePalette,
  key: string,
  label: string,
  onPress: typeof Message.Type,
  marginTop = 12,
  icon?: IconNode,
) {
  const chrome = blockChrome(theme);
  return Pressable(h, {
    onPress,
    props: { pressedStyle: { opacity: 0.85 } },
  })
    .key(key)
    .prop('accessible', true)
    .prop('accessibilityRole', 'button')
    .prop('accessibilityLabel', label)
    .style({
      ...chrome.button.view,
      ...chrome.h9.view,
      ...chrome.primary.view,
      width: '100%',
      marginTop,
    })
    .children(
      icon === undefined ? null : Icon(h, { icon, size: 16, color: theme.onAccent }),
      h.text.style({ ...chrome.button.text, ...chrome.primary.text }).children(label),
    );
}

export function loginNativeDoneView(
  h: LoginNativeH,
  theme: NativePalette,
  flow: LoginFlow,
  heading: string,
  text: string,
) {
  const chrome = blockChrome(theme);
  return h.view
    .key(`done-${flow}`)
    .prop('role', 'status')
    .style({ alignItems: 'center', paddingVertical: 16, gap: 8 })
    .children(
      h.view
        .style({
          width: 44,
          height: 44,
          borderRadius: 22,
          backgroundColor: theme.successTint,
          alignItems: 'center',
          justifyContent: 'center',
        })
        .children(Icon(h, { icon: CircleCheck, size: 20, color: theme.successFg })),
      h.text
        .style({
          fontFamily: nativeMetrics.fontFamily,
          fontSize: 18,
          fontWeight: '500',
          color: theme.fg,
          marginTop: 8,
          textAlign: 'center',
        })
        .children(heading),
      h.text
        .style({
          fontFamily: nativeMetrics.fontFamily,
          fontSize: 14,
          lineHeight: 20,
          color: theme.fgMuted,
          textAlign: 'center',
          maxWidth: 300,
        })
        .children(text),
      Pressable(h, {
        onPress: Message.Restarted({ flow }),
        props: { pressedStyle: { opacity: 0.85 } },
      })
        .key(`restart-${flow}`)
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', 'Start again')
        .style({ ...chrome.button.view, ...chrome.h9.view, ...chrome.outline.view, marginTop: 12 })
        .children(
          h.text.style({ ...chrome.button.text, ...chrome.outline.text }).children('Start again'),
        ),
    );
}

export function loginNativeCalendarArt(h: LoginNativeH, theme: NativePalette) {
  const toneColor = {
    blue: theme.infoFg,
    orange: theme.warningFill,
    green: theme.successFill,
    violet: theme.accent,
    pink: theme.errorFg,
  } as const;
  return h.view.style({ gap: 6, marginVertical: 12 }).children(
    h.view.style({ flexDirection: 'row', gap: 6 }).children(
      LOGIN_DAYS.map((d) =>
        h.text
          .key(d)
          .style({
            flex: 1,
            fontSize: 10,
            color: theme.fgMuted,
            fontFamily: nativeMetrics.fontFamily,
          })
          .children(d),
      ),
    ),
    h.view.style({ height: 140, position: 'relative' }).children(
      LOGIN_HOUR_LINES.slice(0, 5).map((top) =>
        h.view.key(`line-${top}`).style({
          position: 'absolute',
          left: 0,
          right: 0,
          top: top * 0.7,
          height: 1,
          backgroundColor: theme.line,
        }),
      ),
      h.view.style({ flexDirection: 'row', gap: 6, flex: 1 }).children(
        LOGIN_DAYS.map((d, day) =>
          h.view
            .key(`col-${d}`)
            .style({ flex: 1, position: 'relative' })
            .children(
              LOGIN_SCHEDULE.filter((s) => s.day === day).map((s) =>
                h.view.key(`slot-${day}-${s.top}`).style({
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  top: s.top * 0.7,
                  height: s.height * 0.7,
                  borderRadius: 6,
                  backgroundColor: toneColor[s.tone],
                  opacity: 0.8,
                }),
              ),
            ),
        ),
      ),
    ),
  );
}

const circlePath = (cx: number, cy: number, r: number) =>
  `M ${cx - r},${cy} a ${r},${r} 0 1,0 ${2 * r},0 a ${r},${r} 0 1,0 ${-2 * r},0`;

export function loginNativeImmersiveArt() {
  return chartSurface
    .style({ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 })
    .prop('vbWidth', 1008)
    .prop('vbHeight', 580)
    .prop('bbWidth', 360)
    .prop('bbHeight', 360)
    .children(
      chartPath.prop('d', circlePath(70, 110, 270)).prop('fill', 'rgba(96,165,250,0.45)'),
      chartPath.prop('d', circlePath(960, 60, 250)).prop('fill', 'rgba(129,140,248,0.45)'),
      chartPath
        .prop('d', 'M0 400 C 180 320 330 330 520 390 S 860 450 1008 340 L1008 580 L0 580 Z')
        .prop('fill', 'rgba(74,222,128,0.4)'),
      chartPath
        .prop('d', 'M0 470 C 200 440 360 500 560 480 S 860 400 1008 430 L1008 580 L0 580 Z')
        .prop('fill', 'rgba(254,205,211,0.75)'),
    );
}
