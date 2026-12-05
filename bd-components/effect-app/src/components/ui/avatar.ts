import type { Html } from "effect/ui/html"
import type { View } from "effect/ui"
import { Avatar as KitAvatar, type AvatarImageLoadingStatus } from "effect/ui/kit"

import { cn } from "@/lib/utils"

// Avatar: Radix Avatar. The kit's headless Avatar loads the image; these
// styled parts draw it. The image shows once it loads; the fallback shows
// while it loads and when it fails.
// Sizes are set by the caller's className (h-10 w-10 by default).

export interface AvatarSource {
  readonly src?: string | undefined
  readonly srcSet?: string | undefined
  readonly sizes?: string | undefined
  readonly crossOrigin?: "anonymous" | "use-credentials" | undefined
  readonly referrerPolicy?: string | undefined
}

export interface AvatarPartOptions {
  readonly className?: string | undefined
}

export interface AvatarImageOptions extends AvatarPartOptions {
  readonly alt?: string | undefined
}

export interface AvatarParts<M> {
  /** `loading`, `loaded` or `error`. */
  readonly status: AvatarImageLoadingStatus
  /** `<Avatar>`: the root `<span>`. */
  readonly root: (options?: AvatarPartOptions) => ReturnType<Html.H<M>["span"]["attr"]>
  /** `<AvatarImage>`: an `<img>`, or `undefined` until the image loads. */
  readonly image: (options?: AvatarImageOptions) => ReturnType<Html.H<M>["img"]["attr"]> | undefined
  /** `<AvatarFallback>`: a `<span>`, or `undefined` while the image shows. */
  readonly fallback: (options?: AvatarPartOptions) => ReturnType<Html.H<M>["span"]["attr"]> | undefined
}

export interface AvatarOptions<M, C> extends AvatarSource {
  /** Tells two avatars in one view apart. */
  readonly key?: string | undefined
  /** Delay in ms before the fallback shows. `0` by default, as Radix. */
  readonly fallbackDelay?: number | undefined
  readonly view: (parts: AvatarParts<M>) => C
}

const rootClass = "relative flex h-10 w-10 shrink-0 overflow-hidden rounded-full"
const imageClass = "aspect-square h-full w-full object-cover"
const fallbackClass = "flex h-full w-full items-center justify-center rounded-full bg-secondary text-sm font-medium text-foreground"

const Avatar = <M, C extends View.Content<M, any>>(h: Html.H<M>, options: AvatarOptions<M, C>) => {
  const { key, fallbackDelay, view, ...source } = options
  return KitAvatar(h, {
    ...(key === undefined ? {} : { key }),
    props: {
      ...(source.src === undefined ? {} : { src: source.src }),
      ...(source.srcSet === undefined ? {} : { srcSet: source.srcSet }),
      ...(source.sizes === undefined ? {} : { sizes: source.sizes }),
      ...(source.crossOrigin === undefined ? {} : { crossOrigin: source.crossOrigin }),
      ...(source.referrerPolicy === undefined ? {} : { referrerPolicy: source.referrerPolicy }),
      ...(fallbackDelay === undefined ? {} : { fallbackDelay })
    },
    view: (parts) =>
      view({
        status: parts.imageLoadingStatus,
        root: (o = {}) => parts.root(h.span.attr("class", cn(rootClass, o.className))),
        image: (o = {}) =>
          parts.image(h.img.attr("class", cn(imageClass, o.className)).attr("alt", o.alt)) as any,
        fallback: (o = {}) =>
          parts.fallback(h.span.attr("class", cn(fallbackClass, o.className))) as any
      })
  })
}

export { Avatar }
