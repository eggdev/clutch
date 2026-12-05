import type { CardOptions } from '@repo/design-system/ui/options';
import { card } from '@repo/design-system/ui/styles/card';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

export function Card<M>(h: Html.H<M>, options: CardOptions = {}) {
  return h.div.class(stylex.props(card.root).className, options.className);
}

export function CardHeader<M>(h: Html.H<M>, options: CardOptions = {}) {
  return h.div.class(stylex.props(card.header).className, options.className);
}

export function CardTitle<M>(h: Html.H<M>, options: CardOptions = {}) {
  return h.h3.class(stylex.props(card.title).className, options.className);
}

export function CardDescription<M>(h: Html.H<M>, options: CardOptions = {}) {
  return h.p.class(stylex.props(card.description).className, options.className);
}

export function CardContent<M>(h: Html.H<M>, options: CardOptions = {}) {
  return h.div.class(stylex.props(card.content).className, options.className);
}

export function CardFooter<M>(h: Html.H<M>, options: CardOptions = {}) {
  return h.div.class(stylex.props(card.footer).className, options.className);
}
