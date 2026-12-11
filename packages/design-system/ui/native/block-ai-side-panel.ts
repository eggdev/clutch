import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import {
  DIFF,
  PAGE_SOURCE,
  PAGE_TITLE,
  PARAGRAPHS,
} from '@repo/design-system/ui/block-ai-side-panel-data';
import type { BlockAiSidePanelOptions } from '@repo/design-system/ui/block-ai-side-panel-options';
import {
  PanelMessage as Message,
  panelSpec,
  panelState,
  panelView,
} from '@repo/design-system/ui/block-ai-side-panel-state';
import type { PanelModel } from '@repo/design-system/ui/block-ai-side-panel-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { iconButton, textButton } from '@repo/design-system/ui/native/internal/agent-kit';
import {
  composer,
  introView,
  turnsView,
} from '@repo/design-system/ui/native/internal/block-ai-side-panel-parts';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { agentKit } from '@repo/design-system/ui/native/styles/agent-kit';
import { blockAiSidePanel as blockAiSidePanelStyles } from '@repo/design-system/ui/native/styles/block-ai-side-panel';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { MessageSquare, Sparkles, X } from 'lucide';

type H = ThemedH<typeof Message.Type>;
type View = ReturnType<typeof panelView>;

const textOf = (s: { readonly view: object; readonly text: object }) => ({ ...s.view, ...s.text });

/** A tap on a paragraph selects it, as a drag of the mouse does on the web; a second tap lets it go. */
const paraFill = (h: H, picked: boolean, lit: boolean) => {
  if (picked) {
    return `${h.reads.theme.accent}33`;
  }
  return lit ? nativeColor(DIFF.lit) : 'transparent';
};

const paragraph = (h: H, p: string, i: number, model: PanelModel) => {
  const s = blockAiSidePanelStyles(h.reads.theme);
  const picked = model.selected === p;
  const lit = model.lit === i && p !== PARAGRAPHS[i];
  return Pressable(h, { onPress: Message.Selected({ text: picked ? '' : p }) })
    .key(`para-${i}`)
    .prop('accessible', true)
    .prop('accessibilityRole', 'button')
    .prop('accessibilityLabel', `Paragraph ${i + 1}: ${p}`)
    .prop(
      'accessibilityHint',
      picked ? 'Selected. Tap to let it go.' : 'Tap to select this passage.',
    )
    .prop('accessibilityState', { selected: picked })
    .style({
      borderRadius: s.para.view.borderRadius,
      backgroundColor: paraFill(h, picked, lit),
    })
    .children(h.text.style(textOf(s.para)).children(p));
};

const page = (h: H, model: PanelModel) => {
  const s = blockAiSidePanelStyles(h.reads.theme);
  return h.view.style({ ...s.doc.view, height: 300, flexGrow: 0 }).children(
    h.view.style({ ...s.bar.view, height: undefined, minHeight: 53, paddingVertical: 8 }).children(
      textButton(h, {
        label: 'Ask about selection',
        variant: 'ghost',
        icon: MessageSquare,
        iconColor: h.reads.theme.fgMuted,
        disabled: model.selected === '',
        onPress: Message.AskSelection(),
      }).key('ask-selection'),
      !model.open &&
        textButton(h, {
          label: 'Ask Fern',
          variant: 'ghost',
          icon: Sparkles,
          iconColor: h.reads.theme.accent,
          onPress: Message.PanelToggled({ open: true }),
        }).key('open-panel'),
    ),
    h.scroll
      .prop('nestedScrollEnabled', true)
      .prop('accessibilityLabel', PAGE_TITLE)
      .style({ ...s.article.view, paddingHorizontal: 20 })
      .children(
        h.text.prop('accessibilityRole', 'header').style(textOf(s.pageTitle)).children(PAGE_TITLE),
        h.text.style(textOf(s.pageSource)).children(PAGE_SOURCE),
        h.view
          .style({ ...s.paras.view, maxWidth: undefined })
          .children(model.paras.map((p, i) => paragraph(h, p, i, model))),
      ),
  );
};

const panel = (h: H, model: PanelModel, v: View) => {
  const s = blockAiSidePanelStyles(h.reads.theme);
  return h.view
    .prop('accessibilityLabel', 'Ask about this page')
    .style({
      ...s.panel.view,
      width: '100%',
      flex: 1,
      borderLeftWidth: 0,
      borderTopWidth: 1,
    })
    .children(
      h.view.style(s.panelHead.view).children(
        h.view
          .style(s.panelTitle.view)
          .children(
            icon(h, { icon: Sparkles, size: 16, color: h.reads.theme.accent }),
            h.text
              .prop('accessibilityRole', 'header')
              .style(textOf(s.panelTitle))
              .children('Ask about this page'),
          ),
        iconButton(h, {
          variant: 'ghost',
          px: 8,
          label: 'Close the assistant',
          onPress: Message.PanelToggled({ open: false }),
        }).children(icon(h, { icon: X, size: 14, color: h.reads.theme.fgMuted })),
      ),
      h.scroll
        .prop('nestedScrollEnabled', true)
        .prop('accessibilityLabel', 'Conversation')
        .style(s.log.view)
        .children(introView(h), ...turnsView(h, model, v)),
      composer(h, model),
    );
};

const Control = Native.component({ ...panelSpec, reads: nativeThemeReads }).make({
  ...panelState,
  view: (h, model) => {
    const s = blockAiSidePanelStyles(h.reads.theme);
    const kit = agentKit(h.reads.theme);
    const v = panelView(model);
    return h.view
      .prop('accessibilityLabel', 'Page assistant')
      .style({ ...kit.surface.view, ...s.card.view, flexDirection: 'column', height: 760 })
      .children(page(h, model), model.open && panel(h, model, v));
  },
});

/**
 * Page assistant: ask about a page or a selected passage, review each proposed
 * edit as a word diff, then apply it or undo it. On a phone the page sits over
 * the panel, a tap on a paragraph selects it where a mouse drag does on the
 * web, and the replies are canned text that arrives word by word until Stop.
 */
export function blockAiSidePanel<M>(h: ThemedH<M>, options: BlockAiSidePanelOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.className === undefined ? {} : { className: options.className }),
      ...(options.wordMs === undefined ? {} : { wordMs: options.wordMs }),
      reducedMotion: options.reducedMotion ?? h.reads.theme.reducedMotion,
    },
  });
}
