/** The record fields consumed by pure CRUD transitions; live Note call sites check compatibility. */
export type NoteState = {
  readonly id: string;
  readonly spaceId: string;
  readonly title: string;
  readonly createdAt: string;
  readonly updatedAt: string;
};

/** Creating again keeps the existing note, including its original title and timestamps. */
export function createdNote(
  existing: NoteState | undefined,
  id: string,
  spaceId: string,
  title: string,
  at: string,
): NoteState {
  //@ verify
  //@ ensures existing !== undefined ==> \result === existing
  //@ ensures existing === undefined ==> \result.id === id && \result.spaceId === spaceId
  //@ ensures existing === undefined ==> \result.title === title
  //@ ensures existing === undefined ==> \result.createdAt === at && \result.updatedAt === at
  if (existing !== undefined) {
    return existing;
  }
  return { id, spaceId, title, createdAt: at, updatedAt: at };
}

/** A point read returns only the requested record. */
export function readNote(note: NoteState | undefined, id: string): NoteState | undefined {
  //@ verify
  //@ ensures note === undefined ==> \result === undefined
  //@ ensures note !== undefined && note.id === id ==> \result === note
  //@ ensures note !== undefined && note.id !== id ==> \result === undefined
  if (note !== undefined && note.id === id) {
    return note;
  }
  return undefined;
}

/** Editing an existing note preserves its identity, space and creation time. */
export function editedNote(note: NoteState, title: string, at: string): NoteState {
  //@ verify
  //@ ensures \result.id === note.id && \result.spaceId === note.spaceId
  //@ ensures \result.createdAt === note.createdAt
  //@ ensures \result.title === title && \result.updatedAt === at
  return { ...note, title, updatedAt: at };
}

/** Delete removes the requested record and preserves a different record unchanged. */
export function deletedNote(note: NoteState | undefined, id: string): NoteState | undefined {
  //@ verify
  //@ ensures note === undefined ==> \result === undefined
  //@ ensures note !== undefined && note.id === id ==> \result === undefined
  //@ ensures note !== undefined && note.id !== id ==> \result === note
  if (note !== undefined && note.id === id) {
    return undefined;
  }
  return note;
}
