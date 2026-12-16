import * as Definition from '@features/notes/model/notes/definition';
import { LoadSpace } from '@features/notes/model/notes/load-space';
import { Command } from 'effect/ui';

export const closed = {
  mode: 'list',
  returnTo: 'list',
  selectedId: '',
  title: '',
  original: '',
  refused: false,
} as const;

export const initial: Definition.NotesModel = {
  ...closed,
  tab: 'notes',
  page: 0,
  previousPage: 0,
  searchOpen: false,
  query: '',
  previousQuery: '',
  load: 'waiting',
  pendingCount: 0,
  revision: 0,
  failures: [],
};

export function load(spaceId: string) {
  return LoadSpace.make({ spaceId }).pipe(
    Command.map((loaded) => Definition.NotesMessage.LoadedSpace({ loaded })),
  );
}

export const init = Definition.NotesDef.init(($) => $.set(initial).run(load($.props.spaceId)));
