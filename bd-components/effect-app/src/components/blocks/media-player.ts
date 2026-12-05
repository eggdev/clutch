import { animate } from "motion"
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { behavior } from "@/components/ui/_ai-shared"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { firstStyle, motion, motionEl, Presence, presence, reducedMotion, springInteraction } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { trackUrl, type Sound } from "./_media-audio"
import { clamp, clock, Glyph, KeyHint, Shell, spokenClock } from "./_motion-kit"

// Media player: play, pause, seek and skip through a playlist of waiting room
// tracks, by pointer or keyboard. The tracks are made in the browser (see
// `_media-audio.ts`) and played by a real <audio> element, so the clock, the
// seek bar and the skip buttons all follow actual playback time.
//
// Keyboard, from anywhere inside the player: Space plays or pauses, J and L
// (or the left and right arrows) go back or ahead 10 seconds, P and N go to
// the previous or next track. The seek bar and the volume bar are sliders.

interface Track {
  readonly id: string
  readonly title: string
  readonly album: string
  readonly seconds: number
  /** Which drawing the cover uses and its two colors (data colors with no theme token). */
  readonly art: "sun" | "waves" | "rings"
  readonly from: string
  readonly to: string
  readonly sound: Sound
}

const tracks: ReadonlyArray<Track> = [
  {
    id: "morning-light",
    title: "Morning light over Harbour Street",
    album: "Waiting room set",
    seconds: 222,
    art: "sun",
    from: "oklch(0.72 0.13 235)",
    to: "oklch(0.74 0.16 45)",
    sound: {
      root: 220,
      chords: [[0, 4, 7, 11], [-3, 0, 4, 7], [-7, -3, 0, 4], [-5, -1, 2, 7]],
      melody: [12, 16, 19, 23, 19, 16, 14, 19],
      every: 2,
      swell: 2,
      bright: 0.5
    }
  },
  {
    id: "slow-tide",
    title: "Slow tide",
    album: "Waiting room set",
    seconds: 258,
    art: "waves",
    from: "oklch(0.62 0.13 260)",
    to: "oklch(0.78 0.12 200)",
    sound: {
      root: 196,
      chords: [[0, 3, 7, 10], [-4, 0, 3, 7], [-2, 2, 5, 9], [-7, -4, 0, 3]],
      melody: [12, 15, 19, 17, 15, 12, 10, 15],
      every: 3,
      swell: 3,
      bright: 0.3
    }
  },
  {
    id: "five-minutes",
    title: "Five minutes before opening",
    album: "Staff briefing, episode 12",
    seconds: 365,
    art: "rings",
    from: "oklch(0.7 0.14 300)",
    to: "oklch(0.74 0.15 350)",
    sound: {
      root: 174.6,
      chords: [[0, 5, 7, 12], [-2, 3, 7, 10], [-5, 0, 3, 7], [-7, -2, 2, 5]],
      melody: [12, 14, 17, 19, 17, 14, 12, 10],
      every: 1.6,
      swell: 2,
      bright: 0.6
    }
  },
  {
    id: "breathing-rain",
    title: "Breathing with the rain",
    album: "Calm corner",
    seconds: 176,
    art: "waves",
    from: "oklch(0.7 0.11 175)",
    to: "oklch(0.6 0.12 235)",
    sound: {
      root: 164.8,
      chords: [[0, 7, 12, 14], [-5, 2, 7, 11], [-3, 4, 9, 12], [-8, -1, 4, 7]],
      melody: [14, 19, 16, 21],
      every: 4,
      swell: 4,
      bright: 0.2
    }
  },
  {
    id: "orchard-road",
    title: "Orchard Road at dusk",
    album: "Waiting room set",
    seconds: 310,
    art: "sun",
    from: "oklch(0.7 0.15 25)",
    to: "oklch(0.8 0.15 80)",
    sound: {
      root: 233.1,
      chords: [[0, 4, 7, 14], [-2, 2, 5, 9], [3, 7, 10, 14], [-5, -1, 2, 5]],
      melody: [12, 14, 16, 19, 16, 14, 11, 14],
      every: 2.4,
      swell: 1,
      bright: 0.4
    }
  },
  {
    id: "reminder-text",
    title: "A reminder text that gets a reply",
    album: "Staff briefing, episode 13",
    seconds: 444,
    art: "rings",
    from: "oklch(0.66 0.13 275)",
    to: "oklch(0.78 0.13 160)",
    sound: {
      root: 207.7,
      chords: [[0, 3, 7, 12], [-4, 0, 3, 8], [2, 5, 9, 12], [-7, -4, 0, 5]],
      melody: [12, 15, 19, 15, 12, 17, 15, 10],
      every: 2,
      swell: 3,
      bright: 0.5
    }
  }
]

const totalSeconds = tracks.reduce((sum, t) => sum + t.seconds, 0)
const START_AT = 48

const Message = UiSchema.TaggedEnum({
  Toggled: {},
  Picked: { index: Schema.Number },
  Skipped: { by: Schema.Number },
  Nudged: { by: Schema.Number },
  Seeked: { to: Schema.Number },
  Volumed: { value: Schema.Number },
  Muted: {},
  Tick: { position: Schema.Number },
  Ended: {},
  Blocked: {}
})

// -----------------------------------------------------------------------------
// Playback: the <audio> element and the keys
// -----------------------------------------------------------------------------

/**
 * Owns one <audio> element and the player's keys. The model says which track,
 * whether it plays, how loud, and where to seek (a new `seekN` means seek);
 * the mount reports the playback position, the end of a track, and a refused
 * play. Keys are read in the capture phase on the whole player, so J, L, P, N
 * and Space work wherever focus sits inside it.
 */
const Playback = behavior(
  "MediaPlayerPlayback",
  {
    track: Schema.Number,
    playing: Schema.Boolean,
    volume: Schema.Number,
    seekTo: Schema.Number,
    seekN: Schema.Number,
    seekText: Schema.String,
    volumeText: Schema.String
  },
  ({ node, args, send }) => {
    const msg = (m: typeof Message.Type) => send(m as never)
    const audio = new Audio()
    audio.preload = "auto"
    let current = args
    let loaded = -1
    let pending: number | null = null

    const label = (next: typeof args) => {
      const sliders = node.querySelectorAll<HTMLElement>("[role=slider]")
      const seek = node.querySelector<HTMLElement>("[data-seek] [role=slider]")
      const volume = node.querySelector<HTMLElement>("[data-volume] [role=slider]")
      void sliders
      seek?.setAttribute("aria-label", "Seek")
      seek?.setAttribute("aria-valuetext", next.seekText)
      volume?.setAttribute("aria-label", "Volume")
      volume?.setAttribute("aria-valuetext", next.volumeText)
    }

    const load = (index: number, at: number) => {
      const track = tracks[index]!
      loaded = index
      pending = at
      audio.src = trackUrl(track.id, track.sound, track.seconds)
      audio.load()
    }
    const seek = (to: number) => {
      if (audio.readyState >= 1) audio.currentTime = to
      else pending = to
    }
    const apply = (next: typeof args, previous: typeof args | undefined) => {
      audio.volume = clamp(next.volume / 100, 0, 1)
      if (loaded !== next.track) load(next.track, next.seekTo)
      else if (previous === undefined || next.seekN !== previous.seekN) seek(next.seekTo)
      if (next.playing && audio.paused) {
        audio.play().catch(() => msg(Message.Blocked()))
      } else if (!next.playing && !audio.paused) {
        audio.pause()
      }
      label(next)
    }

    const onMeta = () => {
      if (pending !== null) {
        audio.currentTime = pending
        pending = null
      }
    }
    const onTime = () => msg(Message.Tick({ position: audio.currentTime }))
    const onEnded = () => msg(Message.Ended())
    audio.addEventListener("loadedmetadata", onMeta)
    audio.addEventListener("timeupdate", onTime)
    audio.addEventListener("ended", onEnded)

    const onKey = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return
      const target = event.target as HTMLElement
      if (/^(input|textarea|select)$/i.test(target.tagName) || target.isContentEditable) return
      const inVolume = target.closest("[data-volume]") !== null
      const key = event.key
      const stop = (m: typeof Message.Type) => {
        event.preventDefault()
        event.stopPropagation()
        msg(m)
      }
      if (key === " ") {
        // A focused button turns Space into its own click.
        if (target.closest("button") !== null) return
        return stop(Message.Toggled())
      }
      if (key === "j" || key === "J") return stop(Message.Nudged({ by: -10 }))
      if (key === "l" || key === "L") return stop(Message.Nudged({ by: 10 }))
      if (key === "p" || key === "P") return stop(Message.Skipped({ by: -1 }))
      if (key === "n" || key === "N") return stop(Message.Skipped({ by: 1 }))
      if (!inVolume && !event.shiftKey && key === "ArrowLeft") return stop(Message.Nudged({ by: -10 }))
      if (!inVolume && !event.shiftKey && key === "ArrowRight") return stop(Message.Nudged({ by: 10 }))
    }
    node.addEventListener("keydown", onKey, true)

    apply(args, undefined)
    const cleanup = () => {
      node.removeEventListener("keydown", onKey, true)
      audio.removeEventListener("loadedmetadata", onMeta)
      audio.removeEventListener("timeupdate", onTime)
      audio.removeEventListener("ended", onEnded)
      audio.pause()
      audio.removeAttribute("src")
      audio.load()
    }
    cleanup.update = (next: typeof args) => {
      const previous = current
      current = next
      apply(next, previous)
    }
    return cleanup
  },
  { restart: "update" }
)

// -----------------------------------------------------------------------------
// The equalizer next to the playing track
// -----------------------------------------------------------------------------

/** Three bars that move while the track plays and settle low when it is paused. */
const Equalizer = behavior(
  "MediaPlayerEqualizer",
  { playing: Schema.Boolean },
  ({ node, args }) => {
    const bars = [...node.children] as HTMLElement[]
    const controls: Array<{ stop: () => void }> = []
    const run = (playing: boolean) => {
      for (const c of controls.splice(0)) c.stop()
      if (!playing || reducedMotion()) {
        for (const bar of bars) animate(bar, { scaleY: 0.3 }, { duration: reducedMotion() ? 0 : 0.18 })
        return
      }
      const keyframes = [[0.35, 0.9, 0.55, 0.8, 0.35], [0.9, 0.4, 0.85, 0.5, 0.9], [0.55, 0.85, 0.3, 0.75, 0.55]]
      const durations = [0.9, 0.7, 1.1]
      bars.forEach((bar, i) => {
        controls.push(
          animate(bar, { scaleY: keyframes[i]! }, { duration: durations[i]!, repeat: Infinity, ease: "easeInOut" })
        )
      })
    }
    run(args.playing)
    let last = args.playing
    const cleanup = () => {
      for (const c of controls.splice(0)) c.stop()
    }
    cleanup.update = (next: typeof args) => {
      if (next.playing === last) return
      last = next.playing
      run(next.playing)
    }
    return cleanup
  },
  { restart: "update" }
)

// -----------------------------------------------------------------------------
// The cover art
// -----------------------------------------------------------------------------

const Cover = <M>(h: Html.H<M>, track: Track) => {
  const from = track.from
  const to = track.to
  const gradient = `media-cover-${track.id}`
  const shapes =
    track.art === "sun"
      ? [
          h.circle.key("sun").attrs({ cx: "64", cy: "40", r: "20", fill: to } as never),
          h.path.key("hill-1").attrs({ d: "M0 72 Q25 60 50 70 T100 66 V100 H0z", fill: to, "fill-opacity": "0.45" } as never),
          h.path.key("hill-2").attrs({ d: "M0 84 Q30 74 60 82 T100 80 V100 H0z", fill: to, "fill-opacity": "0.75" } as never)
        ]
      : track.art === "waves"
      ? [
          ...[0, 1, 2, 3].map((i) =>
            h.path
              .key(`wave-${i}`)
              .attrs({
                d: `M0 ${38 + i * 14} Q12.5 ${30 + i * 14} 25 ${38 + i * 14} T50 ${38 + i * 14} T75 ${38 + i * 14} T100 ${38 + i * 14}`,
                fill: "none",
                stroke: from,
                "stroke-width": String(4 - i * 0.6),
                "stroke-linecap": "round",
                opacity: String(1 - i * 0.18)
              } as never)
          ),
          h.circle.key("moon").attrs({ cx: "24", cy: "22", r: "7", fill: from, "fill-opacity": "0.8" } as never)
        ]
      : [
          ...[34, 26, 18, 10].map((r, i) =>
            h.circle
              .key(`ring-${r}`)
              .attrs({
                cx: "50",
                cy: "50",
                r: String(r),
                fill: "none",
                stroke: to,
                "stroke-width": "3.5",
                opacity: String(0.4 + i * 0.2)
              } as never)
          ),
          h.circle.key("dot").attrs({ cx: "50", cy: "50", r: "4", fill: to } as never)
        ]
  return h.svg
    .attrs({ viewBox: "0 0 100 100", preserveAspectRatio: "xMidYMid slice", "aria-hidden": "true" } as never)
    .class("absolute inset-0 size-full")
    .children(
      h.defs.children(
        h.linearGradient.attrs({ id: gradient, x1: "0", y1: "0", x2: "0.4", y2: "1" } as never).children(
          h.stop.attrs({ offset: "0", "stop-color": from } as never),
          h.stop.attrs({ offset: "1", "stop-color": to, "stop-opacity": "0.55" } as never)
        )
      ),
      h.rect.attrs({ width: "100", height: "100", fill: `url(#${gradient})` } as never),
      ...shapes
    )
}

// -----------------------------------------------------------------------------
// The block
// -----------------------------------------------------------------------------

const SLIDER_CLASS =
  "h-4 [&>span:first-child]:h-1.5 [&>span:first-child]:bg-muted [&_[role=slider]]:size-4 [&_[role=slider]]:border [&_[role=slider]]:shadow-sm [&_[role=slider]]:ring-offset-0 [&_[role=slider]]:ring-ring/50 [&_[role=slider]]:hover:ring-4 [&_[role=slider]]:focus-visible:ring-4"

const iconButton = "relative size-9 rounded-lg after:absolute after:top-1/2 after:left-1/2 after:size-10 after:-translate-x-1/2 after:-translate-y-1/2 after:content-['']"

export const MediaPlayer = Html.component({
  name: "MediaPlayerBlock",
  model: Schema.Struct({
    track: Schema.Number,
    position: Schema.Number,
    playing: Schema.Boolean,
    volume: Schema.Number,
    muted: Schema.Boolean,
    seekTo: Schema.Number,
    seekN: Schema.Number
  }),
  message: Message
}).make({
  init: () => ({ track: 0, position: START_AT, playing: false, volume: 70, muted: false, seekTo: START_AT, seekN: 0 }),
  update: {
    Toggled: ($) => $.evolve({ playing: !$.model.playing }),
    Picked: ($, { index }) =>
      index === $.model.track
        ? $.evolve({ playing: !$.model.playing })
        : $.evolve({ track: index, position: 0, seekTo: 0, seekN: $.model.seekN + 1, playing: true }),
    Skipped: ($, { by }) => {
      const m = $.model
      if (by < 0 && m.position > 3) return $.evolve({ position: 0, seekTo: 0, seekN: m.seekN + 1 })
      const next = (m.track + by + tracks.length) % tracks.length
      return $.evolve({ track: next, position: 0, seekTo: 0, seekN: m.seekN + 1 })
    },
    Nudged: ($, { by }) => {
      const to = clamp($.model.position + by, 0, tracks[$.model.track]!.seconds)
      return $.evolve({ position: to, seekTo: to, seekN: $.model.seekN + 1 })
    },
    Seeked: ($, { to }) => $.evolve({ position: to, seekTo: to, seekN: $.model.seekN + 1 }),
    Volumed: ($, { value }) => $.evolve({ volume: value, muted: false }),
    Muted: ($) => $.evolve({ muted: !$.model.muted }),
    Tick: ($, { position }) => $.evolve({ position }),
    Ended: ($) =>
      $.evolve({
        track: ($.model.track + 1) % tracks.length,
        position: 0,
        seekTo: 0,
        seekN: $.model.seekN + 1,
        playing: true
      }),
    Blocked: ($) => $.evolve({ playing: false })
  },
  view: (h, model) => {
    const track = tracks[model.track]!
    const second = Math.min(track.seconds, Math.floor(model.position))
    const shown = model.muted ? 0 : model.volume
    const reduced = reducedMotion()
    const swap = (extra: object = {}): any =>
      reduced
        ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.1 }, ...extra }
        : {
            initial: { opacity: 0, y: 8 },
            animate: { opacity: 1, y: 0 },
            exit: { opacity: 0, y: -8 },
            transition: { duration: 0.3, ease: [0.23, 1, 0.32, 1] },
            ...extra
          }
    const fade = { duration: reduced ? 0 : 0.25, ease: "easeOut" as const }
    const playIcon = model.playing
      ? Glyph(h, {
          viewBox: "0 0 16 16",
          className: "size-5",
          paths: [{ d: "M5.5 3.5v9M10.5 3.5v9", strokeWidth: "2.5" }]
        })
      : Glyph(h, {
          viewBox: "0 0 24 24",
          className: "size-5",
          paths: [{ d: "M6.906 4.537A.6.6 0 0 0 6 5.053v13.894a.6.6 0 0 0 .906.516l11.723-6.947a.6.6 0 0 0 0-1.032z" }]
        })

    return Shell(h, { labelledBy: "media-player-title" })
      .onMount(
        Playback({
          track: model.track,
          playing: model.playing,
          volume: shown,
          seekTo: model.seekTo,
          seekN: model.seekN,
          seekText: `${spokenClock(second)} of ${spokenClock(track.seconds)}`,
          volumeText: `${Math.round(shown)}%`
        })
      )
      .children(
        h.header
          .class("flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-border px-5 py-4")
          .children(
            h.h2.attr("id", "media-player-title").class("text-base font-semibold").children("Fernhill radio"),
            h.p.class("text-sm text-muted-foreground").children("Calm sound for the waiting room")
          ),
        h.div.class("grid @2xl:grid-cols-[19rem_1fr]").children(
          // The player.
          h.div.class("flex min-w-0 flex-col gap-4 p-5").children(
            h.div
              .class("relative mx-auto aspect-square w-full max-w-60 overflow-hidden rounded-xl border border-border bg-muted @2xl:max-w-none")
              .children(
                ...tracks.map((t, i): any =>
                  Presence(h as any, {
                    key: `media-player-cover-${t.id}`,
                    props: presence({
                      present: model.track === i,
                      initial: { opacity: 0 },
                      animate: { opacity: 1 },
                      exit: { opacity: 0 },
                      transition: fade,
                      initialOnMount: false
                    }),
                    view: (p: any) => p.element(h.div.class("absolute inset-0"))?.children(Cover(h, t))
                  })
                )
              ),
            h.div.class("relative h-11 overflow-hidden").children(
              ...tracks.map((t, i): any =>
                Presence(h as any, {
                  key: `media-player-title-${t.id}`,
                  props: presence({ present: model.track === i, ...swap(), initialOnMount: false }),
                  view: (p: any) =>
                    p
                      .element(h.div.class("absolute inset-0 flex flex-col"))
                      ?.children(
                        h.h3.class("truncate text-base font-semibold").children(t.title),
                        h.p.class("truncate text-sm text-muted-foreground").children(t.album)
                      )
                })
              )
            ),
            h.p
              .attr("role", "status")
              .class("sr-only")
              .children(`${model.playing ? "Playing" : "Paused,"} ${track.title}`),
            h.div.class("flex flex-col gap-1.5").children(
              Slider(h, {
                key: "media-player-seek",
                className: cn(SLIDER_CLASS, "w-full"),
                value: [second],
                min: 0,
                max: track.seconds,
                step: 1,
                onValueChange: (v) => Message.Seeked({ to: v[0] ?? 0 }),
                attrs: { "data-seek": "" }
              }),
              h.span.attr("aria-hidden", "true").class("flex justify-between text-xs tabular-nums text-muted-foreground").children(
                h.span.children(clock(second)),
                h.span.children(clock(track.seconds))
              )
            ),
            h.div.class("flex items-center justify-center gap-3").children(
              Button(h, { variant: "ghost", size: "icon" })
                .attr("aria-label", "Previous track")
                .class(iconButton)
                .on("click", Message.Skipped({ by: -1 }))
                .children(
                  Glyph(h, {
                    viewBox: "0 0 16 16",
                    paths: [{ d: "M3.5 3v10", strokeWidth: "2" }, { d: "M12.5 3.5v9L6 8z", fill: "currentColor" }]
                  })
                ),
              Button(h, { size: "icon", className: cn(iconButton, "size-12") })
                .attr("aria-label", model.playing ? "Pause" : "Play")
                .on("click", Message.Toggled())
                .children(
                  motionEl(h.span.key(model.playing ? "pause" : "play").class("flex"), {
                    initial: reduced ? false : { opacity: 0, scale: 0.85 },
                    animate: { opacity: 1, scale: 1 },
                    transition: { duration: 0.15, ease: "easeOut" }
                  }).children(playIcon)
                ),
              Button(h, { variant: "ghost", size: "icon" })
                .attr("aria-label", "Next track")
                .class(iconButton)
                .on("click", Message.Skipped({ by: 1 }))
                .children(
                  Glyph(h, {
                    viewBox: "0 0 16 16",
                    paths: [{ d: "M12.5 3v10", strokeWidth: "2" }, { d: "M3.5 3.5v9L10 8z", fill: "currentColor" }]
                  })
                )
            ),
            h.ul
              .attr("aria-label", "Keyboard shortcuts")
              .class("flex flex-wrap justify-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground")
              .children(
                KeyHint(h, ["Space"], "Play or pause"),
                KeyHint(h, ["J", "L"], "Back or ahead 10 s"),
                KeyHint(h, ["P", "N"], "Previous or next")
              )
          ),
          // The playlist.
          h.div
            .class("flex min-w-0 flex-col gap-2 border-t border-border p-3 @2xl:border-t-0 @2xl:border-l")
            .children(
              h.div.class("flex flex-wrap items-center justify-between gap-2 px-2 pt-1").children(
                h.div.class("min-w-0").children(
                  h.h3.class("text-sm font-medium").children("Playlist"),
                  h.p
                    .class("text-xs tabular-nums text-muted-foreground")
                    .children(`${tracks.length} tracks, ${clock(totalSeconds)}`)
                ),
                h.div.class("flex items-center gap-1").children(
                  Button(h, { variant: "ghost", size: "icon" })
                    .attr("aria-label", model.muted ? "Unmute" : "Mute")
                    .attr("aria-pressed", model.muted ? "true" : "false")
                    .class(iconButton)
                    .on("click", Message.Muted())
                    .children(
                      Glyph(h, {
                        viewBox: "0 0 16 16",
                        paths: model.muted
                          ? [{ d: "M2.5 6h2.5l3.5-3v10L5 10H2.5z", fill: "currentColor" }, { d: "M11 6l3 4M14 6l-3 4" }]
                          : [
                              { d: "M2.5 6h2.5l3.5-3v10L5 10H2.5z", fill: "currentColor" },
                              { d: "M10.5 5.5a3.5 3.5 0 0 1 0 5M12.5 3.5a6.5 6.5 0 0 1 0 9" }
                            ]
                      })
                    ),
                  Slider(h, {
                    key: "media-player-volume",
                    className: cn(SLIDER_CLASS, "w-24"),
                    value: [shown],
                    min: 0,
                    max: 100,
                    step: 1,
                    onValueChange: (v) => Message.Volumed({ value: v[0] ?? 0 }),
                    attrs: { "data-volume": "" }
                  })
                )
              ),
              h.ol.attr("aria-label", "Tracks").class("flex flex-col gap-0.5").children(
                tracks.map((t, i) => {
                  const active = i === model.track
                  const highlight = { layoutId: "media-player-highlight", transition: springInteraction }
                  return h.li.key(t.id).class("relative").children(
                    active
                      ? h.span
                          .attr("aria-hidden", "true")
                          .class("absolute inset-0 rounded-lg bg-muted")
                          .style(firstStyle(highlight))
                          .onMount(motion(highlight))
                          .children(h.span.class("absolute inset-y-2 left-0 w-0.5 rounded-full bg-chart-1"))
                      : null,
                    Button(h, { variant: "ghost" })
                      .class("relative h-auto w-full justify-start px-4 py-2 text-left")
                      .attr("aria-current", active ? "true" : undefined)
                      .attr(
                        "aria-label",
                        `${t.title}, ${t.album}, ${spokenClock(t.seconds)}${active ? (model.playing ? ", playing" : ", paused") : ""}`
                      )
                      .on("click", Message.Picked({ index: i }))
                      .children(
                        h.span.class("grid w-full grid-cols-[1.5rem_1fr_auto] items-center gap-3 py-1 font-normal").children(
                          h.span.class("flex justify-center text-xs tabular-nums text-muted-foreground").children(
                            active
                              ? h.span
                                  .attr("aria-hidden", "true")
                                  .class("flex h-3.5 w-3.5 items-end justify-between")
                                  .onMount(Equalizer({ playing: model.playing }))
                                  .children(
                                    [0, 1, 2].map((b) =>
                                      h.span
                                        .key(`bar-${b}`)
                                        .class("h-full w-1 origin-bottom rounded-full bg-chart-1")
                                        .style({ transform: "scaleY(0.3)" })
                                    )
                                  )
                              : String(i + 1)
                          ),
                          h.span.class("flex min-w-0 flex-col").children(
                            h.span
                              .class(cn("truncate text-sm text-foreground", active && "font-medium"))
                              .children(t.title),
                            h.span.class("truncate text-xs text-muted-foreground").children(t.album)
                          ),
                          h.span.class("text-xs tabular-nums text-muted-foreground").children(clock(t.seconds))
                        )
                      )
                  )
                })
              )
            )
        )
      )
  }
})
