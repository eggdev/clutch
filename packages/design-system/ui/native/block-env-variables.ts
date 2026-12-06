import * as Native from '@effect/ui-native/Native';
import {
  ENVS,
  envDiffers,
  envFirstValue,
  envRelativeTime,
} from '@repo/design-system/ui/block-env-variables-data';
import type { EnvVariable } from '@repo/design-system/ui/block-env-variables-data';
import type { BlockEnvVariablesOptions } from '@repo/design-system/ui/block-env-variables-options';
import {
  BlockEnvVariablesMessage as Message,
  blockEnvVariablesSpec,
  blockEnvVariablesState,
  blockEnvVariablesView,
} from '@repo/design-system/ui/block-env-variables-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Button } from '@repo/design-system/ui/native/button';
import { Checkbox } from '@repo/design-system/ui/native/checkbox';
import { CopyButton } from '@repo/design-system/ui/native/copy-button';
import { Icon } from '@repo/design-system/ui/native/icon';
import { Input } from '@repo/design-system/ui/native/input';
import { PillTabs } from '@repo/design-system/ui/native/internal/agent-kit';
import {
  renderNativeEnvAddForm,
  renderNativeEnvCompare,
  renderNativeEnvImportForm,
} from '@repo/design-system/ui/native/internal/block-env-variables-forms';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Eye, EyeOff, Lock, Pencil, Plus, Search, Upload } from 'lucide';

const Control = Native.component({ ...blockEnvVariablesSpec, reads: nativeThemeReads }).make({
  ...blockEnvVariablesState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const { shown } = blockEnvVariablesView(model);

    const bodyText = {
      fontFamily: nativeMetrics.fontFamily,
      fontSize: 14,
      lineHeight: 20,
      color: theme.fg,
    };
    const smallMuted = {
      fontFamily: nativeMetrics.fontFamily,
      fontSize: 12,
      lineHeight: 16,
      color: theme.fgMuted,
    };
    const monoText = {
      fontFamily: nativeMetrics.monoFamily,
      fontSize: 12,
      lineHeight: 16,
      color: theme.fgMuted,
    };

    const variableRow = (v: EnvVariable) => {
      const shownValue = model.revealed.includes(v.key);
      const editing = model.editing === v.key;
      let displayValue = '••••••••••••';
      if (v.sensitive) {
        displayValue = 'Write-only value';
      } else if (shownValue) {
        displayValue = `${envFirstValue(v)}${envDiffers(v) ? '  (differs by environment)' : ''}`;
      }
      return h.view
        .key(v.key)
        .style({ paddingHorizontal: 20, paddingVertical: 12, gap: 8 })
        .children(
          h.view
            .style({
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
            })
            .children(
              h.view.style({ flex: 1, minWidth: 0 }).children(
                h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 6 }).children(
                  h.text
                    .style({
                      fontFamily: nativeMetrics.monoFamily,
                      fontSize: 14,
                      fontWeight: '500',
                      color: theme.fg,
                    })
                    .children(v.key),
                  v.sensitive ? Icon(h, { icon: Lock, size: 12, color: '#fbbf24' }) : null,
                ),
                h.text.style(smallMuted).children(`${v.owner}, ${envRelativeTime(v.updated)}`),
              ),
              h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 4 }).children(
                v.sensitive
                  ? null
                  : [
                      Button(h, {
                        variant: 'ghost',
                        size: 'icon-sm',
                        accessibleName: `${shownValue ? 'Hide' : 'Reveal'} ${v.key}`,
                        onPress: Message.Revealed({ key: v.key }),
                      })
                        .key(`rev-${v.key}`)
                        .children(
                          Icon(h, { icon: shownValue ? EyeOff : Eye, size: 14, color: theme.fg }),
                        ),
                      CopyButton(h, {
                        key: `env-copy-${v.key}`,
                        value: envFirstValue(v),
                        label: `Copy ${v.key}`,
                      }),
                    ],
                Button(h, {
                  variant: 'ghost',
                  size: 'icon-sm',
                  accessibleName: `Edit ${v.key}`,
                  onPress: Message.OpenedEdit({ key: v.key }),
                })
                  .key(`edit-${v.key}`)
                  .children(Icon(h, { icon: Pencil, size: 14, color: theme.fg })),
              ),
            ),
          h.text.prop('numberOfLines', 1).style(monoText).children(displayValue),
          h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }).children(
            ENVS.map((e) => {
              const on = v.values[e.id] !== undefined;
              return h.view
                .key(`${v.key}-${e.id}`)
                .style({ flexDirection: 'row', alignItems: 'center', gap: 6 })
                .children(
                  Checkbox(h, {
                    key: `env-vars-${v.key}-${e.id}`,
                    checked: on,
                    attrs: { 'aria-label': `${v.key} in ${e.label}` },
                    onCheckedChange: (next) =>
                      Message.ToggledEnv({ key: v.key, env: e.id, on: next }),
                  }),
                  h.text
                    .style({ ...smallMuted, color: on ? theme.fg : theme.fgMuted })
                    .children(e.short),
                );
            }),
          ),
          editing
            ? h.view.style({ gap: 8, paddingTop: 4 }).children(
                h.text
                  .style(smallMuted)
                  .children(
                    v.sensitive
                      ? 'New value, saved write-only in every environment it is set in'
                      : 'Value in every environment it is set in',
                  ),
                Input(h, {})
                  .prop('accessibilityLabel', `Edit ${v.key}`)
                  .prop('placeholder', v.sensitive ? 'Enter a new value' : '')
                  .prop(
                    'value',
                    model.editValue === '' && !v.sensitive ? envFirstValue(v) : model.editValue,
                  )
                  .on('input', ({ value }: { readonly value: string }) =>
                    Message.TypedEdit({ value }),
                  ),
                h.view.style({ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }).children(
                  Button(h, { variant: 'ghost', label: 'Cancel', onPress: Message.ClosedEdit() }),
                  Button(h, {
                    label: 'Save',
                    disabled: v.sensitive && model.editValue === '',
                    onPress: Message.SavedEdit(),
                  }),
                ),
              )
            : null,
        );
    };

    const listBody =
      model.tab === 'compare'
        ? renderNativeEnvCompare(h, model, shown)
        : h.view.style({ paddingBottom: 8 }).children(...shown.map(variableRow));

    return h.view
      .prop('accessibilityLabel', 'Environment variables')
      .style(chrome.card.view)
      .children(
        h.view
          .style({
            flexDirection: 'row',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: 12,
            padding: 20,
            borderWidth: 0,
            borderBottomWidth: 1,
            borderStyle: 'solid',
            borderColor: theme.line,
          })
          .children(
            h.view.style({ gap: 2 }).children(
              h.text
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: 16,
                  lineHeight: 24,
                  fontWeight: '600',
                  color: theme.fg,
                })
                .children('Environment variables'),
              h.text
                .style(smallMuted)
                .children(
                  `booking-api, ${model.vars.length} ${model.vars.length === 1 ? 'key' : 'keys'} in ${ENVS.length} environments`,
                ),
            ),
            h.view.style({ flexDirection: 'row', gap: 8 }).children(
              Button(h, {
                variant: 'outline',
                size: 'sm',
                disabled: model.importing,
                onPress: Message.OpenedImport(),
              })
                .prop('accessibilityLabel', 'Import .env')
                .children(Icon(h, { icon: Upload, size: 14, color: theme.fg }), 'Import .env'),
              Button(h, {
                size: 'sm',
                disabled: model.adding,
                onPress: Message.OpenedAdd(),
              })
                .prop('accessibilityLabel', 'Add variable')
                .children(Icon(h, { icon: Plus, size: 14, color: theme.onAccent }), 'Add variable'),
            ),
          ),
        model.adding ? renderNativeEnvAddForm(h, model) : null,
        model.importing ? renderNativeEnvImportForm(h, model) : null,
        h.view
          .style({
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            padding: 20,
          })
          .children(
            h.view
              .style({ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 160 })
              .children(
                Icon(h, { icon: Search, size: 14, color: theme.fgMuted }),
                h.view.style({ flex: 1 }).children(
                  Input(h, { size: 'sm' })
                    .prop('accessibilityLabel', 'Search keys')
                    .prop('placeholder', 'Search keys')
                    .prop('value', model.query)
                    .on('input', ({ value }: { readonly value: string }) =>
                      Message.Searched({ value }),
                    ),
                ),
              ),
            PillTabs(h, {
              key: 'env-vars-tab',
              label: 'View',
              value: model.tab,
              tabs: [
                { value: 'variables', label: 'Variables' },
                { value: 'compare', label: 'Compare' },
              ],
              onChange: (value) => Message.PickedTab({ value }),
            }),
          ),
        shown.length === 0
          ? h.text
              .style({ ...bodyText, color: theme.fgMuted, textAlign: 'center', padding: 24 })
              .children(`No key matches “${model.query.trim()}”.`)
          : listBody,
      );
  },
});

export function BlockEnvVariables<M>(h: ThemedH<M>, options: BlockEnvVariablesOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
