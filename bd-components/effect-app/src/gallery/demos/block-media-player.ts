import { MediaPlayer } from "@/components/blocks/media-player"
import { stateless } from "../demo.ts"

export default stateless("BlockMediaPlayerDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(MediaPlayer(h, { key: "media-player" } as any))
)
