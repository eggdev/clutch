// use-toast: shadcn's toast store, a reducer plus a module-level state that
// listeners follow. Same constants and the same reducer as the original.
// There is no JSX to hold an element, so content is a string or a view function:
// `title` and `description` take `(h) => view`, and `action` takes either a
// description of the action button (`ToastActionSpec`) or
// `(h, toast) => view`, where `toast.action({ altText })` builds the
// `<ToastAction>` the way the original's `action: <ToastAction altText>` does.

import type { Html } from "effect/ui/html"

import type { ToastParts } from "@/components/ui/toast"

const TOAST_LIMIT = 1
const TOAST_REMOVE_DELAY = 1000000

export interface ToastActionSpec {
  /** Radix's `altText`: what a screen reader announces for the action. */
  readonly altText: string
  readonly label: string
  readonly className?: string | undefined
  readonly onClick?: (() => void) | undefined
}

/** A string, or a view: the port of a `React.ReactNode`. */
export type ToastContent = string | ((h: Html.H<any>) => unknown)

/** `ToastActionElement`: the view of an `<ToastAction>` (and anything beside it). */
export type ToastActionView = (h: Html.H<any>, toast: ToastParts<any>) => unknown

export interface ToasterToast {
  readonly id: string
  readonly title?: ToastContent | undefined
  readonly description?: ToastContent | undefined
  readonly action?: ToastActionSpec | ToastActionView | undefined
  /** Radix's `type`: how the toast is announced. */
  readonly type?: "foreground" | "background" | undefined
  readonly variant?: "default" | "destructive" | null | undefined
  readonly className?: string | undefined
  readonly duration?: number | undefined
  readonly open?: boolean | undefined
  readonly onOpenChange?: ((open: boolean) => void) | undefined
}

const actionTypes = {
  ADD_TOAST: "ADD_TOAST",
  UPDATE_TOAST: "UPDATE_TOAST",
  DISMISS_TOAST: "DISMISS_TOAST",
  REMOVE_TOAST: "REMOVE_TOAST"
} as const

let count = 0

function genId() {
  count = (count + 1) % Number.MAX_VALUE
  return count.toString()
}

type ActionType = typeof actionTypes

type Action =
  | { type: ActionType["ADD_TOAST"]; toast: ToasterToast }
  | { type: ActionType["UPDATE_TOAST"]; toast: Partial<ToasterToast> }
  | { type: ActionType["DISMISS_TOAST"]; toastId?: ToasterToast["id"] | undefined }
  | { type: ActionType["REMOVE_TOAST"]; toastId?: ToasterToast["id"] | undefined }

export interface State {
  readonly toasts: ReadonlyArray<ToasterToast>
}

const toastTimeouts = new Map<string, ReturnType<typeof setTimeout>>()

const addToRemoveQueue = (toastId: string) => {
  if (toastTimeouts.has(toastId)) {
    return
  }

  const timeout = setTimeout(() => {
    toastTimeouts.delete(toastId)
    dispatch({
      type: "REMOVE_TOAST",
      toastId
    })
  }, TOAST_REMOVE_DELAY)

  toastTimeouts.set(toastId, timeout)
}

export const reducer = (state: State, action: Action): State => {
  switch (action.type) {
    case "ADD_TOAST":
      return {
        ...state,
        toasts: [action.toast, ...state.toasts].slice(0, TOAST_LIMIT)
      }

    case "UPDATE_TOAST":
      return {
        ...state,
        toasts: state.toasts.map((t) => t.id === action.toast.id ? { ...t, ...action.toast } : t)
      }

    case "DISMISS_TOAST": {
      const { toastId } = action

      // ! Side effects ! - This could be extracted into a dismissToast() action,
      // but I'll keep it here for simplicity
      if (toastId) {
        addToRemoveQueue(toastId)
      } else {
        state.toasts.forEach((toast) => {
          addToRemoveQueue(toast.id)
        })
      }

      return {
        ...state,
        toasts: state.toasts.map((t) =>
          t.id === toastId || toastId === undefined
            ? {
              ...t,
              open: false
            }
            : t
        )
      }
    }
    case "REMOVE_TOAST":
      if (action.toastId === undefined) {
        return {
          ...state,
          toasts: []
        }
      }
      return {
        ...state,
        toasts: state.toasts.filter((t) => t.id !== action.toastId)
      }
  }
}

const listeners: Array<(state: State) => void> = []

let memoryState: State = { toasts: [] }

function dispatch(action: Action) {
  memoryState = reducer(memoryState, action)
  listeners.forEach((listener) => {
    listener(memoryState)
  })
}

export type Toast = Omit<ToasterToast, "id">

function toast({ ...props }: Toast) {
  const id = genId()

  const update = (props: ToasterToast) =>
    dispatch({
      type: "UPDATE_TOAST",
      toast: { ...props, id }
    })
  const dismiss = () => dispatch({ type: "DISMISS_TOAST", toastId: id })

  dispatch({
    type: "ADD_TOAST",
    toast: {
      ...props,
      id,
      open: true,
      onOpenChange: (open) => {
        if (!open) dismiss()
      }
    }
  })

  return {
    id,
    dismiss,
    update
  }
}

/** The state right now: what `useToast` returns on its first render. */
const getState = (): State => memoryState

/**
 * `useToast`'s `useEffect`: follow the state. Returns the function that stops.
 */
const subscribe = (listener: (state: State) => void): (() => void) => {
  listeners.push(listener)
  return () => {
    const index = listeners.indexOf(listener)
    if (index > -1) {
      listeners.splice(index, 1)
    }
  }
}

/** `useToast()`: the state as it is now, with `toast` and `dismiss`. */
function useToast() {
  return {
    ...memoryState,
    toast,
    dismiss: (toastId?: string) => dispatch({ type: "DISMISS_TOAST", toastId })
  }
}

export { getState, subscribe, toast, useToast }
