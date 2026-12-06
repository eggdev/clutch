import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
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
import { Button } from '@repo/design-system/ui/native/button';
import { DropdownMenu } from '@repo/design-system/ui/native/dropdown-menu';
import { Icon } from '@repo/design-system/ui/native/icon';
import { StopGlyph } from '@repo/design-system/ui/native/internal/agent-kit';
import { field, groups } from '@repo/design-system/ui/native/internal/block-agent-memory-notes';
import { RollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { agentKit } from '@repo/design-system/ui/native/styles/agent-kit';
import { blockAgentMemory } from '@repo/design-system/ui/native/styles/block-agent-memory';
import { Switch } from '@repo/design-system/ui/native/switch';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Plus, Search, Sparkles, Undo2, X } from 'lucide';

type H = ThemedH<typeof Message.Type>;

const header = (h: H, model: MemoryModel, used: number) => {
  const kit = agentKit(h.reads.theme);
  const s = blockAgentMemory(h.reads.theme);
  return h.view.style(s.header.view).children(
    h.view.style(kit.headerText.view).children(
      h.text
        .prop('accessibilityRole', 'header')
        .style({ ...kit.title.text, ...s.title.text })
        .children('What Fern remembers'),
      h.text.style(kit.sub.text).children('Notes Fern keeps about you between chats.'),
    ),
    h.view.style(s.gauge.view).children(
      h.view
        .style(s.gaugeRow.view)
        .children(
          h.text.style(s.gaugeLabel.text).children('Memory used'),
          RollingNumber(h, { key: 'memory-used', text: `${used}%` }).style(s.gaugeValue.text),
        ),
      h.view
        .prop('accessibilityElementsHidden', true)
        .prop('importantForAccessibility', 'no-hide-descendants')
        .style(s.meter.view)
        .children(
          CATEGORIES.filter((c) => countOf(model.notes, c.id) > 0).map((c) =>
            h.view.key(`meter-${c.id}`).style({
              ...s.bar.view,
              ...(!model.useMemories && s.barOff.view),
              width: countOf(model.notes, c.id) * 9,
              backgroundColor: toneColors[c.tone].solid,
            }),
          ),
        ),
      h.view
        .prop('accessibilityLabel', 'Categories')
        .style(s.legend.view)
        .children(
          CATEGORIES.map((c) =>
            h.view
              .key(`legend-${c.id}`)
              .style(s.legendItem.view)
              .children(
                h.view.style({
                  ...kit.dot.view,
                  ...kit.dot15.view,
                  backgroundColor: toneColors[c.tone].solid,
                }),
                h.text.style(s.legend.text).children(c.id),
              ),
          ),
        ),
    ),
  );
};

const toggles = (h: H, model: MemoryModel) => {
  const s = blockAgentMemory(h.reads.theme);
  return h.view.style(s.toggles.view).children(
    h.view.style(s.toggle.view).children(
      h.text.style(s.toggle.text).children('Use saved memories'),
      Switch(h, {
        key: 'memory-saved',
        checked: model.useMemories,
        onCheckedChange: (on) => Message.UseMemories({ on }),
        attrs: { 'aria-label': 'Use saved memories' },
      }),
    ),
    h.view.style(s.toggle.view).children(
      h.text.style(s.toggle.text).children('Use chat history'),
      Switch(h, {
        key: 'memory-history',
        checked: model.useHistory,
        onCheckedChange: (on) => Message.UseHistory({ on }),
        attrs: { 'aria-label': 'Use chat history' },
      }),
    ),
  );
};

const filterButton = (h: H, model: MemoryModel, id: string) => {
  const s = blockAgentMemory(h.reads.theme);
  const kit = agentKit(h.reads.theme);
  const on = model.filter === id;
  const cat = id === 'All' ? null : categoryOf(id);
  const count = countOf(model.notes, id);
  const text = { ...s.filter.text, ...(on && s.filterOn.text) };
  return Pressable(h, {
    onPress: Message.Filtered({ cat: id }),
    props: { pressedStyle: { opacity: 0.7 } },
  })
    .key(`filter-${id}`)
    .prop('accessible', true)
    .prop('accessibilityRole', 'button')
    .prop('accessibilityLabel', `${id}, ${count}`)
    .prop('accessibilityState', { selected: on })
    .style({ ...s.filter.view, ...(on && s.filterOn.view) })
    .children(
      cat === null
        ? null
        : h.view.style({
            ...kit.dot.view,
            ...kit.dot15.view,
            backgroundColor: toneColors[cat.tone].solid,
          }),
      h.text.style(text).children(id),
      h.text.style(s.filterCount.text).children(String(count)),
    );
};

const filters = (h: H, model: MemoryModel) => {
  const s = blockAgentMemory(h.reads.theme);
  const { theme } = h.reads;
  return h.view
    .prop('accessibilityLabel', 'Filter notes')
    .style(s.filters.view)
    .children(
      ['All', ...CATEGORIES.map((c) => c.id)].map((id) => filterButton(h, model, id)),
      Button(h, {
        variant: 'ghost',
        size: 'sm',
        onPress: Message.SearchToggled(),
        label: model.searching ? 'Close search' : 'Search',
      })
        .key('memory-search-toggle')
        .prop('accessibilityState', { expanded: model.searching })
        .children(Icon(h, { icon: model.searching ? X : Search, size: 14, color: theme.fgMuted })),
    );
};

const search = (h: H, model: MemoryModel) => {
  const s = blockAgentMemory(h.reads.theme);
  return model.searching
    ? h.view
        .key('memory-search')
        .style(s.searchRow.view)
        .children(
          field(h, s.field.view)
            .prop('accessibilityLabel', 'Search notes')
            .prop('placeholder', 'Search notes')
            .prop('autoFocus', true)
            .prop('returnKeyType', 'search')
            .value(model.query)
            .on('input', ({ value }: { readonly value: string }) => Message.Queried({ value })),
        )
    : null;
};

/** One button for Save and Stop, so focus stays on it while the note is written. */
const suggestion = (h: H, model: MemoryModel, suggested: boolean) => {
  const saving = model.saving === 'live';
  if (!model.useHistory || (suggested && !saving)) {
    return null;
  }
  const s = blockAgentMemory(h.reads.theme);
  const { theme } = h.reads;
  const writing = model.tick <= LEAD ? "Reading today's chat" : 'Writing the note';
  const label = saving ? writing : `Save from today's chat: ${SUGGESTION.text}`;
  return Pressable(h, {
    onPress: saving ? Message.Stopped() : Message.SaveStarted(),
    props: { pressedStyle: { opacity: 0.7 } },
  })
    .key('suggestion')
    .prop('accessible', true)
    .prop('accessibilityRole', 'button')
    .prop('accessibilityLabel', saving ? `${label}, Stop` : label)
    .style(s.suggestion.view)
    .children(
      Icon(h, { icon: Sparkles, size: 14, color: theme.accent }),
      saving
        ? h.text.style(s.suggestionText.text).children(label)
        : h.text
            .style(s.suggestionText.text)
            .children(
              h.text.style(s.suggestionStrong.text).children("Save from today's chat:"),
              ` ${SUGGESTION.text}`,
            ),
      saving
        ? h.view
            .style(s.suggestionStop.view)
            .children(
              StopGlyph(h, theme.fg, 8),
              h.text.style(s.suggestionStop.text).children('Stop'),
            )
        : null,
    );
};

const list = (h: H, model: MemoryModel, visible: ReturnType<typeof visibleNotes>) => {
  const s = blockAgentMemory(h.reads.theme);
  const { theme } = h.reads;
  return h.view
    .prop('accessibilityLabel', 'Notes')
    .style({ ...s.list.view, ...(!model.useMemories && s.listOff.view) })
    .children(
      groups(h, model, visible, SUGGESTION.cat),
      visible.length === 0 && model.saving !== 'live'
        ? h.text
            .style(s.empty.text)
            .children(model.notes.length === 0 ? 'Fern has no notes yet.' : 'No notes match.')
        : null,
      h.view
        .prop('accessibilityLiveRegion', 'polite')
        .style(s.status.view)
        .children(
          h.text.style(s.status.text).children(model.status),
          model.forgotten === null
            ? null
            : Button(h, {
                variant: 'ghost',
                size: 'sm',
                onPress: Message.Restored(),
                label: 'Undo',
              })
                .key('memory-undo')
                .children(Icon(h, { icon: Undo2, size: 14, color: theme.fg })),
        ),
    );
};

const adder = (h: H, model: MemoryModel) => {
  const s = blockAgentMemory(h.reads.theme);
  const { theme } = h.reads;
  const empty = model.draft.trim() === '';
  const chosen = categoryOf(model.draftCat);
  return h.view.style(s.adder.view).children(
    field(h, { ...s.field.view, ...s.adderField.view })
      .prop('accessibilityLabel', 'A note for Fern to remember')
      .prop('placeholder', 'Add something for Fern to remember')
      .prop('returnKeyType', 'done')
      .prop('submitBehavior', 'submit')
      .value(model.draft)
      .on('input', ({ value }: { readonly value: string }) => Message.DraftTyped({ value }))
      .on('submit', () => Message.Added()),
    DropdownMenu(h, {
      key: 'memory-category',
      trigger: { label: chosen.add, variant: 'outline' },
      nodes: [
        menuRadioGroup(
          { value: model.draftCat, onValueChange: (cat: string) => Message.DraftCategory({ cat }) },
          ...CATEGORIES.map((c) => menuRadioItem({ value: c.id, label: c.add }, c.add)),
        ),
      ],
    }),
    Button(h, {
      variant: 'primary',
      onPress: Message.Added(),
      label: 'Add',
      disabled: empty,
    }).children(Icon(h, { icon: Plus, size: 14, color: theme.onAccent })),
  );
};

const Control = Native.component({ ...memorySpec, reads: nativeThemeReads }).make({
  ...memoryState,
  view: (h, model) => {
    const kit = agentKit(h.reads.theme);
    const s = blockAgentMemory(h.reads.theme);
    const visible = visibleNotes(model.notes, model.filter, model.query);
    const used = model.useMemories ? Math.round((model.notes.length / CAPACITY) * 100) : 0;
    const suggested = model.notes.some((n) => n.text === SUGGESTION.text);
    return h.view
      .prop('accessibilityLabel', 'Assistant memory')
      .style({ ...kit.surface.view, ...s.surface.view })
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
 * that is written word by word from an Effect stream until Stop.
 */
export function AgentMemory<M>(h: ThemedH<M>, options: AgentMemoryOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      wordMs: options.wordMs ?? defaultMemoryWordMs,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
  });
}
