import type { NativePalette } from '@repo/design-system/ui/native-tokens';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import type { ButtonOptions, ButtonVariant, Tone } from '@repo/design-system/ui/options';

/** Resolves the visual colors of a native Button from the shared options and active palette. */
export function buttonColors(
  colors: NativePalette,
  options: Pick<ButtonOptions<unknown>, 'primary' | 'variant'>,
) {
  const variant: ButtonVariant = options.variant ?? (options.primary ? 'primary' : 'default');
  const map: Record<
    ButtonVariant,
    { background: string; pressed: string; text: string; borderWidth: number }
  > = {
    primary: {
      background: colors.accent,
      pressed: colors.accentHover,
      text: colors.onAccent,
      borderWidth: 0,
    },
    danger: {
      background: colors.danger,
      pressed: colors.danger,
      text: colors.onAccent,
      borderWidth: 0,
    },
    ghost: { background: 'transparent', pressed: colors.press, text: colors.fg, borderWidth: 0 },
    default: { background: colors.surface, pressed: colors.press, text: colors.fg, borderWidth: 1 },
  };
  return map[variant];
}

/** Resolves the visual colors of a native Badge from the shared tone and active palette. */
export function badgeColors(colors: NativePalette, tone: Tone = 'neutral') {
  const map: Record<Tone, { background: string; border: string; text: string }> = {
    accent: { background: colors.accent, border: colors.accent, text: colors.onAccent },
    danger: { background: colors.danger, border: colors.danger, text: colors.onAccent },
    neutral: { background: colors.surface, border: colors.line, text: colors.fgMuted },
  };
  return map[tone];
}

/** Resolves the border and title colors of a native Alert from the shared tone and active palette. */
export function alertColors(colors: NativePalette, tone: Tone = 'neutral') {
  const map: Record<Tone, { border: string; title: string }> = {
    accent: { border: colors.accent, title: colors.fg },
    danger: { border: colors.danger, title: colors.danger },
    neutral: { border: colors.line, title: colors.fg },
  };
  return map[tone];
}

/** The glyph inside a native Checkbox indicator. */
export function checkboxGlyph(checked: boolean, indeterminate?: boolean): string {
  if (indeterminate) {
    return '-';
  }
  return checked ? '✓' : '';
}

/** Style builders for native design-system components derived strictly from generated tokens. */
export const nativeStyles = {
  button: (
    colors: NativePalette,
    style: { background: string; borderWidth: number },
    disabled?: boolean,
  ) => ({
    minHeight: nativeMetrics.controlHeight,
    paddingHorizontal: nativeMetrics.spacing * 4,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderRadius: nativeMetrics.radiusControl,
    backgroundColor: style.background,
    borderWidth: style.borderWidth,
    borderColor: colors.line,
    opacity: disabled ? 0.5 : 1,
  }),
  textField: (colors: NativePalette, disabled?: boolean) => ({
    minHeight: nativeMetrics.controlHeight,
    minWidth: 0,
    flex: 1,
    fontFamily: nativeMetrics.fontFamily,
    fontSize: nativeMetrics.textBody,
    color: colors.fg,
    borderRadius: nativeMetrics.radiusControl,
    opacity: disabled ? 0.5 : 1,
  }),
  controlRow: (disabled?: boolean) => ({
    minHeight: nativeMetrics.controlHeight,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: nativeMetrics.spacing * 3,
    opacity: disabled ? 0.5 : 1,
  }),
  checkboxBox: (colors: NativePalette, active: boolean) => ({
    width: nativeMetrics.spacing * 5,
    height: nativeMetrics.spacing * 5,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderRadius: nativeMetrics.radiusControl,
    borderWidth: 1,
    borderColor: active ? colors.accent : colors.lineStrong,
    backgroundColor: active ? colors.accent : colors.surface,
  }),
  textArea: (colors: NativePalette, rows: number, disabled?: boolean) => ({
    minHeight: rows * nativeMetrics.bodyLineHeight + nativeMetrics.spacing * 4,
    paddingHorizontal: nativeMetrics.spacing * 3,
    paddingVertical: nativeMetrics.spacing * 2,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: nativeMetrics.radiusControl,
    backgroundColor: colors.surface,
    fontFamily: nativeMetrics.fontFamily,
    fontSize: nativeMetrics.textBody,
    lineHeight: nativeMetrics.bodyLineHeight,
    color: colors.fg,
    textAlignVertical: 'top' as const,
    opacity: disabled ? 0.5 : 1,
  }),
  selectTrigger: (colors: NativePalette, disabled?: boolean) => ({
    minHeight: nativeMetrics.controlHeight,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingHorizontal: nativeMetrics.spacing * 3,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: nativeMetrics.radiusControl,
    backgroundColor: colors.surface,
    opacity: disabled ? 0.5 : 1,
  }),
  modalBackdrop: (colors: NativePalette) => ({
    flex: 1,
    justifyContent: 'center' as const,
    padding: nativeMetrics.spacing * 4,
    backgroundColor: colors.scrim,
  }),
  dialogCard: (colors: NativePalette) => ({
    gap: nativeMetrics.spacing * 4,
    borderRadius: nativeMetrics.radiusSurface,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surfaceRaised,
    padding: nativeMetrics.spacing * 6,
  }),
  sheetRow: (colors: NativePalette, disabled?: boolean) => ({
    minHeight: nativeMetrics.controlHeight,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingHorizontal: nativeMetrics.spacing * 4,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    opacity: disabled ? 0.5 : 1,
  }),
  tabList: (colors: NativePalette) => ({
    flexDirection: 'row' as const,
    gap: nativeMetrics.spacing,
    borderRadius: nativeMetrics.radiusSurface,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    padding: nativeMetrics.spacing,
  }),
  tabButton: (colors: NativePalette, selected: boolean, disabled?: boolean) => ({
    flex: 1,
    minHeight: nativeMetrics.controlHeight,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderRadius: nativeMetrics.radiusControl,
    backgroundColor: selected ? colors.accent : 'transparent',
    opacity: disabled ? 0.5 : 1,
  }),
  badge: (border: string, background: string) => ({
    alignSelf: 'flex-start' as const,
    borderRadius: nativeMetrics.radiusPill,
    borderWidth: 1,
    borderColor: border,
    backgroundColor: background,
    paddingHorizontal: nativeMetrics.spacing * 2.5,
    paddingVertical: nativeMetrics.spacing * 0.5,
  }),
  card: (colors: NativePalette, raised?: boolean) => ({
    gap: nativeMetrics.spacing * 3,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: nativeMetrics.radiusSurface,
    backgroundColor: raised ? colors.surfaceRaised : colors.surface,
    padding: nativeMetrics.spacing * 4,
  }),
  alert: (colors: NativePalette, border: string) => ({
    gap: nativeMetrics.spacing,
    borderWidth: 1,
    borderColor: border,
    borderRadius: nativeMetrics.radiusSurface,
    backgroundColor: colors.surface,
    paddingHorizontal: nativeMetrics.spacing * 4,
    paddingVertical: nativeMetrics.spacing * 3,
  }),
  list: (colors: NativePalette) => ({
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: nativeMetrics.radiusSurface,
    backgroundColor: colors.surface,
    overflow: 'hidden' as const,
  }),
  listItem: (colors: NativePalette) => ({
    minHeight: nativeMetrics.rowHeight,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: nativeMetrics.spacing * 3,
    paddingHorizontal: nativeMetrics.spacing * 4,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  }),
  listRow: (colors: NativePalette, position: { first: boolean; last: boolean }) => ({
    marginHorizontal: nativeMetrics.spacing * 4,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderTopWidth: position.first ? 1 : 0,
    borderColor: colors.line,
    borderTopLeftRadius: position.first ? nativeMetrics.radiusSurface : 0,
    borderTopRightRadius: position.first ? nativeMetrics.radiusSurface : 0,
    borderBottomLeftRadius: position.last ? nativeMetrics.radiusSurface : 0,
    borderBottomRightRadius: position.last ? nativeMetrics.radiusSurface : 0,
    backgroundColor: colors.surface,
  }),
  listHeader: () => ({
    minHeight: nativeMetrics.controlHeight,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: nativeMetrics.spacing * 2,
    paddingHorizontal: nativeMetrics.spacing * 4,
  }),
  bodyText: (colors: NativePalette) => ({
    color: colors.fg,
    fontFamily: nativeMetrics.fontFamily,
    fontSize: nativeMetrics.textBody,
    lineHeight: nativeMetrics.bodyLineHeight,
  }),
  captionText: (color: string, weight: '500' | '600' = '500') => ({
    color,
    fontFamily: nativeMetrics.fontFamily,
    fontSize: nativeMetrics.textCaption,
    lineHeight: nativeMetrics.captionLineHeight,
    fontWeight: weight,
  }),
  labelText: (color: string, weight: '500' | '600' = '600') => ({
    color,
    fontFamily: nativeMetrics.fontFamily,
    fontSize: nativeMetrics.textLabel,
    fontWeight: weight,
  }),
};
