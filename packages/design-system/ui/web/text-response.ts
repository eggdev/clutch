import { textResponse } from '@repo/design-system/ui/styles/text-response';
import {
  failedLine,
  parseBlocks,
  refusalLine,
  stoppedLine,
  textResponseEmit,
  textResponseEvent,
  textResponseMessage,
  textResponseProps,
  textResponseSpec,
  thanksLine,
} from '@repo/design-system/ui/text-response-options';
import type { Inline, TextResponseOptions } from '@repo/design-system/ui/text-response-options';
import { Button } from '@repo/design-system/ui/web/button';
import { textResponseWeb } from '@repo/design-system/ui/web/internal/text-response.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const cls = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className ?? '';

function inline<M>(h: Html.H<M>, run: Inline, index: number) {
  const key = String(index);
  if (run.kind === 'code') {
    return h.code.key(key).class(cls(textResponse.code, textResponseWeb.code)).children(run.text);
  }
  if (run.kind === 'bold') {
    return h.strong.key(key).class(cls(textResponse.bold)).children(run.text);
  }
  if (run.kind === 'italic') {
    return h.em.key(key).class(cls(textResponse.italic)).children(run.text);
  }
  return h.span.key(key).children(run.text);
}

const Control = Html.component(textResponseSpec).make({
  init: () => ({ rated: null }),
  update: {
    Retried: ($) => $.emit(textResponseEvent.Retry()),
    Rated: ($, { rating }) =>
      $.evolve({ rated: rating }).emit(textResponseEvent.Feedback({ rating })),
  },
  view: (h, model) => {
    const { status, label, text, hasRetry, hasFeedback } = h.props;
    const blocks = parseBlocks(text);
    const prose = [];
    for (let index = 0; index < blocks.length; index++) {
      const block = blocks[index];
      if (!block) {
        continue;
      }
      if (block.kind === 'paragraph') {
        prose.push(
          h.p
            .key(`p${index}`)
            .class(cls(textResponse.paragraph, textResponseWeb.reset))
            .children(block.inlines.map((run, at) => inline(h, run, at))),
        );
        continue;
      }
      const items = [];
      const start = index;
      let item = blocks[index];
      while (item?.kind === 'item') {
        items.push(
          h.li.key(String(index)).children(item.inlines.map((run, at) => inline(h, run, at))),
        );
        item = blocks[++index];
      }
      index--;
      prose.push(
        h.ul
          .key(`list${start}`)
          .class(cls(textResponse.paragraph, textResponseWeb.list))
          .children(items),
      );
    }
    return h.div
      .class(cls(textResponse.root))
      .attr('data-status', status)
      .attr('aria-busy', status === 'streaming' ? 'true' : undefined)
      .children(
        h.p.class(cls(textResponse.label, textResponseWeb.reset)).children(label),
        status === 'refused'
          ? h.div
              .key('refused')
              .class(cls(textResponse.notice))
              .children(
                h.p
                  .class(cls(textResponse.noticeText, textResponseWeb.reset))
                  .children(refusalLine(h.props)),
                h.props.refusalAlternative
                  ? h.p
                      .key('hint')
                      .class(cls(textResponse.hint, textResponseWeb.reset))
                      .children(h.props.refusalAlternative)
                  : null,
              )
          : h.div.key('prose').class(cls(textResponse.prose)).children(prose),
        status === 'stopped'
          ? h.p
              .key('stopped')
              .class(cls(textResponse.notice, textResponse.noticeText, textResponseWeb.reset))
              .attr('role', 'status')
              .children(stoppedLine)
          : null,
        status === 'failed'
          ? h.div
              .key('failed')
              .class(cls(textResponse.notice, textResponse.failed))
              .attr('role', 'alert')
              .children(
                h.p.class(cls(textResponse.noticeText, textResponseWeb.reset)).children(failedLine),
                hasRetry
                  ? h.div
                      .key('retry')
                      .class(cls(textResponse.actions))
                      .children(
                        Button(h, {
                          variant: 'outline',
                          size: 'sm',
                          label: 'Try again',
                          onPress: textResponseMessage.Retried(),
                        }),
                      )
                  : null,
              )
          : null,
        status === 'complete' && hasFeedback
          ? h.div
              .key('feedback')
              .class(cls(textResponse.actions))
              .attr('role', 'group')
              .attr('aria-label', 'Rate this answer')
              .children(
                model.rated
                  ? h.p
                      .key('thanks')
                      .class(cls(textResponse.hint, textResponseWeb.reset))
                      .attr('role', 'status')
                      .children(thanksLine)
                  : [
                      Button(h, {
                        variant: 'outline',
                        size: 'sm',
                        label: 'Helpful',
                        onPress: textResponseMessage.Rated({ rating: 'helpful' }),
                      }).key('helpful'),
                      Button(h, {
                        variant: 'outline',
                        size: 'sm',
                        label: 'Not helpful',
                        onPress: textResponseMessage.Rated({ rating: 'not-helpful' }),
                      }).key('not-helpful'),
                    ],
              )
          : null,
      );
  },
});

/**
 * An answer with its state: an "AI-generated" label, markdown prose, and a notice for a stopped,
 * failed or refused answer. A complete answer shows rating buttons when `onFeedback` is set.
 */
export const TextResponse = <M>(h: Html.H<M>, options: TextResponseOptions<M> = {}) =>
  Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: textResponseProps(options),
    onEmit: textResponseEmit(options),
  });
