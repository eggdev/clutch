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
import { blockAiSidePanel as styles } from '@repo/design-system/ui/styles/block-ai-side-panel';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { Icon } from '@repo/design-system/ui/web/icon';
import { agentButton, css } from '@repo/design-system/ui/web/internal/agent-kit';
import {
  selectionWatcher,
  stickToBottom,
} from '@repo/design-system/ui/web/internal/block-ai-side-panel-mount';
import {
  composer,
  introView,
  turnsView,
} from '@repo/design-system/ui/web/internal/block-ai-side-panel-parts';
import { blockAiSidePanelWeb as web } from '@repo/design-system/ui/web/internal/block-ai-side-panel.stylex';
import { Html } from 'effect/ui/html';
import { MessageSquare, Sparkles, X } from 'lucide';

type H = Html.H<typeof Message.Type>;
type View = ReturnType<typeof panelView>;

const page = (h: H, model: PanelModel) =>
  h.div.class(css(styles.doc)).children(
    h.div.class(css(styles.bar)).children(
      agentButton(h, {
        variant: 'ghost',
        height: 8,
        pad: 3,
        extra: [styles.barGhost, model.selected === '' && styles.barOff],
      })
        .key('ask-selection')
        .attr('disabled', model.selected === '' ? '' : undefined)
        .attr(
          'title',
          model.selected === ''
            ? 'Select a passage on the page first'
            : 'Ask about the selected passage',
        )
        .on('click', Message.AskSelection())
        .children(Icon(h, { icon: MessageSquare, size: 14 }), 'Ask about selection'),
      model.open
        ? ''
        : agentButton(h, { variant: 'ghost', height: 8, pad: 3, ink: true })
            .key('open-panel')
            .on('click', Message.PanelToggled({ open: true }))
            .children(Icon(h, { icon: Sparkles, size: 14, color: 'var(--accent)' }), 'Ask Fern'),
    ),
    h.article
      .attr('tabindex', '0')
      .attr('aria-label', PAGE_TITLE)
      .class(css(styles.article, web.article))
      .onMount(selectionWatcher({}))
      .children(
        h.h2.class(css(styles.pageTitle, web.title)).children(PAGE_TITLE),
        h.p.class(css(styles.pageSource)).children(PAGE_SOURCE),
        h.div.class(css(styles.paras)).children(
          ...model.paras.map((p, i) =>
            h.p
              .key(`para-${i}`)
              .attr('data-paragraph', String(i))
              .class(css(styles.para, web.para))
              .style(model.lit === i && p !== PARAGRAPHS[i] ? { backgroundColor: DIFF.lit } : {})
              .children(p),
          ),
        ),
      ),
  );

const panel = (h: H, model: PanelModel, v: View) =>
  h.aside
    .attr('aria-label', 'Ask about this page')
    .class(css(styles.panel))
    .children(
      h.header.class(css(styles.panelHead)).children(
        h.h3
          .class(css(styles.panelTitle))
          .children(
            Icon(h, { icon: Sparkles, size: 16, color: 'var(--accent)' }),
            'Ask about this page',
          ),
        h.button
          .attr('type', 'button')
          .attr('aria-label', 'Close the assistant')
          .class(css(styles.close, web.close))
          .on('click', Message.PanelToggled({ open: false }))
          .children(Icon(h, { icon: X, size: 14 })),
      ),
      h.div
        .attr('role', 'log')
        .attr('aria-label', 'Conversation')
        .class(css(styles.log))
        .onMount(stickToBottom({ count: v.stick }))
        .children(introView(h), ...turnsView(h, model, v)),
      composer(h, model),
    );

const Control = Html.component(panelSpec).make({
  ...panelState,
  view: (h, model) => {
    const v = panelView(model);
    return h.section
      .attr('aria-label', 'Page assistant')
      .class(css(blockChrome.card, styles.card), h.props.className)
      .on(
        'keydown',
        ({ key }) => (key === 'Escape' && model.live ? Message.Stopped() : undefined),
        {
          preventDefault: false,
        },
      )
      .children(page(h, model), model.open ? panel(h, model, v) : '');
  },
});

/**
 * Page assistant: ask about a page or a selected passage, review each proposed
 * edit as a word diff, then apply it or undo it. Replies are canned and arrive
 * word by word on a beat the model asks for only while one streams; Stop and
 * Escape end it at once. Selecting text on the page, by mouse or with Shift
 * and the arrow keys, turns on Ask about selection.
 */
export function BlockAiSidePanel<M>(h: Html.H<M>, options: BlockAiSidePanelOptions = {}) {
  const reducedMotion =
    options.reducedMotion ??
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.className === undefined ? {} : { className: options.className }),
      ...(options.wordMs === undefined ? {} : { wordMs: options.wordMs }),
      reducedMotion,
    },
  });
}
