import { SUGGESTIONS } from '@repo/design-system/ui/block-ai-composer-data';
import type { BlockAiComposerOptions } from '@repo/design-system/ui/block-ai-composer-options';
import {
  ComposerMessage as Message,
  composerSpec,
  composerState,
  composerView,
} from '@repo/design-system/ui/block-ai-composer-state';
import type { ComposerModel } from '@repo/design-system/ui/block-ai-composer-state';
import { SUCCESS } from '@repo/design-system/ui/block-reply-data';
import { agentKit } from '@repo/design-system/ui/styles/agent-kit';
import { blockAiComposer as styles } from '@repo/design-system/ui/styles/block-ai-composer';
import { textField } from '@repo/design-system/ui/styles/text-field';
import { Icon } from '@repo/design-system/ui/web/icon';
import { css, srOnly } from '@repo/design-system/ui/web/internal/agent-kit';
import { replyPanel } from '@repo/design-system/ui/web/internal/block-ai-composer-reply';
import {
  chips,
  listbox,
  toolbar,
} from '@repo/design-system/ui/web/internal/block-ai-composer-toolbar';
import { blockAiComposerWeb as web } from '@repo/design-system/ui/web/internal/block-ai-composer.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Sparkles } from 'lucide';

type KeyInfo = {
  readonly key: string;
  readonly shift: boolean;
  readonly composing: boolean;
};

/** The keys of the open `/command` or `@mention` list. */
const listKey = (e: KeyInfo, pick: number) => {
  if (e.key === 'ArrowDown') {
    return Message.Moved({ delta: 1 });
  }
  if (e.key === 'ArrowUp') {
    return Message.Moved({ delta: -1 });
  }
  if (e.key === 'Enter' || e.key === 'Tab') {
    return Message.Chose({ index: pick });
  }
  return e.key === 'Escape' ? Message.Dismissed() : undefined;
};

/** Enter sends; with nothing to send, or while a reply streams, it does nothing (and keeps the line from breaking). */
const enter = (model: ComposerModel, busy: boolean) =>
  model.draft.trim() === '' || busy ? Message.Moved({ delta: 0 }) : Message.Submitted();

/** What a key in the field does: pick from the list, stop a reply, or send. */
const composerKey = (e: KeyInfo, model: ComposerModel, menuOpen: boolean, busy: boolean) => {
  if (e.composing) {
    return;
  }
  const picked = menuOpen ? listKey(e, model.pick) : undefined;
  const stop = e.key === 'Escape' && busy ? Message.Stopped() : undefined;
  const send = e.key === 'Enter' && !e.shift ? enter(model, busy) : undefined;
  return picked ?? stop ?? send;
};

const Control = Html.component(composerSpec).make({
  ...composerState,
  view: (h, model) => {
    const v = composerView(model);
    const { busy, menuOpen } = v;
    return h.section
      .attr('aria-label', 'Prompt box')
      .class(css(agentKit.surface, styles.section), h.props.className)
      .on(
        'keydown',
        ({ key }: { readonly key: string }) =>
          key === 'Escape' && busy ? Message.Stopped() : undefined,
        {
          preventDefault: false,
        },
      )
      .children(
        h.h2
          .class(css(styles.title, web.tight))
          .children(
            Icon(h, { icon: Sparkles, size: 20, color: SUCCESS }),
            'What should Fern help with today?',
          ),
        h.form
          .class(css(styles.form))
          .on('submit', Message.Submitted(), { preventDefault: true })
          .children(
            h.textarea
              .class(
                stylex.props(textField.field, textField['multiline'], web.field, styles.field)
                  .className ?? '',
              )
              .attr('aria-label', 'Message Fern')
              .attr('placeholder', 'Ask anything. Type / for commands or @ to mention someone')
              .attr('rows', '1')
              .attr('role', 'combobox')
              .attr('aria-autocomplete', 'list')
              .attr('aria-expanded', menuOpen ? 'true' : 'false')
              .attr('aria-controls', 'ai-composer-menu')
              .attr(
                'aria-activedescendant',
                menuOpen ? `ai-composer-option-${model.pick}` : undefined,
              )
              .value(model.draft)
              .on(
                'input',
                ({
                  value,
                  selectionStart,
                }: {
                  readonly value: string;
                  readonly selectionStart: number | null;
                }) => Message.Typed({ value, caret: selectionStart ?? value.length }),
              )
              .on('keydown', (e: KeyInfo) => composerKey(e, model, menuOpen, busy), {
                preventDefault: true,
              }),
            chips(h, model),
            toolbar(h, model, busy),
            menuOpen && v.token !== null ? listbox(h, model, v.token.kind, v.items) : null,
          ),
        model.phase === 'idle' ? null : replyPanel(h, model, v),
        model.phase === 'idle' && !menuOpen
          ? h.div
              .attr('role', 'group')
              .attr('aria-label', 'Suggestions')
              .class(css(styles.suggestions))
              .children(
                SUGGESTIONS.map((text) =>
                  h.button
                    .key(`suggest-${text}`)
                    .attr('type', 'button')
                    .class(css(styles.suggestion, web.suggestion))
                    .on('click', Message.Suggested({ text }))
                    .children(text),
                ),
              )
          : null,
        h.p.attr('role', 'status').class(srOnly).children(v.status),
      );
  },
});

/**
 * A prompt box: write a request with `/commands`, `@mentions` and files, pick a
 * model and an effort, and send it. There is no model behind it: a sent request
 * gets a canned reply that streams word by word, and Stop or Escape ends it.
 */
export function BlockAiComposer<M>(h: Html.H<M>, options: BlockAiComposerOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.className === undefined ? {} : { className: options.className }),
      ...(options.wordMs === undefined ? {} : { wordMs: options.wordMs }),
      ...(options.writeText === undefined ? {} : { writeText: options.writeText }),
    },
  });
}
