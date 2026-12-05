import type { SurfacePartOptions } from '@repo/design-system/ui/options';
import { typography } from '@repo/design-system/ui/styles/typography';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

export function H1<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.h1.class(stylex.props(typography.h1).className, options.className);
}

export function H2<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.h2.class(stylex.props(typography.h2).className, options.className);
}

export function H3<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.h3.class(stylex.props(typography.h3).className, options.className);
}

export function H4<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.h4.class(stylex.props(typography.h4).className, options.className);
}

export function P<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.p.class(stylex.props(typography.p).className, options.className);
}

export function Lead<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.p.class(stylex.props(typography.lead).className, options.className);
}

export function Large<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.div.class(stylex.props(typography.large).className, options.className);
}

export function Small<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.small.class(stylex.props(typography.small).className, options.className);
}

export function Muted<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.p.class(stylex.props(typography.muted).className, options.className);
}

export function Blockquote<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.blockquote.class(stylex.props(typography.blockquote).className, options.className);
}

export function Code<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.code.class(stylex.props(typography.code).className, options.className);
}

export function InlineCode<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.code.class(stylex.props(typography.inlineCode).className, options.className);
}

export const Typography = {
  H1,
  H2,
  H3,
  H4,
  P,
  Lead,
  Large,
  Small,
  Muted,
  Blockquote,
  Code,
  InlineCode,
};
