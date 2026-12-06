import { makeToastBus } from '@repo/design-system/ui/toast-bus';
import type { ToastInput, ToasterToast } from '@repo/design-system/ui/toast-options';

/** What the store tells each Toaster: a toast to add or update, or a dismissal. */
export type ToastEvent =
  | { readonly kind: 'add'; readonly toast: ToasterToast }
  | { readonly kind: 'update'; readonly toast: Partial<ToasterToast> & { readonly id: string } }
  | { readonly kind: 'dismiss'; readonly id: string | undefined };

export const toastBus = makeToastBus<ToastEvent>();

let count = 0;
function nextId() {
  count = (count + 1) % Number.MAX_VALUE;
  return count.toString();
}

export const dismissToast = (id?: string) => {
  toastBus.publish({ kind: 'dismiss', id });
};

/**
 * shadcn's `toast`: show a toast, and get back its `id`, a `dismiss` and an
 * `update`. The state of the toasts lives in the Toaster; this only tells it.
 */
export function toast<H = never, P = never>(props: ToastInput<H, P>) {
  const id = nextId();
  const dismiss = () => dismissToast(id);
  const update = (next: Partial<ToastInput<H, P>>) =>
    toastBus.publish({ kind: 'update', toast: { ...next, id } });
  toastBus.publish({
    kind: 'add',
    toast: {
      ...props,
      id,
      open: true,
      onOpenChange: (open) => {
        if (!open) {
          dismiss();
        }
      },
    },
  });
  return { id, dismiss, update };
}

/** shadcn's `useToast()`: `toast` and `dismiss`. The toasts themselves are the Toaster's. */
export const useToast = () => ({ toast, dismiss: dismissToast });
