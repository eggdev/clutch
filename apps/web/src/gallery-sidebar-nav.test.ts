import { expect, test } from 'bun:test';

import { Effect } from 'effect';
import type { Scope } from 'effect';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { SidebarNavSample } from '@/src/gallery-sidebar-nav';

const run = (effect: Effect.Effect<void, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(effect).pipe(Effect.provide(TestHost.layer())));
const item = (name: string) => HtmlLocator.role('button', { name });
type Node = ReturnType<typeof Locator.elements>[number];
const current = (root: Node) =>
  Locator.all(root, Locator.attr('aria-current', 'page')).map(
    (node) => node.attrs?.['data-nav-key'],
  );

test('web sidebar nav draws the caller sections, marks the current item and follows the parent', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(SidebarNavSample, {});
      yield* play
        .expect(HtmlLocator.role('navigation', { name: 'Workspace navigation' }))
        .toExist();
      expect(play.root.text()).toContain('Creamery Ops');
      expect(play.root.text()).toContain('Suppliers');
      expect(current(play.root.container)).toEqual(['tasks']);
      yield* play.click(Locator.attr('data-nav-key', 'dashboard'));
      expect(current(play.root.container)).toEqual(['dashboard']);
      yield* play.expect(HtmlLocator.role('searchbox', { name: 'Quick search' })).toExist();
    }),
  ));

test('web sidebar nav sends its action and quick-add, and the parent answers with the count', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(SidebarNavSample, {});
      const tasks = () => Locator.textOf(play.root.get(Locator.attr('data-nav-key', 'tasks')));
      expect(tasks()).toContain('4');
      yield* play.click(item('New task'));
      expect(tasks()).toContain('5');
      yield* play.click(item('Add supplier'));
      expect(play.root.all(Locator.tag('kbd'))).toHaveLength(0);
    }),
  ));
