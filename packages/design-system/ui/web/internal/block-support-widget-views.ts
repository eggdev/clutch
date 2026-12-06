import { hueColors, withAlpha } from '@repo/design-system/ui/block-colors';
import {
  AGENT,
  EXPORTS,
  NAV,
  STATE_BADGE,
  plural,
} from '@repo/design-system/ui/block-support-widget-data';
import type { ExportArticle } from '@repo/design-system/ui/block-support-widget-data';
import { BlockSupportWidgetMessage as Message } from '@repo/design-system/ui/block-support-widget-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { Badge } from '@repo/design-system/ui/web/badge';
import { Icon } from '@repo/design-system/ui/web/icon';
import { Input } from '@repo/design-system/ui/web/input';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import {
  enterToSend,
  stickToBottom,
} from '@repo/design-system/ui/web/internal/block-support-widget-mount';
import { blockSupportWidgetWeb as web } from '@repo/design-system/ui/web/internal/block-support-widget.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { ChevronRight, MessageSquare, Search, Send, ThumbsDown, ThumbsUp, X } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

type H = Html.H<typeof Message.Type>;

function agentAvatar(h: H, small = false) {
  const agentTone = hueColors[AGENT.hue];
  return h.span
    .attr('aria-hidden', 'true')
    .class(css(web.avatar, small && web.avatarSm))
    .style({ backgroundColor: withAlpha(agentTone.fill, 0.2), color: agentTone.ink })
    .children(AGENT.initials);
}

export function widgetPageView(h: H) {
  return h.div.class(css(web.page)).children(
    h.nav
      .attr('aria-label', 'Fernhill')
      .class(css(web.nav))
      .children(
        h.span.class(css(web.navBrand)).children('Fernhill'),
        ...NAV.map((n) =>
          h.span
            .key(`nav-${n}`)
            .attr('aria-current', n === 'Exports' ? 'page' : undefined)
            .class(css(n === 'Exports' ? web.navCurrent : web.navMuted))
            .children(n),
        ),
      ),
    h.div.class(css(web.pageBody)).children(
      h.div
        .class(css(web.pageLead))
        .children(
          h.h2.class(css(blockChrome.title)).children('Scheduled exports'),
          h.p
            .class(css(blockChrome.subtitle))
            .children(
              'Harbour Street sends these on their own. A failed run stays here until it runs again.',
            ),
        ),
      h.ul.class(css(web.exportList)).children(
        EXPORTS.map((e) =>
          h.li
            .key(e.name)
            .class(css(web.exportRow))
            .children(
              h.div
                .class(css(web.exportLead))
                .children(
                  h.p.class(css(web.exportName, blockChromeWeb.truncate)).children(e.name),
                  h.p.class(css(web.exportWhen, blockChromeWeb.truncate)).children(e.when),
                ),
              Badge(h, { variant: STATE_BADGE[e.state].variant, size: 'lg', label: e.state }),
            ),
        ),
      ),
    ),
  );
}

const optionId = (i: number) => `support-widget-hit-${i}`;

export function widgetHomeView(
  h: H,
  opts: {
    readonly query: string;
    readonly pick: number;
    readonly searching: boolean;
    readonly hits: ReadonlyArray<ExportArticle>;
    readonly unread: number;
  },
) {
  return h.div
    .key('home')
    .class(css(web.pane))
    .children(
      h.div.class(css(web.homeScroll)).children(
        h.h3.class(css(web.greeting)).children('Hi Lena, how can we help?'),
        h.div.class(css(web.searchWrap)).children(
          Icon(h, { icon: Search, size: 16, className: css(web.searchIcon) }),
          Input(h, {})
            .attrs({
              type: 'search',
              role: 'combobox',
              'aria-label': 'Search help articles',
              'aria-expanded': 'true',
              'aria-controls': 'support-widget-hits',
              'aria-activedescendant': opts.pick >= 0 ? optionId(opts.pick) : undefined,
              'data-focus': 'search',
              autocomplete: 'off',
              spellcheck: 'false',
              placeholder: 'Search, like export or pause',
            })
            .class(css(web.searchInput))
            .value(opts.query)
            .on('input', ({ value }: { readonly value: string }) => Message.Typed({ value }))
            .on('keydown', ({ key }: { readonly key: string }) => {
              let msg: typeof Message.Type | undefined;
              if (key === 'ArrowDown') {
                msg = Message.Picked({ delta: 1 });
              } else if (key === 'ArrowUp') {
                msg = Message.Picked({ delta: -1 });
              } else if (key === 'Enter' && opts.pick >= 0) {
                const hit = opts.hits[opts.pick];
                if (hit !== undefined) {
                  msg = Message.Opened({ id: hit.id });
                }
              }
              return msg;
            }),
          opts.searching
            ? h.button
                .key('clear')
                .attrs({ type: 'button', 'aria-label': 'Clear search' })
                .class(
                  css(
                    blockChrome.button,
                    blockChrome.ghost,
                    blockChromeWeb.interactive,
                    blockChromeWeb.buttonReset,
                    web.clearBtn,
                  ),
                )
                .on('click', Message.Cleared())
                .children(Icon(h, { icon: X, size: 16 }))
            : null,
        ),
        opts.searching
          ? h.p
              .attr('role', 'status')
              .class(css(web.statusText))
              .children(
                opts.hits.length === 0
                  ? `No articles match "${opts.query.trim()}".`
                  : `${plural(opts.hits.length, 'article')} found`,
              )
          : null,
        h.ul
          .attrs({ id: 'support-widget-hits', role: 'listbox', 'aria-label': 'Help articles' })
          .class(css(web.hitList))
          .children(
            opts.hits.map((a, i) =>
              h.li
                .key(a.id)
                .attr('role', 'presentation')
                .children(
                  h.button
                    .attrs({
                      type: 'button',
                      id: optionId(i),
                      role: 'option',
                      'aria-selected': opts.pick === i ? 'true' : 'false',
                    })
                    .class(
                      css(
                        blockChromeWeb.interactive,
                        blockChromeWeb.buttonReset,
                        web.hitButton,
                        opts.pick === i && web.hitPicked,
                      ),
                    )
                    .on('click', Message.Opened({ id: a.id }))
                    .children(
                      h.span
                        .class(css(web.hitText))
                        .children(
                          h.span
                            .class(css(web.hitTitle, blockChromeWeb.truncate))
                            .children(a.title),
                          h.span
                            .class(css(web.hitBlurb, blockChromeWeb.truncate))
                            .children(a.blurb),
                        ),
                      Icon(h, { icon: ChevronRight, size: 16 }),
                    ),
                ),
            ),
          ),
      ),
      h.button
        .attr('type', 'button')
        .class(css(blockChromeWeb.interactive, blockChromeWeb.buttonReset, web.chatCta))
        .on('click', Message.OpenedChat())
        .children(
          h.span.class(css(web.avatarWrap)).children(
            agentAvatar(h),
            h.span
              .attr('aria-hidden', 'true')
              .class(css(web.avatarBadge))
              .children(Icon(h, { icon: MessageSquare, size: 10 })),
          ),
          h.span
            .class(css(web.hitText, web.pane))
            .children(
              h.span.class(css(web.hitTitle)).children('Chat with the team'),
              h.span.class(css(web.hitBlurb)).children('Usually replies in 4 minutes'),
            ),
          opts.unread > 0
            ? h.span
                .class(css(web.unreadPill))
                .children(
                  String(opts.unread),
                  h.span.class(css(blockChromeWeb.srOnly)).children(' unread'),
                )
            : null,
        ),
    );
}

export function widgetArticleView(h: H, article: ExportArticle | undefined, helpful: string) {
  if (!article) {
    return null;
  }
  const btnCls = css(
    blockChrome.button,
    blockChrome.h8,
    blockChrome.outline,
    blockChromeWeb.interactive,
    blockChromeWeb.buttonReset,
  );
  return h.div
    .key('article')
    .class(css(web.pane))
    .children(
      h.div
        .class(css(web.articleBody))
        .children(
          h.h3.class(css(web.greeting)).children(article.title),
          ...article.sections
            .flatMap((s) => s.body)
            .map((p, i) => h.p.key(`p${i}`).class(css(web.articleP)).children(p)),
        ),
      h.div.class(css(web.articleFooter)).children(
        helpful === ''
          ? h.span
              .key('ask')
              .class(css(web.helpfulRow))
              .children(
                h.span.class(css(web.hitBlurb)).children('Did this help?'),
                h.span.class(css(web.helpfulButtons)).children(
                  h.button
                    .attr('type', 'button')
                    .class(btnCls)
                    .on('click', Message.Helpful({ value: 'yes' }))
                    .children(Icon(h, { icon: ThumbsUp, size: 16 }), 'Yes'),
                  h.button
                    .attr('type', 'button')
                    .class(btnCls)
                    .on('click', Message.Helpful({ value: 'no' }))
                    .children(Icon(h, { icon: ThumbsDown, size: 16 }), 'No'),
                ),
              )
          : h.p
              .key('thanks')
              .attr('role', 'status')
              .class(css(web.statusText))
              .children(
                helpful === 'yes'
                  ? 'Thanks. Glad it helped.'
                  : 'Thanks. Chat with the team if you are still stuck.',
              ),
      ),
    );
}

export function widgetChatView(
  h: H,
  opts: {
    readonly chat: ReadonlyArray<{
      readonly id: string;
      readonly from: string;
      readonly text: string;
    }>;
    readonly typing: boolean;
    readonly draft: string;
  },
) {
  return h.div
    .key('chat')
    .class(css(web.pane))
    .children(
      h.div
        .attrs({ role: 'log', 'aria-label': 'Messages', 'aria-live': 'polite' })
        .class(css(web.chatLog, blockChromeWeb.noScrollbar))
        .onMount(stickToBottom({ count: opts.chat.length + (opts.typing ? 1 : 0) }))
        .children(
          ...opts.chat.map((c) =>
            h.div
              .key(c.id)
              .class(css(web.msgRow, c.from === 'me' ? web.msgMine : web.msgAgent))
              .children(
                c.from === 'agent' ? agentAvatar(h, true) : null,
                h.div
                  .class(css(web.bubble, c.from === 'me' ? web.bubbleMine : web.bubbleAgent))
                  .children(
                    h.span
                      .class(css(blockChromeWeb.srOnly))
                      .children(c.from === 'me' ? 'You: ' : `${AGENT.first}: `),
                    c.text,
                  ),
              ),
          ),
          opts.typing
            ? h.div
                .key('typing')
                .attr('role', 'status')
                .class(css(web.msgRow, web.msgAgent))
                .children(
                  agentAvatar(h, true),
                  h.span.class(css(web.typingBubble)).children(`${AGENT.first} is writing`),
                )
            : null,
        ),
      h.form
        .class(css(web.chatForm))
        .on('submit', Message.ChatSent(), { preventDefault: true })
        .children(
          h.label
            .attr('for', 'support-widget-message')
            .class(css(blockChromeWeb.srOnly))
            .children('Message the team'),
          Input(h, {})
            .attrs({
              id: 'support-widget-message',
              'data-focus': 'chat',
              autocomplete: 'off',
              placeholder: 'Write a message',
            })
            .class(css(web.chatInput))
            .value(opts.draft)
            .on('input', ({ value }: { readonly value: string }) => Message.ChatTyped({ value }))
            .onMount(enterToSend({ enabled: opts.draft.trim() !== '' })),
          h.button
            .attrs({ type: 'submit', 'aria-label': 'Send' })
            .disabled(opts.draft.trim() === '')
            .class(
              css(
                blockChrome.button,
                blockChrome.h9,
                blockChrome.primary,
                blockChromeWeb.interactive,
                blockChromeWeb.buttonReset,
                opts.draft.trim() === '' && blockChrome.disabled,
              ),
            )
            .children(Icon(h, { icon: Send, size: 16 })),
        ),
    );
}
