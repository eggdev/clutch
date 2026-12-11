import { toneColors } from '@repo/design-system/ui/agent-kit';
import {
  BADGE,
  KINDS,
  plainAnswer,
  splitMatch,
  textOf,
} from '@repo/design-system/ui/block-ai-search-bar-data';
import type { Entry } from '@repo/design-system/ui/block-ai-search-bar-data';
import type { BlockAiSearchBarOptions } from '@repo/design-system/ui/block-ai-search-bar-options';
import {
  SearchMessage as Message,
  searchKey,
  searchSpec,
  searchState,
  searchView,
} from '@repo/design-system/ui/block-ai-search-bar-state';
import { blockAiSearchBar as styles } from '@repo/design-system/ui/styles/block-ai-search-bar';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { textField } from '@repo/design-system/ui/styles/text-field';
import { CopyButton } from '@repo/design-system/ui/web/copy-button';
import { Icon } from '@repo/design-system/ui/web/icon';
import { Caret, StopGlyph, agentButton, css } from '@repo/design-system/ui/web/internal/agent-kit';
import { searchFocusMover } from '@repo/design-system/ui/web/internal/block-ai-search-bar-mount';
import { blockAiSearchBarWeb as web } from '@repo/design-system/ui/web/internal/block-ai-search-bar.stylex';
import * as stylex from '@stylexjs/stylex';
import { Match } from 'effect';
import type { View as Ui } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Clock, Search, Sparkles, X } from 'lucide';

type H = Html.H<typeof Message.Type>;
type View = ReturnType<typeof searchView>;
type Body = (Ui.Content<typeof Message.Type, never> | string)[];

const optionId = (i: number) => `search-option-${i}`;
const MARK = `color-mix(in oklab, ${toneColors.amber.solid} 20%, transparent)`;

const title = (h: H, text: string, query: string) => {
  const { before, match, after } = splitMatch(text, query);
  return match === ''
    ? [text]
    : [
        before,
        h.mark
          .class(css(styles.mark))
          .style({ backgroundColor: MARK, color: 'var(--fg)' })
          .children(match),
        after,
      ];
};

const rowBody = (h: H, e: Entry, query: string) =>
  Match.value(e).pipe(
    Match.discriminator('type')('record', (entry) => {
      const badge = BADGE[entry.record.kind];
      return [
        h.span
          .class(css(styles.rowText))
          .children(
            h.span
              .class(css(styles.rowTitle, web.truncate))
              .children(...title(h, entry.record.title, query)),
            h.span.class(css(styles.rowMeta, web.truncate)).children(entry.record.meta),
          ),
        h.span
          .class(css(styles.badge))
          .style({ backgroundColor: badge.wash, color: badge.ink })
          .children(badge.label),
      ];
    }),
    Match.discriminator('type')('ask', () => [
      Icon(h, {
        icon: Sparkles,
        size: 16,
        color: 'var(--accent)',
        className: css(styles.rowIcon),
      }),
      h.span
        .class(css(styles.rowText, styles.rowTitle, web.truncate))
        .children(`Ask Fernhill about “${query.trim()}”`),
      h.kbd.class(css(styles.kbd)).children('Enter'),
    ]),
    Match.orElse((entry) => [
      Icon(h, {
        icon: entry.type === 'recent' ? Clock : Search,
        size: 16,
        color: 'var(--fg-muted)',
        className: css(styles.rowIcon),
      }),
      h.span.class(css(styles.rowText, styles.rowTitle, web.truncate)).children(entry.query),
    ]),
  );

const row = (h: H, e: Entry, i: number, active: boolean, query: string) =>
  h.div
    .key(`row-${i}-${e.type}-${textOf(e)}`)
    .attr('id', optionId(i))
    .attr('role', 'option')
    .attr('aria-selected', active ? 'true' : 'false')
    .class(
      css(styles.row, web.row, e.type === 'record' && styles.rowRecord, active && styles.rowActive),
    )
    .on('pointermove', Message.Hovered({ index: i }))
    .on('click', Message.Chose({ index: i }))
    .children(...rowBody(h, e, query));

const label = (h: H, text: string) =>
  h.p.key(`label-${text}`).attr('role', 'presentation').class(css(styles.label)).children(text);

const list = (h: H, v: View, active: number) => {
  const out: Body = [];
  const at = (e: Entry, i: number) => row(h, e, i, active === i, v.query);
  if (!v.searching) {
    out.push(label(h, 'Recent'));
    for (const [i, e] of v.entries.entries()) {
      if (e.type === 'recent') {
        out.push(at(e, i));
      }
    }
    out.push(label(h, 'Try'));
    for (const [i, e] of v.entries.entries()) {
      if (e.type === 'try') {
        out.push(at(e, i));
      }
    }
    return out;
  }
  const ask = v.entries[0];
  if (ask !== undefined) {
    out.push(h.div.key('ask-wrap').class(css(styles.askWrap)).children(at(ask, 0)));
  }
  for (const kind of KINDS) {
    const inKind = v.entries
      .map((e, i) => ({ e, i }))
      .filter(({ e }) => e.type === 'record' && e.record.kind === kind);
    if (inKind.length > 0) {
      out.push(label(h, kind), ...inKind.map(({ e, i }) => at(e, i)));
    }
  }
  if (v.found.length === 0) {
    out.push(
      h.p.key('empty').class(css(styles.empty)).children('No records match. Ask Fernhill instead.'),
    );
  }
  return out;
};

const answerBody = (h: H, v: View) => {
  const body: Body = [];
  for (const [i, p] of v.shown.entries()) {
    if ('t' in p) {
      body.push(p.t);
    } else {
      const record = v.found[p.c - 1];
      body.push(
        h.span
          .key(`c-${i}`)
          .class(css(web.nowrap))
          .children(
            h.button
              .key(`cite-${p.c}`)
              .attr('type', 'button')
              .attr('aria-label', `Record ${p.c}: ${record?.title ?? ''}`)
              .class(css(styles.cite, web.cite))
              .on('click', Message.Hovered({ index: p.c }))
              .children(String(p.c)),
          ),
        ' ',
      );
    }
  }
  if (v.running && v.shown.length > 0) {
    body.push(Caret(h));
  }
  return body;
};

const answerCard = (h: H, v: View, model: { answer: string }) =>
  model.answer === 'none'
    ? ''
    : h.div
        .key('answer')
        .class(css(styles.answer, web.answer))
        .children(
          Icon(h, {
            icon: Sparkles,
            size: 16,
            color: 'var(--accent)',
            className: css(styles.answerIcon, v.running && v.shown.length === 0 && web.pulse),
          }),
          h.p
            .attr('aria-live', 'polite')
            .class(css(styles.answerText))
            .children(
              v.shown.length === 0
                ? [h.span.class(css(styles.reading)).children('Reading records')]
                : answerBody(h, v),
            ),
          h.div.class(css(styles.answerActions)).children(
            v.running
              ? agentButton(h, { variant: 'ghost', height: 7, square: true, extra: [styles.sq7] })
                  .key('stop')
                  .attr('aria-label', 'Stop the answer')
                  .on('click', Message.Stopped())
                  .children(StopGlyph(h))
              : CopyButton(h, {
                  key: 'copy-answer',
                  value: plainAnswer(v.pieces),
                  label: 'Copy the answer',
                  variant: 'plain',
                }),
            agentButton(h, { variant: 'ghost', height: 7, square: true, extra: [styles.sq7] })
              .key('dismiss')
              .attr('aria-label', 'Dismiss the answer')
              .on('click', Message.Dismissed())
              .children(Icon(h, { icon: X, size: 14 })),
          ),
        );

const Control = Html.component(searchSpec).make({
  ...searchState,
  view: (h, model) => {
    const v = searchView(model);
    const hasActive = model.active >= 0 && model.active < v.entries.length;
    return h.section
      .attr('aria-label', 'Search with answers')
      .class(css(blockChrome.card), h.props.className)
      .on('keydown', ({ key }) => (key === 'Escape' ? Message.Escaped() : undefined), {
        preventDefault: false,
      })
      .children(
        h.div
          .class(css(styles.header))
          .onMount(searchFocusMover({ seq: model.focusSeq, target: 'input' }))
          .children(
            Icon(h, {
              icon: Search,
              size: 16,
              color: 'var(--fg-muted)',
              className: css(styles.searchIcon),
            }),
            h.input
              .class(stylex.props(textField.field, styles.field).className ?? '')
              .attr('data-focus', 'input')
              .attr('role', 'combobox')
              .attr('aria-label', 'Search Fernhill')
              .attr('aria-expanded', 'true')
              .attr('aria-controls', 'search-listbox')
              .attr('aria-autocomplete', 'list')
              .attr('aria-activedescendant', hasActive ? optionId(model.active) : undefined)
              .attr('placeholder', 'Search patients, bookings and guides')
              .attr('autocomplete', 'off')
              .attr('spellcheck', 'false')
              .value(v.query)
              .on('input', ({ value }) => Message.Typed({ value }))
              .on('keydown', ({ key }) => searchKey(key), { preventDefault: true }),
            v.searching
              ? agentButton(h, { variant: 'ghost', height: 7, square: true, extra: [styles.sq7] })
                  .key('clear')
                  .attr('aria-label', 'Clear the search')
                  .on('click', Message.Cleared())
                  .children(Icon(h, { icon: X, size: 14 }))
              : '',
          ),
        h.div.class(css(styles.body)).children(
          answerCard(h, v, model),
          h.div
            .attr('id', 'search-listbox')
            .attr('role', 'listbox')
            .attr('aria-label', v.searching ? 'Results' : 'Suggestions')
            .children(list(h, v, model.active)),
        ),
        h.p.attr('role', 'status').class(css(styles.footer)).children(v.footer),
      );
  },
});

/**
 * Search with answers: search patients, bookings and guides as you type, and
 * ask for a short cited answer above the results. The answer is canned text
 * built from the records that matched, arriving one word at a time on a beat
 * the model asks for only while it runs. Escape stops it, then dismisses it,
 * then clears the search. The box is a combobox: the arrows move, Enter
 * opens, Escape clears.
 */
export function BlockAiSearchBar<M>(h: Html.H<M>, options: BlockAiSearchBarOptions = {}) {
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
