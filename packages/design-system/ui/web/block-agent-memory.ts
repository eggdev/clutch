import { toneColors } from '@repo/design-system/ui/agent-kit';
import {
  CAPACITY,
  CATEGORIES,
  LEAD,
  SUGGESTION,
  categoryOf,
  countOf,
  visibleNotes,
} from '@repo/design-system/ui/block-agent-memory-data';
import { defaultMemoryWordMs } from '@repo/design-system/ui/block-agent-memory-options';
import type { AgentMemoryOptions } from '@repo/design-system/ui/block-agent-memory-options';
import {
  MemoryMessage as Message,
  memorySpec,
  memoryState,
} from '@repo/design-system/ui/block-agent-memory-state';
import type { MemoryModel } from '@repo/design-system/ui/block-agent-memory-state';
import { menuRadioGroup, menuRadioItem } from '@repo/design-system/ui/menu-nodes';
import { agentKit as kit } from '@repo/design-system/ui/styles/agent-kit';
import { blockAgentMemory as styles } from '@repo/design-system/ui/styles/block-agent-memory';
import { DropdownMenu } from '@repo/design-system/ui/web/dropdown-menu';
import { Icon } from '@repo/design-system/ui/web/icon';
import { StopGlyph, agentButton, css } from '@repo/design-system/ui/web/internal/agent-kit';
import { agentKitWeb as kitWeb } from '@repo/design-system/ui/web/internal/agent-kit.stylex';
import { field, groups } from '@repo/design-system/ui/web/internal/block-agent-memory-notes';
import { blockAgentMemoryWeb as web } from '@repo/design-system/ui/web/internal/block-agent-memory.stylex';
import { FocusOnMount } from '@repo/design-system/ui/web/internal/inline-edit-focus';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { Switch } from '@repo/design-system/ui/web/switch';
import { Html } from 'effect/ui/html';
import { ChevronDown, Plus, Search, Sparkles, Undo2, X } from 'lucide';

type H = Html.H<typeof Message.Type>;
type Model = MemoryModel;

const header = (h: H, model: Model, used: number) =>
  h.header.class(css(styles.header)).children(
    h.div
      .class(css(kit.headerText))
      .children(
        h.h2.class(css(kit.title, styles.title, web.title)).children('What Fern remembers'),
        h.p.class(css(kit.sub)).children('Notes Fern keeps about you between chats.'),
      ),
    h.div.class(css(styles.gauge)).children(
      h.div.class(css(styles.gaugeRow)).children(
        h.span.class(css(styles.gaugeLabel)).children('Memory used'),
        RollingNumber(h, {
          key: 'memory-used',
          text: `${used}%`,
          className: css(styles.gaugeValue),
        }),
      ),
      h.div
        .attr('aria-hidden', 'true')
        .class(css(styles.meter))
        .children(
          CATEGORIES.filter((c) => countOf(model.notes, c.id) > 0).map((c) =>
            h.span
              .key(`meter-${c.id}`)
              .class(css(styles.bar, web.bar, !model.useMemories && styles.barOff))
              .style({
                width: `${countOf(model.notes, c.id) * 9}px`,
                backgroundColor: toneColors[c.tone].solid,
              }),
          ),
        ),
      h.ul
        .attr('aria-label', 'Categories')
        .class(css(styles.legend))
        .children(
          CATEGORIES.map((c) =>
            h.li
              .key(`legend-${c.id}`)
              .class(css(styles.legendItem))
              .children(
                h.span
                  .attr('aria-hidden', 'true')
                  .class(css(kit.dot, kit.dot15))
                  .style({ backgroundColor: toneColors[c.tone].solid }),
                c.id,
              ),
          ),
        ),
    ),
  );

const toggles = (h: H, model: Model) =>
  h.div.class(css(styles.toggles)).children(
    h.label.class(css(styles.toggle, web.toggle)).children(
      'Use saved memories',
      Switch(h, {
        key: 'memory-saved',
        checked: model.useMemories,
        onCheckedChange: (on) => Message.UseMemories({ on }),
        attrs: { 'aria-label': 'Use saved memories' },
      }),
    ),
    h.label.class(css(styles.toggle, web.toggle)).children(
      'Use chat history',
      Switch(h, {
        key: 'memory-history',
        checked: model.useHistory,
        onCheckedChange: (on) => Message.UseHistory({ on }),
        attrs: { 'aria-label': 'Use chat history' },
      }),
    ),
  );

const filterButton = (h: H, model: Model, id: string) => {
  const on = model.filter === id;
  const cat = id === 'All' ? null : categoryOf(id);
  return h.button
    .key(`filter-${id}`)
    .attr('type', 'button')
    .attr('aria-pressed', on ? 'true' : 'false')
    .class(css(styles.filter, web.press, on && styles.filterOn, on && web.filterOn))
    .on('click', Message.Filtered({ cat: id }))
    .children(
      cat === null
        ? null
        : h.span
            .attr('aria-hidden', 'true')
            .class(css(kit.dot, kit.dot15))
            .style({ backgroundColor: toneColors[cat.tone].solid }),
      id,
      h.span.class(css(styles.filterCount)).children(String(countOf(model.notes, id))),
    );
};

const filters = (h: H, model: Model) =>
  h.div
    .attr('role', 'group')
    .attr('aria-label', 'Filter notes')
    .class(css(styles.filters))
    .children(
      ['All', ...CATEGORIES.map((c) => c.id)].map((id) => filterButton(h, model, id)),
      agentButton(h, {
        variant: 'ghost',
        height: 8,
        pad: 3,
        extra: [styles.searchToggle, web.medium],
      })
        .key('memory-search-toggle')
        .attr('aria-expanded', model.searching ? 'true' : 'false')
        .on('click', Message.SearchToggled())
        .children(
          Icon(h, { icon: model.searching ? X : Search, size: 14 }),
          model.searching ? 'Close search' : 'Search',
        ),
    );

const search = (h: H, model: Model) =>
  model.searching
    ? h.div
        .key('memory-search')
        .class(css(styles.searchRow))
        .children(
          field(h, styles.field)
            .attr('aria-label', 'Search notes')
            .attr('placeholder', 'Search notes')
            .attr('autocomplete', 'off')
            .value(model.query)
            .onMount(FocusOnMount({}))
            .on('input', ({ value }: { readonly value: string }) => Message.Queried({ value }))
            .on(
              'keydown',
              ({ key }: { readonly key: string }) =>
                key === 'Escape' ? Message.SearchToggled() : undefined,
              { preventDefault: true },
            ),
        )
    : null;

/** One button for Save and Stop, so focus stays on it while the note is written. */
const suggestion = (h: H, model: Model, suggested: boolean) => {
  const saving = model.saving === 'live';
  if (!model.useHistory || (suggested && !saving)) {
    return null;
  }
  return h.button
    .key('suggestion')
    .attr('type', 'button')
    .attr('title', saving ? 'Stop (Escape)' : undefined)
    .class(css(styles.suggestion, web.press))
    .on('click', saving ? Message.Stopped() : Message.SaveStarted())
    .children(
      Icon(h, {
        icon: Sparkles,
        size: 14,
        color: 'var(--accent)',
        className: css(kitWeb.noShrink),
      }),
      saving
        ? h.span
            .class(css(styles.suggestionText, kitWeb.truncate))
            .children(model.tick <= LEAD ? "Reading today's chat" : 'Writing the note')
        : h.span
            .class(css(styles.suggestionText, kitWeb.truncate))
            .children(
              h.strong.class(css(styles.suggestionStrong)).children("Save from today's chat:"),
              ` ${SUGGESTION.text}`,
            ),
      saving ? h.span.class(css(styles.suggestionStop)).children(StopGlyph(h, 8), 'Stop') : null,
    );
};

const list = (h: H, model: Model, visible: ReturnType<typeof visibleNotes>) =>
  h.div
    .attr('role', 'region')
    .attr('aria-label', 'Notes')
    .attr('tabindex', '0')
    .class(css(styles.list, web.list, !model.useMemories && styles.listOff))
    .children(
      groups(h, model, visible, SUGGESTION.cat),
      visible.length === 0 && model.saving !== 'live'
        ? h.p
            .class(css(styles.empty))
            .children(model.notes.length === 0 ? 'Fern has no notes yet.' : 'No notes match.')
        : null,
      h.div
        .attr('role', 'status')
        .class(css(styles.status))
        .children(
          model.status,
          model.forgotten === null
            ? null
            : agentButton(h, {
                variant: 'ghost',
                height: 7,
                pad: 2,
                ink: true,
                extra: [web.small],
              })
                .key('memory-undo')
                .on('click', Message.Restored())
                .children(Icon(h, { icon: Undo2, size: 14 }), 'Undo'),
        ),
    );

const adder = (h: H, model: Model) => {
  const empty = model.draft.trim() === '';
  const chosen = categoryOf(model.draftCat);
  return h.form
    .attr('aria-label', 'Add a note')
    .class(css(styles.adder))
    .on('submit', Message.Added(), { preventDefault: true })
    .children(
      field(h, styles.field, styles.adderField)
        .attr('aria-label', 'A note for Fern to remember')
        .attr('placeholder', 'Add something for Fern to remember')
        .attr('autocomplete', 'off')
        .value(model.draft)
        .on('input', ({ value }: { readonly value: string }) => Message.DraftTyped({ value })),
      DropdownMenu(h, {
        key: 'memory-category',
        align: 'end',
        className: css(web.menu),
        trigger: agentButton(h, {
          variant: 'outline',
          height: 10,
          pad: 3,
          ink: true,
          extra: [styles.category, web.normal],
        })
          .attr('aria-label', `Category: ${chosen.add}`)
          .children(chosen.add, Icon(h, { icon: ChevronDown, size: 16, color: 'var(--fg-muted)' })),
        nodes: [
          menuRadioGroup(
            {
              value: model.draftCat,
              onValueChange: (cat: string) => Message.DraftCategory({ cat }),
            },
            ...CATEGORIES.map((c) => menuRadioItem({ value: c.id, label: c.add }, c.add)),
          ),
        ],
      }),
      agentButton(h, { variant: 'primary', height: 10, pad: 4, disabled: empty })
        .attr('type', 'submit')
        .attr('disabled', empty ? '' : undefined)
        .children(Icon(h, { icon: Plus, size: 14 }), 'Add'),
    );
};

const Control = Html.component(memorySpec).make({
  ...memoryState,
  view: (h, model) => {
    const saving = model.saving === 'live';
    const visible = visibleNotes(model.notes, model.filter, model.query);
    const used = model.useMemories ? Math.round((model.notes.length / CAPACITY) * 100) : 0;
    const suggested = model.notes.some((n) => n.text === SUGGESTION.text);
    const escape = ({ key }: { readonly key: string }) =>
      key === 'Escape' && saving ? Message.Stopped() : undefined;

    return h.section
      .attr('aria-label', 'Assistant memory')
      .class(css(kit.surface, styles.surface), h.props.className)
      .on('keydown', escape, { preventDefault: false })
      .children(
        header(h, model, used),
        toggles(h, model),
        filters(h, model),
        search(h, model),
        suggestion(h, model, suggested),
        list(h, model, visible),
        adder(h, model),
      );
  },
});

/**
 * What Fern remembers: notes in four categories to filter, search, edit, forget
 * with Undo, or add, two switches for what Fern may use, and a suggested note
 * that is written word by word from an Effect stream until Stop or Escape.
 */
export function AgentMemory<M>(h: Html.H<M>, options: AgentMemoryOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      wordMs: options.wordMs ?? defaultMemoryWordMs,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
  });
}
