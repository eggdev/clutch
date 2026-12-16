import { expect, test } from 'bun:test';

import * as Model from '@features/notes/model/notes';
import { accessClient } from '@repo/access/runtime/client';
import * as Notes from '@repo/notes/contract/notes';
import { notesClient } from '@repo/notes/runtime/client';
import * as Define from '@repo/sync/contract/define';
import * as Pool from '@repo/sync/runtime/pool';
import * as PoolState from '@repo/sync/testing/pool-state';
import * as Client from '@repo/sync/ui/client';
import { Effect, Layer, Option } from 'effect';
import type { Scope } from 'effect';
import { Component } from 'effect/ui';
import { TestHost } from 'effect/ui/testing';

const Message = Model.NotesMessage;
const client = Define.clientOf([accessClient, notesClient]);
const at = '2026-12-06T12:00:00.000Z';
const brief = { id: 'n1', spaceId: 'general', title: 'Design brief', createdAt: at, updatedAt: at };
const privateNote = { ...brief, id: 'private', spaceId: 'design', title: 'For review' };
const design = { id: 'design', name: 'Design', createdAt: at, updatedAt: at };
const membership = { id: 'design:u', spaceId: 'design', userId: 'u', joinedAt: at };
const tables = {
  Note: [brief, { ...brief, id: 'n2', title: 'Handover' }, privateNote],
  SpaceNoteCount: [{ id: 'general', spaceId: 'general', noteCount: 99, updatedAt: at }],
  Space: [design],
  Membership: [membership],
};

const Probe = Component.define(Model.notesDefinition)
  .make({
    ...Model.notesLogic,
    view: (h, model) => {
      const c = Model.notesContent(h.props.spaceId, h.queries, model);
      return h
        .el('span')
        .children(
          [
            c.state,
            c.spaceName,
            c.total,
            c.rows.map((row) => row.title).join(','),
            c.selected?.title,
            c.canSave,
            c.error,
            c.pending ? 'pending' : 'settled',
          ].join('|'),
        );
    },
  })
  .pipe(Component.provide(Model.notesLayers));

type Screen = TestHost.TestRoot<Model.NotesModel, typeof Message.Type, never>;

function run<E>(
  exercise: (
    screen: Screen,
    pool: Pool.Pool,
  ) => Effect.Effect<void, E, TestHost.TestHost | Client.ClientSync | Scope.Scope>,
  spaceId = 'general',
  cold = false,
) {
  const pool = Pool.createPool(client.commands, client.contracts, {
    stamps: PoolState.testStamps(),
  });
  if (!cold) {
    pool.load(
      PoolState.poolState({ lastSyncId: 1, tables, groups: ['space:general', 'space:design'] }),
    );
  }
  return Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const screen = yield* TestHost.mount(Probe, { spaceId });
        yield* TestHost.settle;
        yield* exercise(screen, pool);
      }),
    ).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), Client.ClientSync.layer(pool)))),
  );
}

function rejectPending(pool: Pool.Pool) {
  pool.settle(
    pool.queue().map(({ id }) => ({
      transactionId: id,
      status: 'rejected',
      syncId: null,
      reason: 'Refused',
      code: 'failed',
    })),
  );
}

test('General waits for a real snapshot, offers retry after refusal and only then allows adding', () =>
  run(
    (screen, pool) =>
      Effect.gen(function* () {
        expect(screen.text()).toStartWith('loading|General|');
        expect(pool.requestedGroups()).toEqual(['space:general']);
        screen.send(Message.ClickedNew());
        expect(screen.model()?.mode).toBe('list');
        pool.refuseGroup('space:general');
        yield* TestHost.settle;
        expect(screen.text()).toStartWith('error|General|');
        screen.send(Message.Retried());
        yield* TestHost.settle;
        pool.applyGroups(['space:general'], []);
        yield* TestHost.settle;
        expect(screen.text()).toStartWith('ready|General|0|');
        screen.send(Message.ClickedNew());
        expect(screen.model()?.mode).toBe('new');
      }),
    'general',
    true,
  ));

test('live title filtering, tab changes and closing detail retain the original result position', () =>
  run((screen, pool) =>
    Effect.gen(function* () {
      screen.send(Message.UpdatedQuery({ query: '  BRIEF ' }));
      screen.send(Message.ChangedPage({ page: 2 }));
      screen.send(Message.OpenedSearch());
      screen.send(Message.UpdatedQuery({ query: 'handover' }));
      expect(screen.model()?.page).toBe(0);
      screen.send(Message.CancelledSearch());
      screen.send(Message.ChangedTab({ tab: 'spaces' }));
      screen.send(Message.ChangedTab({ tab: 'notes' }));
      screen.send(Message.OpenedNote({ id: brief.id }));
      yield* TestHost.settle;
      expect(screen.text()).toStartWith('ready|General|2|Design brief|Design brief|');
      pool.run(Notes.renameNote, { id: brief.id, title: 'Release plan' });
      yield* TestHost.settle;
      expect(screen.text()).toStartWith('ready|General|2||Release plan|');
      screen.send(Message.ClickedClose());
      expect(screen.model()).toMatchObject({ mode: 'list', query: '  BRIEF ', page: 2 });
    }),
  ));

test('back protects drafts and returning from edit restores detail, then the filtered list', () =>
  run((screen, pool) =>
    Effect.gen(function* () {
      screen.send(Message.UpdatedQuery({ query: 'design' }));
      screen.send(Message.OpenedNote({ id: brief.id }));
      screen.send(Message.ClickedEdit({ id: brief.id }));
      screen.send(Message.SubmittedNote());
      screen.send(Message.UpdatedTitle({ title: '   ' }));
      screen.send(Message.SubmittedNote());
      screen.send(Message.UpdatedTitle({ title: 'a'.repeat(Notes.maxTitleLength + 1) }));
      screen.send(Message.SubmittedNote());
      yield* TestHost.settle;
      expect(screen.text()).toContain('Use at most');
      expect(pool.queue()).toHaveLength(0);
      screen.send(Message.UpdatedTitle({ title: 'Local edit' }));
      screen.send(Message.ChangedTab({ tab: 'spaces' }));
      screen.send(Message.ClickedClose());
      expect(screen.model()).toMatchObject({ mode: 'discard', tab: 'notes' });
      screen.send(Message.CancelledAction());
      expect(screen.model()).toMatchObject({ mode: 'edit', title: 'Local edit' });
      screen.send(Message.ClickedClose());
      screen.send(Message.DiscardedDraft());
      expect(screen.model()).toMatchObject({ mode: 'detail', selectedId: 'n1', title: '' });
      screen.send(Message.ClickedClose());
      expect(screen.model()).toMatchObject({ mode: 'list', query: 'design' });
      expect(pool.queue()).toHaveLength(0);
    }),
  ));

test('live changes refresh a pristine edit, protect a dirty one and block saving a deleted note', () =>
  run((screen, pool) =>
    Effect.gen(function* () {
      screen.send(Message.ClickedEdit({ id: brief.id }));
      pool.run(Notes.renameNote, { id: brief.id, title: 'Revision 1' });
      yield* TestHost.settle;
      expect(screen.model()?.title).toBe('Revision 1');
      screen.send(Message.UpdatedTitle({ title: 'Local draft' }));
      pool.run(Notes.renameNote, { id: brief.id, title: 'Revision 2' });
      yield* TestHost.settle;
      expect(screen.text()).toContain('changed on another device');
      pool.run(Notes.deleteNote, { id: brief.id });
      yield* TestHost.settle;
      expect(screen.text()).toContain('This note was deleted');
      screen.send(Message.SubmittedNote());
      expect(screen.model()).toMatchObject({ mode: 'edit', title: 'Local draft' });
      expect(pool.queue()).toHaveLength(3);
    }),
  ));

test('local edits return immediately and an overlapping refusal cannot replace a newer draft', () =>
  run((screen, pool) =>
    Effect.gen(function* () {
      screen.send(Message.ClickedEdit({ id: brief.id }));
      screen.send(Message.UpdatedTitle({ title: ' Local edit ' }));
      screen.send(Message.SubmittedNote());
      screen.send(Message.SubmittedNote());
      yield* TestHost.settle;
      expect(screen.model()?.mode).toBe('list');
      expect(screen.text()).toEndWith('|pending');
      expect(pool.get(Notes.noteRecord, brief.id)?.title).toBe('Local edit');
      screen.send(Message.ClickedNew());
      screen.send(Message.UpdatedTitle({ title: 'Another note' }));
      rejectPending(pool);
      yield* TestHost.settle;
      expect(screen.model()).toMatchObject({ mode: 'new', title: 'Another note' });
      expect(screen.text()).toEndWith('|settled');
      screen.send(Message.SubmittedNote());
      yield* TestHost.settle;
      expect(screen.model()).toMatchObject({ mode: 'edit', title: 'Local edit', refused: true });
      expect(screen.text()).toContain('not saved');
      screen.send(Message.Retried());
      yield* TestHost.settle;
      expect(screen.model()?.mode).toBe('list');
      expect(screen.text()).toEndWith('|pending');
      expect(pool.queue()).toHaveLength(2);
      expect(pool.get(Notes.noteRecord, brief.id)?.title).toBe('Local edit');
    }),
  ));

test('delete needs confirmation and rejection restores the record with a retry', () =>
  run((screen, pool) =>
    Effect.gen(function* () {
      screen.send(Message.ClickedMore({ id: brief.id }));
      screen.send(Message.ConfirmedDelete());
      screen.send(Message.ClickedDelete({ id: brief.id }));
      screen.send(Message.CancelledAction());
      expect(pool.queue()).toHaveLength(0);
      screen.send(Message.ClickedDelete({ id: brief.id }));
      screen.send(Message.ConfirmedDelete());
      yield* TestHost.settle;
      expect(pool.get(Notes.noteRecord, brief.id)).toBeUndefined();
      rejectPending(pool);
      yield* TestHost.settle;
      expect(screen.model()).toMatchObject({ mode: 'delete', selectedId: brief.id, refused: true });
      expect(screen.text()).toContain('not deleted');
      expect(pool.get(Notes.noteRecord, brief.id)).toEqual(brief);
    }),
  ));

test('losing membership hides cached rows and clears private drafts, search and recovery state', () =>
  run(
    (screen, pool) =>
      Effect.gen(function* () {
        expect(screen.text()).toStartWith('ready|Design|1|For review|');
        screen.send(Message.UpdatedQuery({ query: 'review' }));
        screen.send(Message.ClickedEdit({ id: privateNote.id }));
        screen.send(Message.UpdatedTitle({ title: 'Private draft' }));
        pool.applyDeltas([
          {
            syncId: 2,
            transactionId: null,
            changes: [
              {
                action: 'delete',
                model: 'Membership',
                id: membership.id,
                data: null,
                groups: ['space:design'],
              },
            ],
          },
        ]);
        yield* TestHost.settle;
        expect(screen.text()).toStartWith('unavailable|Design|0||');
        screen.send(Message.ClickedEdit({ id: privateNote.id }));
        screen.send(Message.ClickedNew());
        expect(screen.model()).toMatchObject({
          mode: 'list',
          title: '',
          original: '',
          query: '',
          retry: Option.none(),
        });
        expect(pool.queue()).toHaveLength(0);
      }),
    'design',
  ));

test('row dates distinguish today in the device timezone from older notes and bad timestamps', () => {
  const now = Date.parse(at);
  expect(Model.noteDate(at, now)).toBe(
    new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(now),
  );
  expect(Model.noteDate(at, now + 86_400_000)).toBe(
    new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(now),
  );
  expect(Model.noteDate('not a date', now)).toBe('Unknown date');
});

test('a batch refusal recovers both distinct drafts without confusing them with other transactions', () =>
  run((screen, pool) =>
    Effect.gen(function* () {
      for (const title of ['Crew briefing', 'Transfer schedule']) {
        screen.send(Message.ClickedNew());
        screen.send(Message.UpdatedTitle({ title }));
        screen.send(Message.SubmittedNote());
        yield* TestHost.settle;
      }
      expect(screen.text()).toEndWith('|pending');
      rejectPending(pool);
      yield* TestHost.settle;
      expect(screen.model()).toMatchObject({ mode: 'new', refused: true });
      expect(screen.text()).toEndWith('|settled');
      const first = screen.model()?.title;
      screen.send(Message.ClickedClose());
      screen.send(Message.DiscardedDraft());
      expect(screen.model()).toMatchObject({ mode: 'new', refused: true });
      expect([first, screen.model()?.title].toSorted()).toEqual([
        'Crew briefing',
        'Transfer schedule',
      ]);
    }),
  ));

test('a refusal while choosing a space waits until the member returns to Notes', () =>
  run((screen, pool) =>
    Effect.gen(function* () {
      screen.send(Message.ClickedNew());
      screen.send(Message.UpdatedTitle({ title: 'Handoff details' }));
      screen.send(Message.SubmittedNote());
      yield* TestHost.settle;
      screen.send(Message.ChangedTab({ tab: 'spaces' }));
      rejectPending(pool);
      yield* TestHost.settle;
      expect(screen.model()).toMatchObject({ tab: 'spaces', mode: 'list' });
      screen.send(Message.ChangedTab({ tab: 'notes' }));
      expect(screen.model()).toMatchObject({
        tab: 'notes',
        mode: 'new',
        refused: true,
        title: 'Handoff details',
      });
    }),
  ));

test('switching actors resets an empty General list and ignores late writes and loads', () =>
  run((screen, pool) =>
    Effect.gen(function* () {
      const actor = { userId: 'alex', organizationId: 'west' };
      pool.load({
        ...PoolState.poolState({ lastSyncId: 1, tables: {}, groups: ['space:general'] }),
        actor,
      });
      yield* TestHost.settle;
      expect(screen.text()).toStartWith('ready|General|0|');
      screen.send(Message.OpenedSearch());
      screen.send(Message.UpdatedQuery({ query: 'private search' }));
      screen.send(Message.ClickedNew());
      screen.send(Message.UpdatedTitle({ title: 'Private draft' }));
      const revision = screen.model()?.revision ?? 0;
      expect(pool.confirmActor({ ...actor })).toBe(true);
      yield* TestHost.settle;
      expect(screen.model()?.title).toBe('Private draft');

      expect(pool.confirmActor({ ...actor, organizationId: 'east' })).toBe(false);
      // The event can beat the queued query notification. The command must recheck the actor.
      screen.send(Message.SubmittedNote());
      yield* TestHost.settle;
      expect(pool.queue()).toHaveLength(0);
      expect(screen.text()).toStartWith('loading|General|0|');
      expect(pool.requestedGroups()).toContain('space:general');
      screen.send(Message.LoadedSpace({ loaded: true, revision }));
      expect(screen.model()).toMatchObject({
        mode: 'list',
        title: '',
        query: '',
        searchOpen: false,
        retry: Option.none(),
        load: 'waiting',
      });
      pool.applyGroups(['space:general'], []);
      yield* TestHost.settle;
      expect(screen.text()).toStartWith('ready|General|0|');
      screen.send(Message.ClickedNew());
      screen.send(Message.UpdatedTitle({ title: 'Another draft' }));
      expect(pool.confirmActor({ userId: 'bea', organizationId: 'east' })).toBe(false);
      yield* TestHost.settle;
      expect(screen.model()).toMatchObject({ mode: 'list', title: '', load: 'waiting' });
    }),
  ));

test('the live queue follows a pending write into another space and back', () =>
  run((screen, pool) =>
    Effect.gen(function* () {
      const transactionId = pool.run(Notes.renameNote, { id: brief.id, title: 'Delayed' });
      const other = yield* TestHost.mount(Probe, { spaceId: 'design' });
      yield* TestHost.settle;
      expect(screen.text()).toEndWith('|pending');
      expect(other.text()).toEndWith('|pending');
      pool.settle([{ transactionId, status: 'accepted', syncId: 2, reason: null }]);
      yield* TestHost.settle;
      expect(other.text()).toEndWith('|pending');
      pool.applyDeltas([{ transactionId, syncId: 2, changes: [] }]);
      yield* TestHost.settle;
      expect(screen.text()).toEndWith('|settled');
      expect(other.text()).toEndWith('|settled');
    }),
  ));

test('a refused rename restores the submitted title against the rolled-back note and retries once', () =>
  run((screen, pool) =>
    Effect.gen(function* () {
      screen.send(Message.ClickedEdit({ id: brief.id }));
      screen.send(Message.UpdatedTitle({ title: 'Final brief' }));
      screen.send(Message.SubmittedNote());
      yield* TestHost.settle;
      rejectPending(pool);
      yield* TestHost.settle;
      expect(screen.model()).toMatchObject({
        mode: 'edit',
        refused: true,
        title: 'Final brief',
        original: brief.title,
      });
      expect(screen.text()).toContain('|Design brief|true|Your changes were not saved');
      screen.send(Message.ClickedClose());
      expect(screen.model()?.mode).toBe('discard');
      screen.send(Message.CancelledAction());
      screen.send(Message.Retried());
      yield* TestHost.settle;
      expect(pool.get(Notes.noteRecord, brief.id)?.title).toBe('Final brief');
      expect(pool.queue()).toHaveLength(1);
      expect(pool.refusedInputs()).toEqual([]);
      const transactionId = pool.queue()[0]?.id ?? '';
      pool.settle([{ transactionId, status: 'accepted', syncId: 2, reason: null }]);
      pool.applyDeltas([{ transactionId, syncId: 2, changes: [] }]);
      yield* TestHost.settle;
      expect(screen.model()?.mode).toBe('list');
      expect(screen.text()).toEndWith('|settled');
    }),
  ));

const submitAndLeave = (spaceId: string) =>
  Effect.scoped(
    Effect.gen(function* () {
      const source = yield* TestHost.mount(Probe, { spaceId });
      yield* TestHost.settle;
      source.send(Message.ClickedNew());
      source.send(Message.UpdatedTitle({ title: 'Private schedule' }));
      source.send(Message.SubmittedNote());
      yield* TestHost.settle;
      expect(source.text()).toEndWith('|pending');
    }),
  );

test('a refusal after navigation belongs to the original space until discarded', () =>
  run((other, pool) =>
    Effect.gen(function* () {
      yield* submitAndLeave('design');
      rejectPending(pool);
      yield* TestHost.settle;
      expect(other.model()).toMatchObject({ mode: 'list', title: '' });
      expect(JSON.stringify(pool.snapshot())).not.toContain('Private schedule');
      yield* Effect.scoped(
        Effect.gen(function* () {
          const back = yield* TestHost.mount(Probe, { spaceId: 'design' });
          yield* TestHost.settle;
          expect(back.model()).toMatchObject({
            mode: 'new',
            refused: true,
            title: 'Private schedule',
          });
          back.send(Message.ClickedClose());
          back.send(Message.DiscardedDraft());
          yield* TestHost.settle;
          expect(back.model()?.mode).toBe('list');
        }),
      );
      const again = yield* TestHost.mount(Probe, { spaceId: 'design' });
      yield* TestHost.settle;
      expect(again.model()).toMatchObject({ mode: 'list', title: '' });
      expect(pool.refusedInputs()).toEqual([]);
    }),
  ));

test.each(['pending', 'refused'])(
  'revocation forgets %s retry input even with no space screen',
  (status) =>
    run((_other, pool) =>
      Effect.gen(function* () {
        yield* submitAndLeave('design');
        if (status === 'refused') {
          rejectPending(pool);
          expect(pool.refusedInputs()).toHaveLength(1);
        }
        pool.applyDeltas([
          {
            transactionId: null,
            syncId: 2,
            changes: [
              {
                action: 'delete',
                model: 'Membership',
                id: membership.id,
                data: null,
                groups: ['space:design'],
              },
            ],
          },
        ]);
        expect(pool.refusedInputs()).toEqual([]);
        pool.applyDeltas([
          {
            transactionId: null,
            syncId: 3,
            changes: [
              {
                action: 'upsert',
                model: 'Membership',
                id: membership.id,
                data: membership,
                groups: ['space:design'],
              },
            ],
          },
        ]);
        rejectPending(pool);
        const back = yield* TestHost.mount(Probe, { spaceId: 'design' });
        yield* TestHost.settle;
        expect(back.text()).toStartWith('ready|Design|');
        expect(back.model()).toMatchObject({ mode: 'list', title: '' });
        expect(pool.refusedInputs()).toEqual([]);
      }),
    ),
);

test('switching accounts drops a refusal that arrived while away from General', () =>
  run(
    (other, pool) =>
      Effect.gen(function* () {
        pool.confirmActor({ organizationId: 'org', userId: 'alex' });
        yield* submitAndLeave('general');
        rejectPending(pool);
        expect(pool.refusedInputs()).toHaveLength(1);
        pool.confirmActor({ organizationId: 'org', userId: 'bea' });
        expect(pool.refusedInputs()).toEqual([]);
        pool.applyGroups(['space:general'], []);
        const back = yield* TestHost.mount(Probe, { spaceId: 'general' });
        yield* TestHost.settle;
        expect(back.text()).toStartWith('ready|General|0|');
        expect(back.model()).toMatchObject({ mode: 'list', title: '' });
        expect(other.model()?.title).toBe('');
      }),
    'design',
  ));
