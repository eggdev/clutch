import type { Html } from "effect/ui/html"

import styles from "./image-generation.module.css"

export interface ImageGenerationOptions {
  readonly prompt?: string | undefined
  readonly resolution?: string | undefined
}

/**
 * The placeholder shown while an image generates: a morphing dot grid, the
 * resolution, a shimmering label and the prompt. The animations are CSS, from
 * the module.
 */
const ImageGeneration = <M>(h: Html.H<M>, options: ImageGenerationOptions = {}) => {
  const prompt = options.prompt ?? "a calm mountain lake at dawn"
  const resolution = options.resolution ?? "1024 × 1024"
  return h.div.attr("class", styles.igWrap).children(
    h.div.attr("class", styles.igCanvas).attr("role", "img").attr("aria-label", "Generating image").children(
      h.span.attr("class", styles.igDots).attr("aria-hidden", "true"),
      h.span.attr("class", styles.igGlow).attr("aria-hidden", "true"),
      h.span.attr("class", styles.igRes).children(resolution)
    ),
    h.div.attr("class", styles.igMeta).children(
      h.span.attr("class", styles.igLabel).children("Generating image"),
      h.span.attr("class", styles.igPrompt).children(`“${prompt}”`)
    )
  )
}

export { ImageGeneration }
