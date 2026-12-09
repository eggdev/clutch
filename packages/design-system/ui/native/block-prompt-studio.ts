import * as Native from '@effect/ui-native/Native';
import { hueColors, withAlpha } from '@repo/design-system/ui/block-colors';
import { CASES, tokensOf } from '@repo/design-system/ui/block-prompt-studio-data';
import type { BlockPromptStudioOptions } from '@repo/design-system/ui/block-prompt-studio-options';
import {
  BlockPromptStudioMessage as Message,
  blockPromptStudioSpec,
  blockPromptStudioState,
  blockPromptStudioView,
} from '@repo/design-system/ui/block-prompt-studio-state';
import { MODELS } from '@repo/design-system/ui/block-reply-data';
import { menuRadioGroup, menuRadioItem } from '@repo/design-system/ui/menu-nodes';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Button } from '@repo/design-system/ui/native/button';
import { DropdownMenu } from '@repo/design-system/ui/native/dropdown-menu';
import { Icon } from '@repo/design-system/ui/native/icon';
import { Input } from '@repo/design-system/ui/native/input';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import {
  nativeDiffView,
  nativeVersionRow,
} from '@repo/design-system/ui/native/internal/block-prompt-studio-parts';
import { RollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { Tabs } from '@repo/design-system/ui/native/tabs';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check, Play, RotateCcw, Scale, Sparkles, Square, Undo2 } from 'lucide';

function runLabel(live: boolean, phase: 'idle' | 'live' | 'done' | 'stopped') {
  if (live) {
    return 'Stop';
  }
  return phase === 'idle' ? 'Run test' : 'Run again';
}

function runIcon(live: boolean, phase: 'idle' | 'live' | 'done' | 'stopped') {
  if (live) {
    return Square;
  }
  return phase === 'idle' ? Play : RotateCcw;
}

const Control = Native.component({ ...blockPromptStudioSpec, reads: nativeThemeReads }).make({
  ...blockPromptStudioState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const {
      live,
      version,
      latest,
      tab,
      text,
      prod,
      isProd,
      mdl,
      fields,
      replyWords,
      count,
      statusText,
      chip,
    } = blockPromptStudioView(model);

    const greenBg = nativeColor(withAlpha(hueColors.green.fill, 0.16));
    const greenInk = nativeColor(hueColors.green.ink);
    const amberBg = nativeColor(withAlpha(hueColors.amber.fill, 0.16));
    const amberInk = nativeColor(hueColors.amber.ink);
    let chipBg = theme.press;
    let chipInk = theme.fgMuted;
    if (isProd) {
      chipBg = greenBg;
      chipInk = greenInk;
    } else if (version.n === latest) {
      chipBg = amberBg;
      chipInk = amberInk;
    }

    const matchesCase = (c: (typeof CASES)[number]) =>
      fields.every((f) => (model.values[f] ?? '') === (c.values[f] ?? ''));

    return h.view
      .prop('accessible', false)
      .prop('accessibilityLabel', 'Prompt studio')
      .style(chrome.card.view)
      .children(
        h.view.style(chrome.header.view).children(
          h.view
            .style({ flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 })
            .children(
              h.text.style(chrome.title.text).children('Visit reminder'),
              h.text
                .style({ fontFamily: nativeMetrics.fontFamily, fontSize: 12, color: theme.fgMuted })
                .children(`v${version.n}`),
              h.view
                .style({
                  borderRadius: 9999,
                  backgroundColor: chipBg,
                  paddingHorizontal: 10,
                  paddingVertical: 2,
                })
                .children(
                  h.text
                    .style({
                      fontFamily: nativeMetrics.fontFamily,
                      fontSize: 12,
                      fontWeight: '500',
                      color: chipInk,
                    })
                    .children(chip),
                ),
            ),
          DropdownMenu(h, {
            key: 'prompt-studio-model',
            trigger: { label: mdl.name, variant: 'outline' },
            nodes: [
              menuRadioGroup(
                {
                  value: model.modelId,
                  onValueChange: (id: string) => Message.PickedModel({ id }),
                },
                ...MODELS.map((m) => menuRadioItem({ value: m.id }, m.name)),
              ),
            ],
          }),
        ),
        h.view
          .style({ padding: nativeMetrics.spacing * 5, gap: nativeMetrics.spacing * 4 })
          .children(
            h.view
              .style({
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
              })
              .children(
                Tabs(h, {
                  key: 'prompt-studio-tabs',
                  variant: 'underline',
                  value: tab,
                  onValueChange: (value) => Message.Tab({ value }),
                  tabs: [{ value: 'system' }, { value: 'user' }],
                  view: (t) =>
                    t
                      .root()
                      .children(
                        t
                          .list()
                          .children(
                            t.trigger('system').children('System'),
                            t.trigger('user').children('User'),
                          ),
                      ),
                }),
                h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 8 }).children(
                  h.text
                    .style({
                      fontFamily: nativeMetrics.fontFamily,
                      fontSize: 12,
                      color: theme.fgMuted,
                    })
                    .children(
                      RollingNumber(h, { key: 'tokens', text: String(tokensOf(version)) }),
                      ' tokens',
                    ),
                  Button(h, {
                    variant: model.compare && !isProd ? 'secondary' : 'ghost',
                    size: 'sm',
                    label: 'Compare with production',
                    disabled: isProd,
                    onPress: Message.Compared(),
                  }).children(Icon(h, { icon: Scale, size: 14, color: theme.fg })),
                ),
              ),
            Input(h)
              .prop('accessibilityLabel', tab === 'system' ? 'System prompt' : 'User prompt')
              .prop('multiline', true)
              .value(text)
              .on('input', ({ value }: { readonly value: string }) =>
                Message.Edited({ value, caret: value.length }),
              ),
            model.compare && !isProd ? nativeDiffView(h, prod, version, tab, text) : null,
            h.view.style({ gap: 8 }).children(
              h.text
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: 14,
                  fontWeight: '500',
                  color: theme.fg,
                })
                .children('Test cases'),
              h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }).children(
                CASES.map((c, i) =>
                  Button(h, {
                    variant: matchesCase(c) ? 'secondary' : 'ghost',
                    size: 'sm',
                    label: c.label,
                    onPress: Message.CasePicked({ index: i }),
                  }).key(`case-${i}`),
                ),
              ),
            ),
            h.view.style({ gap: 8 }).children(
              fields.map((name) =>
                h.view
                  .key(`field-${name}`)
                  .style({ gap: 4 })
                  .children(
                    h.text
                      .style({
                        fontFamily: nativeMetrics.fontFamily,
                        fontSize: 12,
                        color: greenInk,
                      })
                      .children(name),
                    Input(h, { size: 'sm' })
                      .prop('accessibilityLabel', name)
                      .value(model.values[name] ?? '')
                      .on('input', ({ value }: { readonly value: string }) =>
                        Message.FieldTyped({ name, value }),
                      ),
                  ),
              ),
            ),
            h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 12 }).children(
              Button(h, {
                variant: 'primary',
                size: 'sm',
                label: runLabel(live, model.phase),
                onPress: live ? Message.Stopped() : Message.Ran(),
              })
                .key('studio-run')
                .children(
                  Icon(h, {
                    icon: runIcon(live, model.phase),
                    size: 14,
                    color: theme.onAccent,
                  }),
                ),
            ),
            h.view
              .style({
                borderRadius: 12,
                borderWidth: 1,
                borderColor: theme.line,
                padding: 12,
                gap: 8,
              })
              .children(
                h.view
                  .style({
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  })
                  .children(
                    h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 6 }).children(
                      Icon(h, { icon: Sparkles, size: 14, color: theme.fgMuted }),
                      h.text
                        .style({
                          fontFamily: nativeMetrics.fontFamily,
                          fontSize: 12,
                          color: theme.fgMuted,
                        })
                        .children(mdl.name),
                    ),
                    h.text
                      .style({
                        fontFamily: nativeMetrics.fontFamily,
                        fontSize: 12,
                        color: theme.fgMuted,
                      })
                      .children(statusText),
                  ),
                model.phase === 'idle'
                  ? null
                  : h.text
                      .style({
                        fontFamily: nativeMetrics.fontFamily,
                        fontSize: 15,
                        lineHeight: 22,
                        color: theme.fg,
                      })
                      .children(replyWords.slice(0, count).join('')),
              ),
            h.view
              .style({ borderTopWidth: 1, borderColor: theme.line, paddingTop: 16, gap: 8 })
              .children(
                h.text
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: 14,
                    fontWeight: '500',
                    color: theme.fg,
                  })
                  .children('Versions'),
                model.versions.map((v) =>
                  nativeVersionRow(h, v, model.sel, model.production, Message.Selected({ n: v.n })),
                ),
                h.view
                  .style({ flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 4 })
                  .children(
                    Button(h, {
                      variant: 'primary',
                      size: 'sm',
                      disabled: isProd,
                      label: isProd ? 'In production' : `Promote v${version.n}`,
                      onPress: Message.Promoted(),
                    })
                      .key('studio-promote')
                      .children(Icon(h, { icon: Check, size: 14, color: theme.onAccent })),
                    model.previous === 0
                      ? null
                      : Button(h, {
                          variant: 'outline',
                          size: 'sm',
                          label: 'Undo',
                          onPress: Message.Undone(),
                        })
                          .key('studio-undo')
                          .children(Icon(h, { icon: Undo2, size: 14, color: theme.fg })),
                  ),
                model.note === ''
                  ? null
                  : h.text
                      .style({
                        fontFamily: nativeMetrics.fontFamily,
                        fontSize: 12,
                        color: theme.fgMuted,
                      })
                      .children(model.note),
              ),
          ),
      );
  },
});

export function BlockPromptStudio<M>(h: ThemedH<M>, options: BlockPromptStudioOptions = {}) {
  const props = options.className === undefined ? {} : { className: options.className };
  return Control(h, { key: options.key, props });
}
