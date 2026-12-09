/**
 * notes-crud: Create, read, edit and delete a note while keeping another note.
 * State: retained
 * Contract: notes/create, notes/rename, notes/delete, notes/of-space
 * Actor and platform: a space member, web and native.
 * Entry: home route /, then Open notes.
 * Isolation and cleanup: a runner-owned organization; only its own disposable notes are changed.
 * Budget: 45 s
 * Proof: visible fields, the Add press motion, and server contents before and after deletion.
 * Limits: one device; authorization and rollback are checked by command integration tests.
 */
import { journey } from '@repo/journeys/testing/journey';
import {
  button,
  field,
  fieldWith,
  fill,
  gone,
  heading,
  link,
  motion,
  open,
  see,
  serverHolds,
  shot,
  submit,
  tap,
  text,
} from '@repo/journeys/testing/steps';
import { notesOf } from '@repo/notes/contract/notes';

export const notesCrud = journey('a member creates, reads, edits and deletes a note', [
  open('/'),
  see(link('Open notes')),
  tap(link('Open notes')),
  see(heading('General', 1)),
  motion('the Add press feedback', button('Add'), 'width'),
  fill(field('New note'), 'CRUD note'),
  tap(button('Add')),
  see(fieldWith('Note title', 'CRUD note')),
  fill(field('New note'), 'Keep note'),
  tap(button('Add')),
  see(fieldWith('Note title', 'Keep note')),
  see(text('2 notes')),
  fill(fieldWith('Note title', 'CRUD note'), 'Edited note'),
  submit(fieldWith('Note title', 'Edited note')),
  see(fieldWith('Note title', 'Edited note')),
  serverHolds(notesOf, 'general', 'title', ['Edited note', 'Keep note']),
  tap(button('Delete note Edited note')),
  gone(fieldWith('Note title', 'Edited note')),
  see(fieldWith('Note title', 'Keep note')),
  serverHolds(notesOf, 'general', 'title', ['Keep note']),
  see(text('1 note')),
  shot('after-delete'),
]);
