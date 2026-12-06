import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { KB_EMBEDS, kbPlural } from '@repo/design-system/ui/block-knowledge-base-data';
import type { BlockKnowledgeBaseOptions } from '@repo/design-system/ui/block-knowledge-base-options';
import {
  BlockKnowledgeBaseMessage as Message,
  blockKnowledgeBaseSpec,
  blockKnowledgeBaseState,
  blockKnowledgeBaseView,
} from '@repo/design-system/ui/block-knowledge-base-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Button } from '@repo/design-system/ui/native/button';
import { Icon } from '@repo/design-system/ui/native/icon';
import {
  nativeKbSourcesTab,
  nativeKbTestTab,
} from '@repo/design-system/ui/native/internal/block-knowledge-base-views';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check, ChevronDown, Plus, Settings } from 'lucide';

const Control = Native.component({ ...blockKnowledgeBaseSpec, reads: nativeThemeReads }).make({
  ...blockKnowledgeBaseState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const sp = nativeMetrics.spacing;
    const { searchable, searchableCount, summaryText } = blockKnowledgeBaseView(model);

    const tabs = [
      { value: 'sources', label: `Sources (${model.sources.length})` },
      { value: 'test', label: 'Test a question' },
    ];

    return h.view
      .prop('accessible', true)
      .prop('accessibilityLabel', 'Knowledge base')
      .style(chrome.card.view)
      .children(
        h.view.style(chrome.header.view).children(
          h.view
            .style(chrome.headerLead.view)
            .children(
              h.text.style(chrome.title.text).children('Clinic handbook'),
              h.text
                .style(chrome.subtitle.text)
                .children(
                  `${kbPlural(model.sources.length, 'source')}, ${searchable.toLocaleString('en-US')} passages searchable, ${model.embed}`,
                ),
            ),
          h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2 }).children(
            Button(h, {
              variant: 'ghost',
              size: 'icon-sm',
              onPress: Message.ToggleMenu({ menu: 'settings' }),
            })
              .prop('accessibilityLabel', 'Knowledge base settings')
              .children(Icon(h, { icon: Settings, size: 16, color: theme.fgMuted })),
            Button(h, {
              variant: 'outline',
              size: 'sm',
              onPress: Message.ToggleMenu({ menu: 'add' }),
            }).children(
              Icon(h, { icon: Plus, size: 14, color: theme.fg }),
              'Add source',
              Icon(h, { icon: ChevronDown, size: 14, color: theme.fgMuted }),
            ),
          ),
        ),
        model.menu === 'settings'
          ? h.view
              .style({
                marginHorizontal: sp * 5,
                marginTop: sp * 3,
                padding: sp * 2,
                borderRadius: sp * 2,
                borderWidth: 1,
                borderStyle: 'solid',
                borderColor: theme.line,
                gap: sp,
              })
              .children(
                h.text
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: 12,
                    color: theme.fgMuted,
                  })
                  .children('Embedding model for new sources'),
                ...KB_EMBEDS.map((embed) =>
                  Pressable(h, {
                    onPress: Message.Embed({ value: embed }),
                  })
                    .style({
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      paddingVertical: sp * 1.5,
                      paddingHorizontal: sp * 2,
                    })
                    .key(embed)
                    .children(
                      h.text
                        .style({
                          fontFamily: nativeMetrics.fontFamily,
                          fontSize: 14,
                          color: theme.fg,
                        })
                        .children(embed),
                      model.embed === embed
                        ? Icon(h, { icon: Check, size: 14, color: theme.fg })
                        : undefined,
                    ),
                ),
              )
          : undefined,
        model.menu === 'add'
          ? h.view
              .style({
                marginHorizontal: sp * 5,
                marginTop: sp * 3,
                padding: sp * 2,
                borderRadius: sp * 2,
                borderWidth: 1,
                borderStyle: 'solid',
                borderColor: theme.line,
                gap: sp,
              })
              .children(
                Pressable(h, {
                  onPress: Message.AddWebOpen(),
                })
                  .style({ paddingVertical: sp * 1.5, paddingHorizontal: sp * 2 })
                  .children(
                    h.text
                      .style({
                        fontFamily: nativeMetrics.fontFamily,
                        fontSize: 14,
                        color: theme.fg,
                      })
                      .children('Add a web page'),
                  ),
                Pressable(h, {
                  onPress: Message.AddFolder(),
                })
                  .style({ paddingVertical: sp * 1.5, paddingHorizontal: sp * 2 })
                  .children(
                    h.text
                      .style({
                        fontFamily: nativeMetrics.fontFamily,
                        fontSize: 14,
                        color: theme.fg,
                      })
                      .children('Connect a shared folder'),
                  ),
              )
          : undefined,
        h.view
          .style({
            flexDirection: 'row',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: sp * 3,
            paddingHorizontal: sp * 5,
            paddingTop: sp * 4,
            paddingBottom: sp * 2,
          })
          .children(
            h.view.style(chrome.picker.view).children(
              ...tabs.map((t) => {
                const active = model.tab === t.value;
                return Pressable(h, {
                  onPress: Message.Tab({ value: t.value }),
                })
                  .style({
                    ...chrome.pickerItem.view,
                    ...(active ? chrome.pickerItemOn.view : {}),
                  })
                  .key(t.value)
                  .prop('accessibilityLabel', t.label)
                  .prop('accessibilityState', { selected: active })
                  .children(
                    h.text
                      .style({
                        ...chrome.pickerLabel.text,
                        ...(active ? chrome.pickerLabelOn.text : {}),
                      })
                      .children(t.label),
                  );
              }),
            ),
            h.text
              .style({ fontFamily: nativeMetrics.fontFamily, fontSize: 13, color: theme.fgMuted })
              .children(summaryText),
          ),
        model.tab === 'sources'
          ? nativeKbSourcesTab(h, theme, model)
          : nativeKbTestTab(h, theme, model, searchableCount),
      );
  },
});

export function BlockKnowledgeBase<M>(h: ThemedH<M>, options: BlockKnowledgeBaseOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
