import { toast as styles } from '@repo/design-system/ui/styles/toast';
import type {
  ToasterOptions,
  ToasterToast,
  ToastActionSpec,
  ToastParts,
  ToastStoredContent,
} from '@repo/design-system/ui/toast-options';
import {
  nothing,
  ToasterMessage,
  toasterSpec,
  toasterState,
} from '@repo/design-system/ui/toast-state';
import { Toast, ToastProvider, ToastViewport } from '@repo/design-system/ui/web/toast';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';

type Host = Html.H<typeof ToasterMessage.Type>;
type Content = View.Children<typeof ToasterMessage.Type, never>[number];
type Div = ReturnType<Host['div']['attr']>;
type Button = ReturnType<Host['button']['attr']>;
type Parts = ToastParts<Div, Button>;

const provider = ToastProvider();

const isContent = (fn: (h: never) => unknown): fn is (h: Host) => Content =>
  typeof fn === 'function';
const isView = (
  fn: (h: never, toast: never) => unknown,
): fn is (h: Host, toast: Parts) => Content => typeof fn === 'function';

/** A string, or what a view function draws. */
function drawn(h: Host, value: ToastStoredContent): Content {
  if (typeof value === 'function') {
    return isContent(value) ? value(h) : null;
  }
  return value;
}

const present = (value: ToastStoredContent | undefined): value is ToastStoredContent =>
  value !== undefined && value !== '';

/** The children of one toast: its text, its action and its close button. */
function toastView(h: Host, toast: ToasterToast, t: Parts) {
  const { title, description, action } = toast;
  const text = h.div.class(stylex.props(styles.body).className);
  const button = (spec: ToastActionSpec) =>
    t
      .action({ altText: spec.altText, className: spec.className, onClick: spec.onClick })
      .children(spec.label);
  const actionNode = () => {
    if (action === undefined) {
      return null;
    }
    if (typeof action === 'object') {
      return button(action);
    }
    return isView(action) ? action(h, t) : null;
  };
  return [
    text.children(
      present(title) && t.title().children(drawn(h, title)),
      present(description) && t.description().children(drawn(h, description)),
    ),
    actionNode(),
    t.close(),
  ];
}

const Control = Html.component(toasterSpec).make({
  ...toasterState,
  view: (h, model) =>
    ToastViewport(h, {
      children: model.toasts
        .filter((toast) => !model.exited.includes(toast.id))
        .map((toast) =>
          Toast(h, provider, {
            key: h.id('toast', toast.id),
            variant: toast.variant,
            className: toast.className,
            duration: toast.duration,
            type: toast.type,
            open: toast.open,
            onOpenChange: (next) => nothing(() => toast.onOpenChange?.(next)),
            onExited: () => ToasterMessage.Exited({ id: toast.id }),
            view: (t) => toastView(h, toast, t),
          }),
        ),
    }),
});

/** shadcn's `<Toaster />`: it draws the toasts of the store in a viewport, and drops a closed one once its exit ends. */
export function Toaster<M>(h: Html.H<M>, options: ToasterOptions = {}) {
  return Control(h, { key: options.key });
}

/** The host a toast's views draw with, and the parts they get. */
export type ToasterHost = Host;
export type ToasterParts = Parts;
