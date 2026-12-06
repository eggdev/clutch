import type { CommandItemNode } from '@repo/design-system/ui/command-options';

/** The enabled items of the list in page order, and the same items by group. */
export type CommandStops = {
  readonly items: ReadonlyArray<CommandItemNode>;
  readonly groups: ReadonlyArray<{
    readonly id: string;
    readonly items: ReadonlyArray<CommandItemNode>;
  }>;
};

export type CommandKey = {
  readonly key: string;
  readonly ctrl: boolean;
  readonly alt: boolean;
  readonly meta: boolean;
  readonly composing: boolean;
};

export type CommandMove =
  | { readonly kind: 'highlight'; readonly value: string }
  | { readonly kind: 'choose' };

type Direction = 1 | -1;

function step(stops: CommandStops, selected: string, delta: Direction, loop: boolean) {
  const { items } = stops;
  const index = items.findIndex((item) => item.value === selected);
  const target = index + delta;
  if (loop) {
    return target < 0 ? items.at(-1) : items[target === items.length ? 0 : target];
  }
  return items[target];
}

/** Alt: the first enabled item of the next group that has one, else a single step. */
function stepGroup(stops: CommandStops, selected: string, delta: Direction, loop: boolean) {
  const at = stops.groups.findIndex((group) => group.items.some((item) => item.value === selected));
  if (at !== -1) {
    for (let index = at + delta; index >= 0 && index < stops.groups.length; index += delta) {
      const first = stops.groups[index]?.items[0];
      if (first !== undefined) {
        return first;
      }
    }
  }
  return step(stops, selected, delta, loop);
}

const highlight = (item: CommandItemNode | undefined): CommandMove | undefined =>
  item === undefined ? undefined : { kind: 'highlight', value: item.value };

/**
 * What a key does to a command, as cmdk's root decides it: the arrows, Home,
 * End (with Meta for the ends, Alt for groups, Ctrl with n/j/p/k for vim) and
 * Enter. `undefined` leaves the key to the browser.
 */
export function commandMove(
  stops: CommandStops,
  selected: string,
  event: CommandKey,
  options: { readonly loop: boolean; readonly vim: boolean },
): CommandMove | undefined {
  if (event.composing) {
    return undefined;
  }
  const move = (delta: Direction) => {
    if (event.meta) {
      return highlight(delta === 1 ? stops.items.at(-1) : stops.items[0]);
    }
    return highlight(
      event.alt
        ? stepGroup(stops, selected, delta, options.loop)
        : step(stops, selected, delta, options.loop),
    );
  };
  const vim = options.vim && event.ctrl;
  switch (event.key) {
    case 'ArrowDown': {
      return move(1);
    }
    case 'ArrowUp': {
      return move(-1);
    }
    case 'n':
    case 'j': {
      return vim ? move(1) : undefined;
    }
    case 'p':
    case 'k': {
      return vim ? move(-1) : undefined;
    }
    case 'Home': {
      return highlight(stops.items[0]);
    }
    case 'End': {
      return highlight(stops.items.at(-1));
    }
    case 'Enter': {
      return selected === '' ? undefined : { kind: 'choose' };
    }
    default: {
      return undefined;
    }
  }
}
