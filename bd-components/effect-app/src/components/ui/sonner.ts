import { Effect, Queue, Schema, Stream } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import "./sonner.css"

// Sonner: the sonner library (2.0.8) and shadcn's `<Toaster />` around it.
//
// `toast` is the library's store: the same ids, update-by-id, dismiss queue and
// `promise`. `Toaster` is its component, with the library's markup
// (`data-sonner-toaster`, `data-sonner-toast`, `--offset`, `--initial-height`,
// ...), its CSS (`sonner.css`, the library's stylesheet) and its timing: the
// enter transition after mount, the stack that expands on hover, the swipe to
// dismiss, the 4 second timer that pauses while the stack is expanded, being
// pressed, or the page hidden, and the 200 ms before a removed toast leaves.
//
// There is no JSX to hold a React element, so wherever the library takes a node
// (`title`, `description`, `icon`, `icons`, `toast.custom`) this takes a string
// or a view function `(h) => view`, and where it takes an element for `action`
// or `cancel` it takes `(h) => view` (the button, markup and all) in place of
// `{ label, onClick }`. Handlers inside such a view return `undefined`.

const VISIBLE_TOASTS_AMOUNT = 3
const VIEWPORT_OFFSET = "24px"
const MOBILE_VIEWPORT_OFFSET = "16px"
const TOAST_LIFETIME = 4000
const TOAST_WIDTH = 356
const GAP = 14
const SWIPE_THRESHOLD = 45
const TIME_BEFORE_UNMOUNT = 200

// -----------------------------------------------------------------------------
// The store
// -----------------------------------------------------------------------------

export type ToastTypes = "normal" | "action" | "success" | "info" | "warning" | "error" | "loading" | "default"
export type Position = "top-left" | "top-right" | "bottom-left" | "bottom-right" | "top-center" | "bottom-center"
export type SwipeDirection = "top" | "right" | "bottom" | "left"
type StyleRecord = Readonly<Record<string, string | number>>
/** A string, or a view: the port of a `React.ReactNode`. A function gets `h`. */
export type Content = string | ((h: any) => unknown)
type TitleT = Content

/** The port of a React element given as `action` or `cancel`: it draws the button itself. */
export type ActionView = (h: any) => unknown

export interface ToasterIcons {
  readonly success?: Content | null | undefined
  readonly info?: Content | null | undefined
  readonly warning?: Content | null | undefined
  readonly error?: Content | null | undefined
  readonly loading?: Content | undefined
  readonly close?: Content | undefined
}

export interface ToastClassnames {
  readonly toast?: string | undefined
  readonly title?: string | undefined
  readonly description?: string | undefined
  readonly loader?: string | undefined
  readonly closeButton?: string | undefined
  readonly cancelButton?: string | undefined
  readonly actionButton?: string | undefined
  readonly success?: string | undefined
  readonly error?: string | undefined
  readonly info?: string | undefined
  readonly warning?: string | undefined
  readonly loading?: string | undefined
  readonly default?: string | undefined
  readonly content?: string | undefined
  readonly icon?: string | undefined
}

/** What the callbacks of an action get as `event`. */
export interface ActionEvent {
  defaultPrevented: boolean
  preventDefault: () => void
}

export interface Action {
  readonly label: string
  readonly onClick?: ((event: ActionEvent) => void) | undefined
  readonly actionButtonStyle?: StyleRecord | undefined
}

export interface ToastT {
  readonly id: number | string
  readonly toasterId?: string | undefined
  readonly title?: TitleT | undefined
  readonly type?: ToastTypes | undefined
  readonly icon?: Content | null | undefined
  /** What `toast.custom` draws in place of the title. */
  readonly jsx?: Content | undefined
  readonly richColors?: boolean | undefined
  readonly invert?: boolean | undefined
  readonly closeButton?: boolean | undefined
  readonly dismissible?: boolean | undefined
  readonly description?: TitleT | undefined
  readonly duration?: number | undefined
  readonly delete?: boolean | undefined
  readonly action?: Action | ActionView | undefined
  readonly cancel?: Action | ActionView | undefined
  readonly onDismiss?: ((toast: ToastT) => void) | undefined
  readonly onAutoClose?: ((toast: ToastT) => void) | undefined
  readonly promise?: unknown
  readonly cancelButtonStyle?: StyleRecord | undefined
  readonly actionButtonStyle?: StyleRecord | undefined
  readonly style?: StyleRecord | undefined
  readonly unstyled?: boolean | undefined
  readonly className?: string | undefined
  readonly classNames?: ToastClassnames | undefined
  readonly descriptionClassName?: string | undefined
  readonly position?: Position | undefined
  readonly testId?: string | undefined
  /** Internal: counts each time the store changes the toast. */
  readonly rev?: number | undefined
}

export type ExternalToast = Omit<ToastT, "id" | "type" | "title" | "jsx" | "delete" | "promise" | "rev"> & {
  readonly id?: number | string | undefined
}

interface DismissSignal {
  readonly id: number | string
  readonly dismiss: true
}

type Published = (ToastT | DismissSignal) & { readonly title?: TitleT | undefined }
type Subscriber = (toast: Published) => void

export interface PromiseExternalData<T> extends Omit<ExternalToast, "description"> {
  readonly loading?: string | undefined
  readonly success?: string | ((data: T) => string | ExternalToast & { message: string }) | undefined
  readonly error?: string | ((error: unknown) => string | ExternalToast & { message: string }) | undefined
  readonly description?: TitleT | ((data: any) => string) | undefined
  readonly finally?: (() => void) | undefined
}

const MAX_HISTORY_SIZE = 100
let toastsCounter = 1

const getToastId = (data?: { readonly id?: number | string | undefined }): number | string =>
  typeof data?.id === "number" || (data?.id as string | undefined)?.length! > 0 ? data!.id! : toastsCounter++

type CreateData = ExternalToast & { readonly message?: TitleT | undefined; readonly type?: ToastTypes | undefined }

class Observer {
  subscribers: Array<Subscriber> = []
  toasts: Array<ToastT | DismissSignal> = []
  dismissedToasts = new Set<number | string>()
  pendingDismissals = new Map<number | string, number>()

  subscribe = (subscriber: Subscriber) => {
    this.subscribers.push(subscriber)
    // A toast made before the `Toaster` subscribed is replayed to it.
    this.getActiveToasts().forEach((toast) => subscriber(toast))
    return () => {
      const index = this.subscribers.indexOf(subscriber)
      this.subscribers.splice(index, 1)
    }
  }

  publish = (data: Published) => {
    this.subscribers.forEach((subscriber) => subscriber(data))
  }

  addToast = (data: ToastT) => {
    this.publish(data)
    this.toasts = [...this.toasts, data]
    this.trimHistory()
  }

  // Keeps the history bounded without dropping a toast that is still on screen.
  trimHistory = () => {
    let toRemove = this.toasts.length - MAX_HISTORY_SIZE
    if (toRemove <= 0) return
    this.toasts = this.toasts.filter((toast) => {
      if (toRemove > 0 && this.dismissedToasts.has(toast.id)) {
        this.dismissedToasts.delete(toast.id)
        toRemove--
        return false
      }
      return true
    })
  }

  create = (data: CreateData): number | string => {
    const { message, ...rest } = data
    const id = getToastId(data)
    // A dismissal that has not reached the subscribers yet is cancelled: the
    // toast is still on screen, so this updates it.
    const pendingDismissal = this.pendingDismissals.get(id)
    if (pendingDismissal !== undefined) {
      cancelAnimationFrame(pendingDismissal)
      this.pendingDismissals.delete(id)
      this.dismissedToasts.delete(id)
    }
    const wasDismissed = this.dismissedToasts.has(id)
    const dismissible = data.dismissible === undefined ? true : data.dismissible
    if (wasDismissed) {
      this.dismissedToasts.delete(id)
      // The earlier toast with this id is gone: drop it, do not merge into it.
      this.toasts = this.toasts.filter((toast) => toast.id !== id)
    }
    const alreadyExists = wasDismissed ? undefined : this.toasts.find((toast) => toast.id === id)
    if (alreadyExists) {
      this.toasts = this.toasts.map((toast) => {
        if (toast.id === id) {
          this.publish({ ...toast, ...data, id, title: message } as ToastT)
          return { ...toast, ...data, id, dismissible, title: message } as ToastT
        }
        return toast
      })
    } else {
      this.addToast({ title: message, ...rest, dismissible, id } as ToastT)
    }
    return id
  }

  dismiss = (id?: number | string | null) => {
    if (id === undefined || id === null) {
      this.getActiveToasts().forEach((toast) => {
        this.dismissedToasts.add(toast.id)
        this.subscribers.forEach((subscriber) => subscriber({ id: toast.id, dismiss: true }))
      })
      return id
    }
    this.dismissedToasts.add(id)
    const alreadyPending = this.pendingDismissals.get(id)
    if (alreadyPending !== undefined) cancelAnimationFrame(alreadyPending)
    this.pendingDismissals.set(
      id,
      requestAnimationFrame(() => {
        this.pendingDismissals.delete(id)
        this.subscribers.forEach((subscriber) => subscriber({ id, dismiss: true }))
      })
    )
    return id
  }

  message = (message: TitleT, data?: ExternalToast) => this.create({ ...data, message, type: undefined })
  /** A toast drawn by `jsx(id)` alone. It has no type, so it resets the one of the toast it replaces. */
  custom = (jsx: (id: number | string) => Content, data?: ExternalToast) => {
    const id = getToastId(data)
    this.create({ ...data, jsx: jsx(id), id, type: undefined } as CreateData)
    return id
  }
  error = (message: TitleT, data?: ExternalToast) => this.create({ ...data, message, type: "error" })
  success = (message: TitleT, data?: ExternalToast) => this.create({ ...data, type: "success", message })
  info = (message: TitleT, data?: ExternalToast) => this.create({ ...data, type: "info", message })
  warning = (message: TitleT, data?: ExternalToast) => this.create({ ...data, type: "warning", message })
  loading = (message: TitleT, data?: ExternalToast) => this.create({ ...data, type: "loading", message })

  promise = <T>(promise: Promise<T> | (() => Promise<T>), data?: PromiseExternalData<T>) => {
    if (!data) return
    let id: number | string | undefined = undefined
    if (data.loading !== undefined) {
      id = this.create({
        ...data,
        promise,
        type: "loading",
        message: data.loading,
        description: typeof data.description !== "function" ? data.description : undefined
      } as CreateData)
    }
    const p = Promise.resolve(promise instanceof Function ? promise() : promise)
    let shouldDismiss = id !== undefined
    let result: ["resolve", T] | ["reject", unknown] | undefined
    const settle = async (kind: "error" | "success", value: unknown) => {
      shouldDismiss = false
      const source = kind === "error" ? data.error : data.success
      const promiseData = typeof source === "function" ? await (source as (v: unknown) => any)(value) : source
      const description = typeof data.description === "function"
        ? await (data.description as (v: unknown) => string)(value)
        : data.description
      const isExtendedResult = typeof promiseData === "object" && promiseData !== null
      const toastSettings = isExtendedResult ? promiseData : { message: promiseData }
      this.create({ id, type: kind, description, ...toastSettings } as CreateData)
    }
    const originalPromise = p
      .then(async (response) => {
        result = ["resolve", response]
        const asResponse = response as any
        const isHttp = asResponse && typeof asResponse === "object" && "ok" in asResponse &&
          typeof asResponse.ok === "boolean" && "status" in asResponse && typeof asResponse.status === "number"
        if (isHttp && !asResponse.ok) {
          await settle("error", `HTTP error! status: ${asResponse.status}`)
        } else if (response instanceof Error) {
          await settle("error", response)
        } else if (data.success !== undefined) {
          await settle("success", response)
        }
      })
      .catch(async (error) => {
        result = ["reject", error]
        if (data.error !== undefined) await settle("error", error)
      })
      .finally(() => {
        if (shouldDismiss) {
          // Still loading, and will be for good: dismiss it.
          this.dismiss(id)
          id = undefined
        }
        data.finally?.call(data)
      })
    const unwrap = () =>
      new Promise<T>((resolve, reject) =>
        originalPromise.then(() => result![0] === "reject" ? reject(result![1]) : resolve(result![1] as T)).catch(reject)
      )
    if (typeof id !== "string" && typeof id !== "number") return { unwrap }
    return Object.assign(id as any, { unwrap })
  }

  getActiveToasts = () => this.toasts.filter((toast) => !this.dismissedToasts.has(toast.id))
}

const ToastState = new Observer()

const basicToast = (message: TitleT, data?: ExternalToast) => ToastState.message(message, data)

const toast = Object.assign(
  basicToast,
  {
    success: ToastState.success,
    info: ToastState.info,
    warning: ToastState.warning,
    error: ToastState.error,
    custom: ToastState.custom,
    message: ToastState.message,
    promise: ToastState.promise,
    dismiss: ToastState.dismiss,
    loading: ToastState.loading
  },
  {
    getHistory: () => ToastState.toasts,
    getToasts: () => ToastState.getActiveToasts()
  }
)

// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------

const cn = (...classes: ReadonlyArray<string | false | null | undefined>) => classes.filter(Boolean).join(" ")

const getDefaultSwipeDirections = (position: string) => {
  const [y, x] = position.split("-")
  const directions: Array<string> = []
  if (y) directions.push(y)
  if (x) directions.push(x)
  return directions
}

const getDocumentDirection = () => {
  if (typeof window === "undefined" || typeof document === "undefined") return "ltr"
  const dirAttribute = document.documentElement.getAttribute("dir")
  if (dirAttribute === "auto" || !dirAttribute) return window.getComputedStyle(document.documentElement).direction
  return dirAttribute
}

type OffsetValue = string | number | { top?: string | number; right?: string | number; bottom?: string | number; left?: string | number }

const assignOffset = (defaultOffset: OffsetValue | undefined, mobileOffset: OffsetValue | undefined) => {
  const styles: Record<string, string> = {}
  ;[defaultOffset, mobileOffset].forEach((offset, index) => {
    const isMobile = index === 1
    const prefix = isMobile ? "--mobile-offset" : "--offset"
    const defaultValue = isMobile ? MOBILE_VIEWPORT_OFFSET : VIEWPORT_OFFSET
    const assignAll = (offset: string | number) => {
      ;(["top", "right", "bottom", "left"] as const).forEach((key) => {
        styles[`${prefix}-${key}`] = typeof offset === "number" ? `${offset}px` : offset
      })
    }
    if (typeof offset === "number" || typeof offset === "string") {
      assignAll(offset)
    } else if (typeof offset === "object") {
      ;(["top", "right", "bottom", "left"] as const).forEach((key) => {
        const value = offset[key]
        if (value === undefined) styles[`${prefix}-${key}`] = defaultValue
        else styles[`${prefix}-${key}`] = typeof value === "number" ? `${value}px` : value
      })
    } else {
      assignAll(defaultValue)
    }
  })
  return styles
}

const styleOf = (...records: ReadonlyArray<StyleRecord | undefined>) => {
  const style: Record<string, string> = {}
  for (const record of records) {
    if (record === undefined) continue
    for (const [name, value] of Object.entries(record)) style[name] = String(value)
  }
  return style
}

interface HeightEntry {
  readonly toastId: number | string
  readonly height: number
  readonly position: string | undefined
}

/** `heightIndex`, `toastsHeightBefore` and `offset` as the library's `Toast` computes them. */
const offsetOf = (toastId: number | string, heights: ReadonlyArray<HeightEntry>, gap: number) => {
  const heightIndex = heights.findIndex((height) => height.toastId === toastId) || 0
  const toastsHeightBefore = heights.reduce((prev, curr, reducerIndex) => reducerIndex >= heightIndex ? prev : prev + curr.height, 0)
  return heightIndex * gap + toastsHeightBefore
}

const resolve = (h: any, value: Content | undefined) => typeof value === "function" ? value(h) : value

/** React compares `title`, `description`, `jsx`, `action` and `cancel` by identity: so does the measure. */
const identities = new WeakMap<object, number>()
let nextIdentity = 1
const identityOf = (value: unknown): string => {
  if (typeof value === "function" || (typeof value === "object" && value !== null && !("label" in value))) {
    let id = identities.get(value as object)
    if (id === undefined) identities.set(value as object, id = nextIdentity++)
    return `#${id}`
  }
  if (typeof value === "object" && value !== null) return String((value as Action).label)
  return String(value ?? "")
}

// -----------------------------------------------------------------------------
// One toast
// -----------------------------------------------------------------------------

const ToastMsg = UiSchema.TaggedEnum({
  Mounted: {},
  /** `initial`: the first measure, which also adds the height to the list. */
  Measured: { height: Schema.Number, initial: Schema.Boolean },
  Delete: {},
  ProgrammaticDelete: {},
  AutoClosed: {},
  RemoveElapsed: {},
  Patch: { patch: Schema.Any },
  SwipedAway: { direction: Schema.String },
  PressedClose: {},
  PointerDown: {}
})

const ToastEvents = UiSchema.TaggedEnum({
  HeightAdded: { height: Schema.Number },
  HeightMeasured: { height: Schema.Number },
  HeightRemoved: {},
  Remove: {},
  Dismissed: {},
  AutoClosed: {}
})

type ToastMessage = typeof ToastMsg.Type

const SonnerToastBehavior = Mount.makeStream(
  "SonnerToastBehavior",
  {
    args: {
      mounted: Schema.Boolean,
      contentKey: Schema.String,
      paused: Schema.Boolean,
      duration: Schema.Number,
      noTimer: Schema.Boolean,
      rev: Schema.Number,
      deleted: Schema.Boolean,
      removed: Schema.Boolean,
      dismissible: Schema.Boolean,
      disabled: Schema.Boolean,
      swipeDirections: Schema.Array(Schema.String),
      swipeOut: Schema.Boolean
    }
  },
  (node: unknown, args, changes) =>
    Stream.callback<ToastMessage>((queue) =>
      Effect.gen(function*() {
        if (!(node instanceof HTMLElement)) return
        const li = node
        const offer = (message: ToastMessage) => Queue.offerUnsafe(queue, message)
        let current = args

        // `remainingTime`, and the timer effect's refs.
        let remainingTime = current.duration
        let closeTimerStartTime = 0
        let lastCloseTimerStartTime = 0
        let timeoutId: ReturnType<typeof setTimeout> | undefined
        let isDocumentHidden = document.hidden

        const runTimer = () => {
          clearTimeout(timeoutId)
          if (current.noTimer) return
          if (current.paused || isDocumentHidden) {
            // pauseTimer
            if (lastCloseTimerStartTime < closeTimerStartTime) {
              const elapsedTime = new Date().getTime() - closeTimerStartTime
              remainingTime = remainingTime - elapsedTime
            }
            lastCloseTimerStartTime = new Date().getTime()
          } else {
            // startTimer
            if (remainingTime === Infinity) return
            closeTimerStartTime = new Date().getTime()
            timeoutId = setTimeout(() => offer(ToastMsg.AutoClosed()), remainingTime)
          }
        }
        const onVisibility = () => {
          isDocumentHidden = document.hidden
          runTimer()
        }
        document.addEventListener("visibilitychange", onVisibility)

        // The first effects: the enter transition, the height, the timer.
        // Reading the layout first gives the transition a state to start from.
        void li.getBoundingClientRect()
        offer(ToastMsg.Mounted())
        offer(ToastMsg.Measured({ height: li.getBoundingClientRect().height, initial: true }))
        runTimer()
        if (current.deleted) offer(ToastMsg.ProgrammaticDelete())

        // The height layout effect: after mounted, and when the content changes.
        const measure = () => {
          const originalHeight = li.style.height
          li.style.height = "auto"
          const newHeight = li.getBoundingClientRect().height
          li.style.height = originalHeight
          offer(ToastMsg.Measured({ height: newHeight, initial: false }))
        }

        // The swipe.
        let pointerStart: { x: number; y: number } | null = null
        let dragStartTime: Date | null = null
        let swipeDirection: "x" | "y" | null = null
        let swiping = false
        const patch = (value: Record<string, unknown>) => offer(ToastMsg.Patch({ patch: value }))
        const onPointerDown = (event: PointerEvent) => {
          if (event.button === 2) return
          if (current.disabled || !current.dismissible) return
          dragStartTime = new Date()
          offer(ToastMsg.PointerDown())
          // Keeps the pointer, even outside the toast, while swiping.
          ;(event.target as Element).setPointerCapture(event.pointerId)
          if ((event.target as Element).tagName === "BUTTON") return
          swiping = true
          patch({ swiping: true })
          pointerStart = { x: event.clientX, y: event.clientY }
        }
        const onPointerUp = () => {
          if (current.swipeOut || !current.dismissible) return
          pointerStart = null
          const swipeAmountX = Number(li.style.getPropertyValue("--swipe-amount-x").replace("px", "") || 0)
          const swipeAmountY = Number(li.style.getPropertyValue("--swipe-amount-y").replace("px", "") || 0)
          const timeTaken = new Date().getTime() - dragStartTime!.getTime()
          const swipeAmount = swipeDirection === "x" ? swipeAmountX : swipeAmountY
          const velocity = Math.abs(swipeAmount) / timeTaken
          // Movement against an allowed direction is dampened, so a flick can still pass.
          const isAllowedDirection = swipeDirection === "x"
            ? current.swipeDirections.includes(swipeAmountX > 0 ? "right" : "left")
            : current.swipeDirections.includes(swipeAmountY > 0 ? "bottom" : "top")
          if (isAllowedDirection && (Math.abs(swipeAmount) >= SWIPE_THRESHOLD || velocity > 0.11)) {
            offer(ToastMsg.SwipedAway({
              direction: swipeDirection === "x" ? (swipeAmountX > 0 ? "right" : "left") : (swipeAmountY > 0 ? "down" : "up")
            }))
            return
          }
          li.style.setProperty("--swipe-amount-x", "0px")
          li.style.setProperty("--swipe-amount-y", "0px")
          swiping = false
          swipeDirection = null
          patch({ isSwiped: false, swiping: false })
        }
        const onPointerMove = (event: PointerEvent) => {
          if (!pointerStart || !current.dismissible) return
          const isHighlighted = (window.getSelection()?.toString().length ?? 0) > 0
          if (isHighlighted) return
          const yDelta = event.clientY - pointerStart.y
          const xDelta = event.clientX - pointerStart.x
          // The direction locks on the first move, and applies from the next one.
          const lockedDirection = swipeDirection
          if (!swipeDirection && (Math.abs(xDelta) > 1 || Math.abs(yDelta) > 1)) {
            swipeDirection = Math.abs(xDelta) > Math.abs(yDelta) ? "x" : "y"
          }
          const swipeAmount = { x: 0, y: 0 }
          const getDampening = (delta: number) => {
            const factor = Math.abs(delta) / 20
            return 1 / (1.5 + factor)
          }
          const directions = current.swipeDirections
          if (lockedDirection === "y") {
            if (directions.includes("top") || directions.includes("bottom")) {
              if ((directions.includes("top") && yDelta < 0) || (directions.includes("bottom") && yDelta > 0)) {
                swipeAmount.y = yDelta
              } else {
                const dampenedDelta = yDelta * getDampening(yDelta)
                swipeAmount.y = Math.abs(dampenedDelta) < Math.abs(yDelta) ? dampenedDelta : yDelta
              }
            }
          } else if (lockedDirection === "x") {
            if (directions.includes("left") || directions.includes("right")) {
              if ((directions.includes("left") && xDelta < 0) || (directions.includes("right") && xDelta > 0)) {
                swipeAmount.x = xDelta
              } else {
                const dampenedDelta = xDelta * getDampening(xDelta)
                swipeAmount.x = Math.abs(dampenedDelta) < Math.abs(xDelta) ? dampenedDelta : xDelta
              }
            }
          }
          if (Math.abs(swipeAmount.x) > 0 || Math.abs(swipeAmount.y) > 0) patch({ isSwiped: true })
          li.style.setProperty("--swipe-amount-x", `${swipeAmount.x}px`)
          li.style.setProperty("--swipe-amount-y", `${swipeAmount.y}px`)
        }
        const onDragEnd = () => {
          swiping = false
          swipeDirection = null
          pointerStart = null
          patch({ swiping: false })
        }
        li.addEventListener("pointerdown", onPointerDown)
        li.addEventListener("pointerup", onPointerUp)
        li.addEventListener("pointermove", onPointerMove)
        li.addEventListener("dragend", onDragEnd)

        // `deleteToast`'s timer: a removed toast leaves after the exit transition.
        let removeTimer: ReturnType<typeof setTimeout> | undefined
        if (current.removed) removeTimer = setTimeout(() => offer(ToastMsg.RemoveElapsed()), TIME_BEFORE_UNMOUNT)

        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            clearTimeout(timeoutId)
            clearTimeout(removeTimer)
            document.removeEventListener("visibilitychange", onVisibility)
            li.removeEventListener("pointerdown", onPointerDown)
            li.removeEventListener("pointerup", onPointerUp)
            li.removeEventListener("pointermove", onPointerMove)
            li.removeEventListener("dragend", onDragEnd)
            void swiping
          })
        )
        yield* Stream.runForEach(changes, (next) =>
          Effect.gen(function*() {
            const before = current
            current = next
            if (next.duration !== before.duration) remainingTime = next.duration
            const timerChanged = next.paused !== before.paused || next.noTimer !== before.noTimer || next.rev !== before.rev
            if (timerChanged) runTimer()
            if (next.deleted && !before.deleted) offer(ToastMsg.ProgrammaticDelete())
            if (next.removed && !before.removed) {
              removeTimer = setTimeout(() => offer(ToastMsg.RemoveElapsed()), TIME_BEFORE_UNMOUNT)
            }
            if (next.mounted && (!before.mounted || next.contentKey !== before.contentKey)) {
              // After the render that wrote the new content.
              yield* Effect.yieldNow
              if (li.isConnected) measure()
            }
          })).pipe(Effect.forkScoped)
      })
    )
)

const ToastProps = Schema.Struct({
  toast: Schema.Any,
  toastsLength: Schema.Number,
  index: Schema.Number,
  heights: Schema.Any,
  expanded: Schema.Boolean,
  interacting: Schema.Boolean,
  position: Schema.String,
  gap: Schema.Number,
  visibleToasts: Schema.Number,
  expandByDefault: Schema.Boolean,
  defaultRichColors: Schema.optional(Schema.Boolean),
  invert: Schema.optional(Schema.Boolean),
  unstyled: Schema.optional(Schema.Boolean),
  closeButton: Schema.optional(Schema.Boolean),
  duration: Schema.optional(Schema.Number),
  className: Schema.optional(Schema.String),
  descriptionClassName: Schema.optional(Schema.String),
  classNames: Schema.Any,
  style: Schema.Any,
  cancelButtonStyle: Schema.Any,
  actionButtonStyle: Schema.Any,
  closeButtonAriaLabel: Schema.optional(Schema.String),
  swipeDirections: Schema.Any,
  icons: Schema.Any
})

type ToastPropsT = typeof ToastProps.Type

const offsetFromProps = (props: ToastPropsT) =>
  offsetOf((props.toast as ToastT).id, props.heights as ReadonlyArray<HeightEntry>, props.gap)

/** `deleteToast`: the toast starts leaving, and its height leaves the list. */
const deleted = ($: any, changes: object = {}) =>
  $.evolve({ ...changes, removed: true, offsetBeforeRemove: offsetFromProps($.props) }).emit(ToastEvents.HeightRemoved())

const SonnerToast = Html.component({
  name: "SonnerToast",
  props: ToastProps,
  model: Schema.Struct({
    swipeOutDirection: Schema.NullOr(Schema.String),
    mounted: Schema.Boolean,
    removed: Schema.Boolean,
    swiping: Schema.Boolean,
    swipeOut: Schema.Boolean,
    isSwiped: Schema.Boolean,
    offsetBeforeRemove: Schema.Number,
    initialHeight: Schema.Number
  }),
  message: ToastMsg,
  events: ToastEvents
}).make({
  init: () => ({
    swipeOutDirection: null,
    mounted: false,
    removed: false,
    swiping: false,
    swipeOut: false,
    isSwiped: false,
    offsetBeforeRemove: 0,
    initialHeight: 0
  }),
  update: {
    Mounted: ($) => $.evolve({ mounted: true }),
    Measured: ($, { height, initial }) =>
      $.evolve({ initialHeight: height }).emit(initial ? ToastEvents.HeightAdded({ height }) : ToastEvents.HeightMeasured({ height })),
    Delete: ($) => deleted($),
    ProgrammaticDelete: ($) => deleted($).emit(ToastEvents.Dismissed()),
    AutoClosed: ($) => deleted($).emit(ToastEvents.AutoClosed()),
    RemoveElapsed: ($) => $.evolve({}).emit(ToastEvents.Remove()),
    Patch: ($, { patch }) => $.evolve(patch as any),
    SwipedAway: ($, { direction }) =>
      deleted($, { swipeOutDirection: direction, swipeOut: true }).emit(ToastEvents.Dismissed()),
    PointerDown: ($) => $.evolve({ offsetBeforeRemove: offsetFromProps($.props) }),
    PressedClose: ($) => {
      const toast = $.props.toast as ToastT
      if (toast.type === "loading" || toast.dismissible === false) return $.model
      return deleted($).emit(ToastEvents.Dismissed())
    }
  },
  view: (h, model) => toastView(h as any, h.props, model)
})

// -----------------------------------------------------------------------------
// The toast's markup
// -----------------------------------------------------------------------------

const svgNode = (h: any, tag: string, attrs: Record<string, string>, ...children: ReadonlyArray<any>) =>
  h[tag].attrs(attrs).children(...children)

const iconSvg = (h: any, viewBox: string, d: string) =>
  svgNode(
    h,
    "svg",
    { xmlns: "http://www.w3.org/2000/svg", viewBox, fill: "currentColor", height: "20", width: "20", "aria-hidden": "true" },
    svgNode(h, "path", { "fill-rule": "evenodd", d, "clip-rule": "evenodd" })
  )

const SUCCESS_PATH =
  "M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z"
const WARNING_PATH =
  "M9.401 3.003c1.155-2 4.043-2 5.197 0l7.355 12.748c1.154 2-.29 4.5-2.599 4.5H4.645c-2.309 0-3.752-2.5-2.598-4.5L9.4 3.003zM12 8.25a.75.75 0 01.75.75v3.75a.75.75 0 01-1.5 0V9a.75.75 0 01.75-.75zm0 8.25a.75.75 0 100-1.5.75.75 0 000 1.5z"
const INFO_PATH =
  "M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a.75.75 0 000 1.5h.253a.25.25 0 01.244.304l-.459 2.066A1.75 1.75 0 0010.747 15H11a.75.75 0 000-1.5h-.253a.25.25 0 01-.244-.304l.459-2.066A1.75 1.75 0 009.253 9H9z"
const ERROR_PATH =
  "M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-8-5a.75.75 0 01.75.75v4.5a.75.75 0 01-1.5 0v-4.5A.75.75 0 0110 5zm0 10a1 1 0 100-2 1 1 0 000 2z"

const getAsset = (h: any, type: ToastTypes | undefined) => {
  switch (type) {
    case "success":
      return iconSvg(h, "0 0 20 20", SUCCESS_PATH)
    case "info":
      return iconSvg(h, "0 0 20 20", INFO_PATH)
    case "warning":
      return iconSvg(h, "0 0 24 24", WARNING_PATH)
    case "error":
      return iconSvg(h, "0 0 20 20", ERROR_PATH)
    default:
      return null
  }
}

const closeIcon = (h: any) =>
  svgNode(
    h,
    "svg",
    {
      xmlns: "http://www.w3.org/2000/svg",
      width: "12",
      height: "12",
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "1.5",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "aria-hidden": "true"
    },
    svgNode(h, "line", { x1: "18", y1: "6", x2: "6", y2: "18" }),
    svgNode(h, "line", { x1: "6", y1: "6", x2: "18", y2: "18" })
  )

const BARS = Array.from({ length: 12 }, (_, i) => i)

const loader = (h: any, className: string, visible: boolean) =>
  h.div.attrs({ class: cn("sonner-loading-wrapper", className), "data-visible": String(visible) }).children(
    h.div.attrs({ class: "sonner-spinner" }).children(
      ...BARS.map((i) => h.div.attrs({ class: "sonner-loading-bar" }).key(`spinner-bar-${i}`))
    )
  )

const actionEvent = (): ActionEvent => {
  const event: ActionEvent = {
    defaultPrevented: false,
    preventDefault: () => {
      event.defaultPrevented = true
    }
  }
  return event
}

const toastView = (h: any, props: ToastPropsT, model: any) => {
  const toast = props.toast as ToastT
  const classNames = (props.classNames ?? {}) as ToastClassnames
  const own = toast.classNames ?? {}
  const index = props.index
  const toastType = toast.type
  const typeKey = (toastType ?? "default") as keyof ToastClassnames
  const dismissible = toast.dismissible !== false
  const closeButton = toast.closeButton ?? props.closeButton
  const invert = toast.invert || props.invert
  const disabled = toastType === "loading"
  const [y, x] = props.position.split("-")
  const duration = toast.duration || props.duration || TOAST_LIFETIME
  const expanded = Boolean(props.expanded || (props.expandByDefault && model.mounted))
  const swipeDirections = (props.swipeDirections as ReadonlyArray<string> | undefined) ?? getDefaultSwipeDirections(props.position)
  const richColors = toast.richColors ?? props.defaultRichColors

  const attrs: Record<string, string> = {
    tabindex: "0",
    class: cn(props.className, toast.className, classNames.toast, own.toast, classNames[typeKey], own[typeKey]),
    "data-sonner-toast": "",
    "data-styled": String(!Boolean(toast.jsx || toast.unstyled || props.unstyled)),
    "data-mounted": String(model.mounted),
    "data-promise": String(Boolean(toast.promise)),
    "data-swiped": String(model.isSwiped),
    "data-removed": String(model.removed),
    "data-visible": String(index + 1 <= props.visibleToasts),
    "data-index": String(index),
    "data-front": String(index === 0),
    "data-swiping": String(model.swiping),
    "data-dismissible": String(dismissible),
    "data-swipe-out": String(model.swipeOut),
    "data-expanded": String(expanded)
  }
  if (richColors !== undefined) attrs["data-rich-colors"] = String(richColors)
  if (y !== undefined) attrs["data-y-position"] = y
  if (x !== undefined) attrs["data-x-position"] = x
  if (toastType !== undefined) attrs["data-type"] = toastType
  if (invert !== undefined) attrs["data-invert"] = String(invert)
  if (model.swipeOutDirection !== null) attrs["data-swipe-direction"] = model.swipeOutDirection
  if (toast.testId !== undefined) attrs["data-testid"] = toast.testId

  const noTimer = Boolean(toast.promise && toastType === "loading") || duration === Infinity || toastType === "loading"
  const contentKey = [toast.title, toast.description, toast.jsx, toast.icon, toast.action, toast.cancel].map(identityOf).join("\u0000")
  const icons = (props.icons ?? {}) as ToasterIcons
  const typeIcon = toastType === undefined ? undefined : icons[toastType as keyof ToasterIcons]
  const icon = resolve(h, toast.icon || typeIcon || undefined) ?? getAsset(h, toastType)
  const hasIcon = Boolean(toastType || toast.icon || toast.promise) && toast.icon !== null &&
    (typeIcon !== null || Boolean(toast.icon))
  // The library's `getLoadingIcon`: the `icons.loading` node, or the spinner.
  const loadingIcon = () =>
    icons.loading
      ? h.div
        .attrs({ class: cn(classNames.loader, own.loader, "sonner-loader"), "data-visible": String(toastType === "loading") })
        .children(resolve(h, icons.loading))
      : loader(h, cn(classNames.loader, own.loader), toastType === "loading")
  const cancel = toast.cancel
  const action = toast.action
  const cancelStyle = toast.cancelButtonStyle ?? props.cancelButtonStyle
  const actionStyle = toast.actionButtonStyle ?? props.actionButtonStyle

  const li = h.li
    .attrs(attrs)
    .style({
      "--index": String(index),
      "--toasts-before": String(index),
      "--z-index": String(props.toastsLength - index),
      "--offset": `${model.removed ? model.offsetBeforeRemove : offsetFromProps(props)}px`,
      "--initial-height": props.expandByDefault ? "auto" : `${model.initialHeight}px`,
      ...styleOf(props.style as StyleRecord | undefined, toast.style)
    })
    .onMount(SonnerToastBehavior({
      mounted: model.mounted,
      contentKey,
      paused: Boolean(props.expanded || props.interacting),
      duration: Number.isFinite(duration) ? duration : 0,
      noTimer,
      rev: toast.rev ?? 0,
      deleted: toast.delete === true,
      removed: model.removed,
      dismissible,
      disabled,
      swipeDirections,
      swipeOut: model.swipeOut
    }))

  return li.children(
    closeButton && !toast.jsx && toastType !== "loading"
      ? h.button
        .key("close")
        .attrs({
          "aria-label": props.closeButtonAriaLabel ?? "Close toast",
          "data-disabled": String(disabled),
          "data-close-button": "true",
          class: cn(classNames.closeButton, own.closeButton)
        })
        .on("click", disabled || !dismissible ? () => undefined : ToastMsg.PressedClose())
        .children(icons.close ? resolve(h, icons.close) : closeIcon(h))
      : null,
    hasIcon
      ? h.div
        .key("icon")
        .attrs({ "data-icon": "", class: cn(classNames.icon, own.icon) })
        .children(
          toastType === "loading"
            ? (resolve(h, toast.icon || undefined) || loadingIcon())
            : toast.promise
            ? loadingIcon()
            : null,
          toastType !== "loading" ? icon : null
        )
      : null,
    h.div
      .key("content")
      .attrs({ "data-content": "", class: cn(classNames.content, own.content) })
      .children(
        h.div.key("title").attrs({ "data-title": "", class: cn(classNames.title, own.title) }).children(toast.jsx ? resolve(h, toast.jsx) : resolve(h, toast.title)),
        toast.description
          ? h.div
            .key("description")
            .attrs({
              "data-description": "",
              class: cn(props.descriptionClassName, toast.descriptionClassName, classNames.description, own.description)
            })
            .children(resolve(h, toast.description))
          : null
      ),
    typeof cancel === "function"
      ? cancel(h)
      : cancel
      ? h.button
        .key("cancel")
        .attrs({ "data-button": "true", "data-cancel": "true", class: cn(classNames.cancelButton, own.cancelButton) })
        .style(styleOf(cancelStyle as StyleRecord | undefined))
        .on("click", () => {
          if (!dismissible) return undefined
          cancel.onClick?.(actionEvent())
          return ToastMsg.Delete()
        })
        .children(cancel.label)
      : null,
    typeof action === "function"
      ? action(h)
      : action
      ? h.button
        .key("action")
        .attrs({ "data-button": "true", "data-action": "true", class: cn(classNames.actionButton, own.actionButton) })
        .style(styleOf(actionStyle as StyleRecord | undefined))
        .on("click", () => {
          const event = actionEvent()
          action.onClick?.(event)
          return event.defaultPrevented ? undefined : ToastMsg.Delete()
        })
        .children(action.label)
      : null
  )
}

// -----------------------------------------------------------------------------
// The Toaster
// -----------------------------------------------------------------------------

const SonnerMsg = UiSchema.TaggedEnum({
  Published: { toast: Schema.Any },
  DismissRequested: { id: Schema.Any },
  Removed: { id: Schema.Any },
  HeightAdded: { id: Schema.Any, height: Schema.Number, position: Schema.Any },
  HeightMeasured: { id: Schema.Any, height: Schema.Number, position: Schema.Any },
  HeightRemoved: { id: Schema.Any },
  SetExpanded: { expanded: Schema.Boolean },
  SetInteracting: { interacting: Schema.Boolean },
  SetTheme: { theme: Schema.String }
})

type SonnerMessage = typeof SonnerMsg.Type

const SonnerRoot = Mount.makeStream(
  "SonnerRoot",
  { args: { hotkey: Schema.Array(Schema.String), theme: Schema.String } },
  (node: unknown, args, changes) =>
    Stream.callback<SonnerMessage>((queue) =>
      Effect.gen(function*() {
        if (!(node instanceof HTMLElement)) return
        const section = node
        let closed = false
        let current = args
        const offer = (message: SonnerMessage) => {
          if (!closed) Queue.offerUnsafe(queue, message)
        }
        const list = () => {
          const lists = section.querySelectorAll("ol")
          return lists.length === 0 ? null : lists[lists.length - 1]!
        }

        // `Toaster`'s effect that follows the store.
        const unsubscribe = ToastState.subscribe((toast) => {
          if ("dismiss" in toast) {
            // Not batched with other state updates.
            requestAnimationFrame(() => offer(SonnerMsg.DismissRequested({ id: toast.id })))
            return
          }
          setTimeout(() => offer(SonnerMsg.Published({ toast })), 0)
        })

        // The hotkey and Escape.
        const onKeyDown = (event: KeyboardEvent) => {
          const hotkey = current.hotkey
          const isHotkeyPressed = hotkey.length > 0 &&
            hotkey.every((key) => (event as unknown as Record<string, unknown>)[key] || event.code === key)
          const ol = list()
          if (isHotkeyPressed) {
            offer(SonnerMsg.SetExpanded({ expanded: true }))
            ol?.focus()
          }
          if (event.code === "Escape" && ol && (document.activeElement === ol || ol.contains(document.activeElement))) {
            offer(SonnerMsg.SetExpanded({ expanded: false }))
          }
        }
        document.addEventListener("keydown", onKeyDown)

        // The theme, and the system's while `theme` is "system".
        let removeSystemListener: (() => void) | undefined
        const applyTheme = (theme: string) => {
          removeSystemListener?.()
          removeSystemListener = undefined
          if (theme !== "system") {
            offer(SonnerMsg.SetTheme({ theme }))
            return
          }
          const query = window.matchMedia("(prefers-color-scheme: dark)")
          offer(SonnerMsg.SetTheme({ theme: query.matches ? "dark" : "light" }))
          const onChange = ({ matches }: MediaQueryListEvent) => offer(SonnerMsg.SetTheme({ theme: matches ? "dark" : "light" }))
          query.addEventListener("change", onChange)
          removeSystemListener = () => query.removeEventListener("change", onChange)
        }
        applyTheme(current.theme)

        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            closed = true
            unsubscribe()
            document.removeEventListener("keydown", onKeyDown)
            removeSystemListener?.()
          })
        )
        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            const before = current
            current = next
            if (next.theme !== before.theme) applyTheme(next.theme)
          })).pipe(Effect.forkScoped)
      })
    )
)

/** The `<ol>`: the stack opens on hover, a press pauses the timers, focus returns on the way out. */
const SonnerList = Mount.makeStream(
  "SonnerList",
  { args: { interacting: Schema.Boolean } },
  (node: unknown, args, changes) =>
    Stream.callback<SonnerMessage>((queue) =>
      Effect.gen(function*() {
        if (!(node instanceof HTMLElement)) return
        const ol = node
        let current = args
        let isFocusWithin = false
        let lastFocused: HTMLElement | null = null
        const offer = (message: SonnerMessage) => Queue.offerUnsafe(queue, message)
        const notDismissible = (event: Event) =>
          event.target instanceof HTMLElement && event.target.dataset.dismissible === "false"

        const onFocusIn = (event: FocusEvent) => {
          if (notDismissible(event)) return
          if (!isFocusWithin) {
            isFocusWithin = true
            lastFocused = event.relatedTarget as HTMLElement | null
          }
        }
        const onFocusOut = (event: FocusEvent) => {
          if (isFocusWithin && !ol.contains(event.relatedTarget as Node | null)) {
            isFocusWithin = false
            if (lastFocused) {
              lastFocused.focus({ preventScroll: true })
              lastFocused = null
            }
          }
        }
        const expand = () => offer(SonnerMsg.SetExpanded({ expanded: true }))
        const onMouseLeave = () => {
          // Not while a toast is being pressed, e.g. swiped.
          if (!current.interacting) offer(SonnerMsg.SetExpanded({ expanded: false }))
        }
        const onDragEnd = () => offer(SonnerMsg.SetExpanded({ expanded: false }))
        const onPointerDown = (event: PointerEvent) => {
          if (notDismissible(event)) return
          offer(SonnerMsg.SetInteracting({ interacting: true }))
        }
        const onPointerUp = () => offer(SonnerMsg.SetInteracting({ interacting: false }))

        ol.addEventListener("focusin", onFocusIn)
        ol.addEventListener("focusout", onFocusOut)
        ol.addEventListener("mouseenter", expand)
        ol.addEventListener("mousemove", expand)
        ol.addEventListener("mouseleave", onMouseLeave)
        ol.addEventListener("dragend", onDragEnd)
        ol.addEventListener("pointerdown", onPointerDown)
        ol.addEventListener("pointerup", onPointerUp)

        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            ol.removeEventListener("focusin", onFocusIn)
            ol.removeEventListener("focusout", onFocusOut)
            ol.removeEventListener("mouseenter", expand)
            ol.removeEventListener("mousemove", expand)
            ol.removeEventListener("mouseleave", onMouseLeave)
            ol.removeEventListener("dragend", onDragEnd)
            ol.removeEventListener("pointerdown", onPointerDown)
            ol.removeEventListener("pointerup", onPointerUp)
            // The list is gone: focus goes back to where it was.
            if (lastFocused) {
              lastFocused.focus({ preventScroll: true })
              lastFocused = null
              isFocusWithin = false
            }
          })
        )
        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            current = next
          })).pipe(Effect.forkScoped)
      })
    )
)

export type SwipeDirections = ReadonlyArray<SwipeDirection>

export interface ToasterProps {
  readonly id?: string | undefined
  readonly invert?: boolean | undefined
  readonly position?: Position | undefined
  readonly hotkey?: ReadonlyArray<string> | undefined
  readonly expand?: boolean | undefined
  readonly closeButton?: boolean | undefined
  readonly className?: string | undefined
  readonly offset?: OffsetValue | undefined
  readonly mobileOffset?: OffsetValue | undefined
  readonly theme?: "light" | "dark" | "system" | undefined
  readonly richColors?: boolean | undefined
  readonly duration?: number | undefined
  readonly style?: StyleRecord | undefined
  readonly visibleToasts?: number | undefined
  readonly toastOptions?: {
    readonly className?: string | undefined
    readonly descriptionClassName?: string | undefined
    readonly closeButton?: boolean | undefined
    readonly duration?: number | undefined
    readonly style?: StyleRecord | undefined
    readonly unstyled?: boolean | undefined
    readonly classNames?: ToastClassnames | undefined
    readonly cancelButtonStyle?: StyleRecord | undefined
    readonly actionButtonStyle?: StyleRecord | undefined
    readonly closeButtonAriaLabel?: string | undefined
  } | undefined
  readonly dir?: "rtl" | "ltr" | "auto" | undefined
  readonly gap?: number | undefined
  readonly customAriaLabel?: string | undefined
  readonly containerAriaLabel?: string | undefined
  readonly swipeDirections?: SwipeDirections | undefined
  readonly icons?: ToasterIcons | undefined
}

const withDefaults = (heights: ReadonlyArray<HeightEntry>, toastId: number | string, entry: HeightEntry) =>
  heights.some((height) => height.toastId === toastId)
    ? heights.map((height) => height.toastId === toastId ? { ...height, height: entry.height } : height)
    : [entry, ...heights]

/** What the `useEffect` on `toasts` does: the stack stays shut with one toast or none. */
const settled = ($: any, changes: Record<string, unknown>) => {
  const toasts = (changes.toasts ?? $.model.toasts) as ReadonlyArray<ToastT>
  return $.evolve(toasts.length <= 1 ? { ...changes, expanded: false } : changes)
}

const SonnerToaster = Html.component({
  name: "SonnerToaster",
  props: Schema.Struct({ options: Schema.Any }),
  model: Schema.Struct({
    toasts: Schema.Any,
    heights: Schema.Any,
    expanded: Schema.Boolean,
    interacting: Schema.Boolean,
    actualTheme: Schema.String
  }),
  message: SonnerMsg
}).make({
  init: () => ({ toasts: [], heights: [], expanded: false, interacting: false, actualTheme: "light" }),
  update: {
    Published: ($, { toast }) => {
      const toasts = $.model.toasts as ReadonlyArray<ToastT>
      const existing = toasts.findIndex((t) => t.id === toast.id)
      if (existing !== -1) {
        const merged = { ...toasts[existing], ...toast, rev: (toasts[existing]!.rev ?? 0) + 1 }
        return settled($, { toasts: [...toasts.slice(0, existing), merged, ...toasts.slice(existing + 1)] })
      }
      return settled($, { toasts: [{ ...toast, rev: 0 }, ...toasts] })
    },
    DismissRequested: ($, { id }) =>
      settled($, {
        toasts: ($.model.toasts as ReadonlyArray<ToastT>).map((t) => t.id === id ? { ...t, delete: true, rev: (t.rev ?? 0) + 1 } : t)
      }),
    Removed: ($, { id }) =>
      settled($, {
        toasts: ($.model.toasts as ReadonlyArray<ToastT>).filter((t) => t.id !== id),
        heights: ($.model.heights as ReadonlyArray<HeightEntry>).filter((height) => height.toastId !== id)
      }),
    HeightAdded: ($, { id, height, position }) =>
      $.evolve({ heights: [{ toastId: id, height, position }, ...($.model.heights as ReadonlyArray<HeightEntry>)] }),
    HeightMeasured: ($, { id, height, position }) =>
      $.evolve({ heights: withDefaults($.model.heights as ReadonlyArray<HeightEntry>, id, { toastId: id, height, position }) }),
    HeightRemoved: ($, { id }) =>
      $.evolve({ heights: ($.model.heights as ReadonlyArray<HeightEntry>).filter((height) => height.toastId !== id) }),
    SetExpanded: ($, { expanded }) => $.model.expanded === expanded ? $.model : $.evolve({ expanded }),
    SetInteracting: ($, { interacting }) => $.model.interacting === interacting ? $.model : $.evolve({ interacting }),
    SetTheme: ($, { theme }) => $.model.actualTheme === theme ? $.model : $.evolve({ actualTheme: theme })
  },
  view: (h, model) => {
    const o = (h as any).props.options as ToasterProps
    const position = o.position ?? "bottom-right"
    const hotkey = o.hotkey ?? ["altKey", "KeyT"]
    const visibleToasts = o.visibleToasts ?? VISIBLE_TOASTS_AMOUNT
    const gap = o.gap ?? GAP
    const dir = o.dir ?? getDocumentDirection()
    const containerAriaLabel = o.containerAriaLabel ?? "Notifications"
    const toastOptions = o.toastOptions
    const hotkeyLabel = hotkey.join("+").replace(/Key/g, "").replace(/Digit/g, "")

    const all = model.toasts as ReadonlyArray<ToastT>
    const filtered = o.id ? all.filter((t) => t.toasterId === o.id) : all.filter((t) => !t.toasterId)
    const positions = Array.from(new Set([position as Position].concat(filtered.filter((t) => t.position).map((t) => t.position!))))
    const heights = model.heights as ReadonlyArray<HeightEntry>

    return (h as any).section
      .attrs({
        "aria-label": o.customAriaLabel ?? `${containerAriaLabel} ${hotkeyLabel}`,
        tabindex: "-1",
        "aria-live": "polite",
        "aria-relevant": "additions text",
        "aria-atomic": "false",
        "data-react-aria-top-layer": "true"
      })
      .onMount(SonnerRoot({ hotkey, theme: o.theme ?? "light" }))
      .children(
        ...positions.map((pos, positionIndex) => {
          const [y, x] = pos.split("-")
          if (!filtered.length) return null
          const attrs: Record<string, string> = {
            dir: dir === "auto" ? getDocumentDirection() : dir,
            tabindex: "-1",
            "data-sonner-toaster": "true",
            "data-sonner-theme": model.actualTheme
          }
          if (o.className) attrs.class = o.className
          if (y !== undefined) attrs["data-y-position"] = y
          if (x !== undefined) attrs["data-x-position"] = x
          return (h as any).ol
            .key(pos)
            .attrs(attrs)
            .style({
              "--front-toast-height": `${heights[0]?.height || 0}px`,
              "--width": `${TOAST_WIDTH}px`,
              "--gap": `${gap}px`,
              ...styleOf(o.style),
              ...assignOffset(o.offset, o.mobileOffset)
            })
            .onMount(SonnerList({ interacting: model.interacting }))
            .children(
              ...filtered
                .filter((t) => !t.position && positionIndex === 0 || t.position === pos)
                .map((t, index) =>
                  SonnerToast(h as any, {
                    key: (h as any).id("sonner-toast", t.id),
                    props: omitUndefined({
                      toast: t,
                      toastsLength: filtered.filter((other) => other.position == t.position).length,
                      index,
                      heights: heights.filter((height) => height.position == t.position),
                      expanded: model.expanded,
                      interacting: model.interacting,
                      position: pos,
                      gap,
                      visibleToasts,
                      expandByDefault: o.expand ?? false,
                      defaultRichColors: o.richColors,
                      invert: o.invert,
                      unstyled: toastOptions?.unstyled,
                      closeButton: toastOptions?.closeButton ?? o.closeButton,
                      duration: toastOptions?.duration ?? o.duration,
                      className: toastOptions?.className,
                      descriptionClassName: toastOptions?.descriptionClassName,
                      classNames: toastOptions?.classNames,
                      style: toastOptions?.style,
                      cancelButtonStyle: toastOptions?.cancelButtonStyle,
                      actionButtonStyle: toastOptions?.actionButtonStyle,
                      closeButtonAriaLabel: toastOptions?.closeButtonAriaLabel,
                      swipeDirections: o.swipeDirections,
                      icons: o.icons
                    }) as any,
                    onEmit: {
                      HeightAdded: ({ height }: { height: number }) =>
                        SonnerMsg.HeightAdded({ id: t.id, height, position: t.position }),
                      HeightMeasured: ({ height }: { height: number }) =>
                        SonnerMsg.HeightMeasured({ id: t.id, height, position: t.position }),
                      HeightRemoved: () => SonnerMsg.HeightRemoved({ id: t.id }),
                      Remove: () => {
                        // A toast that left without the store knowing is dismissed there too.
                        if (!t.delete) ToastState.dismiss(t.id)
                        return SonnerMsg.Removed({ id: t.id })
                      },
                      Dismissed: () => {
                        t.onDismiss?.(t)
                        return undefined
                      },
                      AutoClosed: () => {
                        t.onAutoClose?.(t)
                        return undefined
                      }
                    }
                  } as any)
                )
            )
        })
      )
  }
})

const omitUndefined = <T extends Record<string, unknown>>(value: T) =>
  Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as T

const toasterClasses: ToastClassnames = {
  toast:
    "group toast group-[.toaster]:bg-background group-[.toaster]:text-foreground group-[.toaster]:rounded-[0.75rem] group-[.toaster]:border group-[.toaster]:border-border group-[.toaster]:shadow-[0_0.25rem_1rem_0_oklch(0_0_0/0.08)]",
  description: "group-[.toast]:text-muted-foreground",
  actionButton: "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground group-[.toast]:rounded-lg",
  cancelButton: "group-[.toast]:bg-secondary group-[.toast]:text-muted-foreground group-[.toast]:rounded-lg",
  error: "group-[.toaster]:text-destructive group-[.toaster]:border-destructive/30",
  success: "group-[.toaster]:text-emerald-700 group-[.toaster]:border-emerald-200"
}

/** shadcn's `<Toaster />`: sonner's, with the app's classes. */
const Toaster = <M>(h: Html.H<M>, props: ToasterProps & { readonly key?: string | undefined } = {}) => {
  const { key, ...rest } = props
  const options: ToasterProps = {
    className: "toaster group",
    toastOptions: { classNames: toasterClasses },
    ...rest
  }
  return (SonnerToaster as any)(h, { ...(key === undefined ? {} : { key }), props: { options } })
}

export { toast, Toaster }
