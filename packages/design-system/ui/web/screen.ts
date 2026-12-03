import type { Html } from 'effect/ui/html';

export const Screen = <M>(h: Html.H<M>) =>
  h.main.class('mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-6');
