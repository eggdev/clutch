/**
 * React's task order for the state a DOM event sets.
 *
 * React renders the state a discrete event sets (click, keydown, input,
 * focus, pointerdown ...) synchronously, before the event returns. It renders
 * the state a continuous event sets (mouseover / mouseout / mouseenter /
 * mouseleave, pointerover / pointerout / pointerenter / pointerleave,
 * mousemove, pointermove, scroll, wheel, drag ...) in a scheduler task after
 * the event. The Effect runtime applies a message in the event's own microtask
 * (`Scheduler.MixedScheduler("sync")` in `src/main.ts`), so a component that
 * handles a continuous event changes state a task before React does. That
 * matters when the browser sends a `mouseleave` and a new `mouseover` for one
 * layout change, as it does while a full-page screenshot resizes the
 * viewport: the frame in between still shows the old hover in React.
 *
 * Send the message a continuous event causes through `reactTask(run)`. It
 * runs `run` in its own task, in the order the tasks were queued, as one
 * batch like React's. A discrete event runs every queued task first
 * (`flushReactTasks`, installed here on `window` in the capture phase), so
 * the click that follows a pointer leave sees the leave applied, as it does
 * when React processes the queue in order. A component whose handler needs
 * the same order before an input of its own (a frame callback, an event this
 * module does not list) calls `flushReactTasks()` itself.
 *
 * A handler declared with `.on("mouseenter", Message.Hovered(...))` sends its
 * message inline, so the component's `update` defers it: `Hovered` returns
 * `$.run(Task.make({ index }))` for a Command from `reactTaskCommand`,
 * which finishes in the next task and sends the message that applies the
 * change. Both the enter and the leave go through the queue, so a leave
 * followed by an enter keeps its order. A Mount that listens itself calls
 * `reactTask` directly.
 */
import { Effect } from "effect"
import { Command } from "effect/ui"

const live = new Set<{ run: () => void }>()
let channel: MessageChannel | undefined
let posted = false

const runAll = () => {
  // A task that queues another leaves it for the next drain: it is a later task in React too.
  const batch = [...live]
  live.clear()
  for (const task of batch) {
    try {
      task.run()
    } catch (error) {
      reportError(error)
    }
  }
}

const post = () => {
  if (posted) return
  posted = true
  if (typeof MessageChannel === "undefined") {
    setTimeout(() => {
      posted = false
      runAll()
    }, 0)
    return
  }
  if (channel === undefined) {
    channel = new MessageChannel()
    channel.port1.onmessage = () => {
      posted = false
      runAll()
    }
  }
  channel.port2.postMessage(0)
}

/**
 * Runs `run` in a task after the current event, as React renders the state a
 * continuous event sets. Returns a function that cancels it. A cancelled or
 * already flushed task does nothing.
 */
export const reactTask = (run: () => void): (() => void) => {
  const task = { run }
  live.add(task)
  post()
  return () => {
    live.delete(task)
  }
}

/** An effect that finishes in a `reactTask`, and is cancelled with its fiber. */
export const nextReactTask: Effect.Effect<void> = Effect.callback<void>((resume) => {
  const cancel = reactTask(() => resume(Effect.void))
  return Effect.sync(cancel)
})

/**
 * A Command that waits a `reactTask` and then sends `applied(args)`: the state
 * a `mouseenter` / `mouseleave` handler sets, applied a task late as React
 * renders it. The handler's message `update` returns `$.run(Task.make(args))`,
 * and `applied` builds the message whose `update` makes the change.
 */
export const reactTaskCommand = <In extends Command.ArgsInput, Message>(
  name: string,
  args: In,
  applied: (args: Command.ArgsOf<In>) => Message
) => Command.make(name, { args }, (given: Command.ArgsOf<In>) => nextReactTask.pipe(Effect.as(applied(given))))

/** Runs every queued `reactTask` now, in order, as React does before a discrete event. */
export const flushReactTasks = (): void => {
  if (live.size > 0) runAll()
}

/** The events React renders synchronously (its discrete event priority). */
const discreteEvents = [
  "pointerdown", "pointerup", "pointercancel", "mousedown", "mouseup", "click", "dblclick", "contextmenu",
  "keydown", "keyup", "beforeinput", "input", "change", "submit", "focusin", "focusout",
  "touchstart", "touchend", "touchcancel", "dragstart", "dragend", "drop", "cut", "copy", "paste"
]

if (typeof window !== "undefined") {
  for (const type of discreteEvents) {
    window.addEventListener(type, flushReactTasks, { capture: true, passive: true })
  }
}
