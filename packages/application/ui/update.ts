import type { Component } from 'effect/ui';

type Parts<D> =
  D extends Component.Definition<
    infer _Name,
    infer Props,
    infer Model,
    infer Msg,
    infer Events,
    infer _V,
    infer L,
    infer _Rcv,
    infer _Sl,
    infer SR
  >
    ? { props: Props; model: Model; message: Msg; events: Events; queries: L; reads: SR }
    : never;

/**
 * `$` in an update handler of the definition `D`, for a logic module that each
 * host spreads into its `make`. `Cur` narrows the message, as `D.update(tag, f)`
 * does. `Component.Update` resolves to an interface that Effect UI does not
 * export, so a declaration file cannot name the type of a handler that
 * `D.update` returns. A handler annotated with this alias keeps the alias in
 * its declaration.
 */
export type Update<D, Cur = Parts<D>['message']> = Component.Update<
  Parts<D>['model'],
  Parts<D>['message'],
  Parts<D>['events'],
  Parts<D>['props'],
  Parts<D>['queries'],
  Cur,
  Parts<D>['reads']
>;

/** The member of the message type of `D` with the tag `Tag`. */
export type Message<D, Tag extends string> = Extract<Parts<D>['message'], { readonly _tag: Tag }>;
