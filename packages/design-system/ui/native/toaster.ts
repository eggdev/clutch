import * as Native from '@effect/ui-native/Native';
import { toast as toastStyles } from '@repo/design-system/ui/native/styles/toast';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Toast, ToastProvider, ToastViewport } from '@repo/design-system/ui/native/toast';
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

type Host = ThemedH<typeof ToasterMessage.Type>;
type Content = Native.NoTextInput<typeof ToasterMessage.Type>;
type Box = Native.ViewElement<typeof ToasterMessage.Type, never, Native.ViewEvents, 'view'>;
type Text = Native.TextElement<typeof ToasterMessage.Type, never, Native.TextEvents, 'text'>;
type Parts = ToastParts<Text, Box>;

const provider = ToastProvider();

const isContent = (fn: (h: never) => unknown): fn is (h: Host) => Content =>
  typeof fn === 'function';
const isView = (
  fn: (h: never, toast: never) => unknown,
): fn is (h: Host, toast: Parts) => Content => typeof fn === 'function';

const present = (value: ToastStoredContent | undefined): value is ToastStoredContent =>
  value !== undefined && value !== '';

/** The children of one toast: its text, its action and its close button. */
function toastView(h: Host, toast: ToasterToast, t: Parts) {
  const styles = toastStyles(h.reads.theme);
  const { title, description, action } = toast;
  const destructive = toast.variant === 'destructive';
  const tone = destructive ? styles.destructive.text : styles.card.text;
  // A string is a text of the toast's own; a view function draws what it likes.
  const drawn = (value: ToastStoredContent, text: Text): Content => {
    if (typeof value === 'function') {
      return isContent(value) ? value(h) : null;
    }
    return text.children(value);
  };
  const button = (spec: ToastActionSpec) =>
    t
      .action({ altText: spec.altText, onClick: spec.onClick })
      .children(h.text.style({ ...styles.action.text, color: tone.color }).children(spec.label));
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
    h.view
      .style(styles.body.view)
      .children(
        present(title) && drawn(title, t.title()),
        present(description) && drawn(description, t.description()),
      ),
    actionNode(),
    t.close(),
  ];
}

const Control = Native.component({ ...toasterSpec, reads: nativeThemeReads }).make({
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
export function Toaster<M>(h: ThemedH<M>, options: ToasterOptions = {}) {
  return Control(h, { key: options.key });
}

/** The host a toast's views draw with, and the parts they get. */
export type ToasterHost = Host;
export type ToasterParts = Parts;
