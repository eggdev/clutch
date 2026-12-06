import type { BlockSupportWidgetOptions } from '@repo/design-system/ui/block-support-widget-options';
import {
  BlockSupportWidgetMessage as Message,
  blockSupportWidgetSpec,
  blockSupportWidgetState,
  blockSupportWidgetView,
} from '@repo/design-system/ui/block-support-widget-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { Icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import {
  focusMover,
  scrollTopOnChange,
} from '@repo/design-system/ui/web/internal/block-support-widget-mount';
import {
  widgetArticleView,
  widgetChatView,
  widgetHomeView,
  widgetPageView,
} from '@repo/design-system/ui/web/internal/block-support-widget-views';
import { blockSupportWidgetWeb as web } from '@repo/design-system/ui/web/internal/block-support-widget.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ChevronLeft, MessageCircle, X } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(blockSupportWidgetSpec).make({
  ...blockSupportWidgetState,
  view: (h, model) => {
    const { searching, hits, article } = blockSupportWidgetView(model);
    const activePane = () => {
      if (model.view === 'home') {
        return widgetHomeView(h, {
          query: model.query,
          pick: model.pick,
          searching,
          hits,
          unread: model.unread,
        });
      }
      return model.view === 'article'
        ? widgetArticleView(h, article, model.helpful)
        : widgetChatView(h, { chat: model.chat, typing: model.typing, draft: model.draft });
    };

    const panel = model.open
      ? h.div
          .key('panel')
          .attrs({ id: 'support-widget-panel', role: 'dialog', 'aria-label': 'Fernhill help' })
          .class(css(web.panel))
          .on(
            'keydown',
            ({ key }: { readonly key: string }) =>
              key === 'Escape' ? Message.Closed() : undefined,
            { preventDefault: false },
          )
          .onMount(scrollTopOnChange({ view: `${model.view}-${model.article}` }))
          .children(
            model.view === 'home'
              ? h.div
                  .class(css(web.panelHeader))
                  .children(h.h2.class(css(web.panelTitle)).children('Fernhill help'))
              : h.div.class(css(web.panelHeader, web.panelHeaderBack)).children(
                  h.button
                    .attrs({ type: 'button', 'data-focus': 'back' })
                    .class(
                      css(
                        blockChrome.button,
                        blockChrome.h8,
                        blockChrome.ghostOnFg,
                        blockChrome.semibold,
                        blockChromeWeb.interactive,
                        blockChromeWeb.buttonReset,
                      ),
                    )
                    .on('click', Message.Back())
                    .children(Icon(h, { icon: ChevronLeft, size: 16 }), 'Back'),
                ),
            activePane(),
          )
      : null;

    return h.section
      .attr('aria-label', 'Fernhill with a help launcher')
      .class(css(web.shell), h.props.className)
      .onMount(focusMover({ seq: model.focusSeq, target: model.focusTarget }))
      .children(
        widgetPageView(h),
        panel,
        h.button
          .attrs({
            type: 'button',
            'data-focus': 'launcher',
            'aria-label': model.unread > 0 ? `Help, ${model.unread} unread` : 'Help',
            'aria-expanded': model.open ? 'true' : 'false',
            'aria-controls': 'support-widget-panel',
          })
          .class(css(web.launcher))
          .on('click', Message.Toggled())
          .children(
            Icon(h, { icon: model.open ? X : MessageCircle, size: 20 }),
            model.unread > 0 && !model.open
              ? h.span
                  .attr('aria-hidden', 'true')
                  .class(css(web.launcherBadge))
                  .children(String(model.unread))
              : null,
          ),
      );
  },
});

/**
 * Help launcher: open help from the corner of an app page, search articles,
 * read one or chat with the team.
 */
export function BlockSupportWidget<M>(h: Html.H<M>, options: BlockSupportWidgetOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
