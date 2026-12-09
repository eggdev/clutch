# Feedback: loading, empty, error and messages

Source of truth: [options.ts](../../packages/design-system/ui/options.ts), [alert.ts](../../packages/design-system/ui/web/alert.ts), [empty.ts](../../packages/design-system/ui/web/empty.ts), [skeleton.ts](../../packages/design-system/ui/web/skeleton.ts) and [sonner-store.ts](../../packages/design-system/ui/sonner-store.ts).
Each state's copy follows the [UX thesis](./ux.md#honest-states).

## Choose the feedback

Ask in this order. The first yes wins.

```text
Did a read fail?
 └── Yes -> Alert variant 'destructive': what failed, and a Retry button. Never EmptyState.
Did a write fail, or did the server refuse it?
 └── Yes -> Alert variant 'destructive' beside the thing that failed
Is a write waiting for the server?
 └── Yes -> the Button that started it, with loading: true
Is data not on the device yet, and would the layout shift when it arrives?
 └── Yes -> Skeleton in the shape of the content
Is a wait running inline, beside a line of text, with no known shape?
 └── Yes -> Spinner size 'sm' and the text, such as "Searching 4 sources"
Is the progress measurable, such as an upload?
 └── Yes -> Progress with value, and a visible label beside it
Did the read work and find nothing?
 └── Yes -> EmptyState
Did an action finish whose result is not on screen?
 └── Yes -> a toast: toast({ title, description })
Is it a lasting note about the screen that is not an error?
 └── Yes -> Alert with no variant
```

## Alert

Use `Alert` for a message that stays on the screen: a failed read, a refused write, a lasting note.
Use a toast for a short confirmation that the user can miss.

- `variant`: `destructive` or none. Nothing else exists. `destructive` draws the `danger` border and `error-fg` text.
- `size`: `sm` or none. Use `sm` inside a card, a form or a list. Product code always passes `sm`.
- `icon`: a Lucide icon. A `destructive` alert always passes `icon: CircleAlert`, so the error carries a border, an icon and text.
- `tone` (`neutral`, `accent`, `danger`) is the older form of `variant`. Never pass it.

```ts
// Correct: from features/notes/web/notes-screen.ts, with the third error signal added.
rejection &&
  Alert(h, {
    variant: 'destructive',
    size: 'sm',
    icon: CircleAlert,
    description: rejection.reason,
  });

// Incorrect: a failed read shown as an empty list. The user thinks the data is gone.
result._tag === 'Failure' ? EmptyState(h, { title: 'No notes yet' }) : list;
```

A failed read says what failed and offers a retry: "Could not load notes." and a `secondary` "Try again" button.

## EmptyState

Use `EmptyState` when a read worked and found nothing, or with `tone: 'error'` when a load failed and the place stays empty.
`Empty` takes the same options. It stays in the system until its retirement, but product code never picks it.
`EmptyState` takes `title`, `description`, `icon`, `action`, `headingLevel` and `tone`.
`headingLevel` makes the title a heading, for a state that stands for a section.
`tone: 'error'` is for a load that failed. It draws the error border, an alert icon when none is given, and the error title color, and is spoken at once (`role="alert"`). Without a tone, the state is a `role="status"`.

- `title` says what is empty, in the user's words.
- `description` says why, or what fills it, in one sentence.
- `action` is the one next step, as a `Button`. It is `primary` only when no other primary is visible.

```ts
// Correct: from apps/web/src/gallery-samples.ts, with plain copy and an explicit variant.
EmptyState(h, {
  title: 'No files yet',
  icon: Icon(h, { icon: galleryIcons.emptyState, size: 24 }),
  description: 'Files you upload here are shared with the space.',
  action: Button(h, { label: 'Upload', variant: 'primary', size: 'sm', onPress: press }),
});

// Incorrect: a bare muted line. It reads as broken, and offers no next step.
h.p.class('text-fg-muted').children('No items');
```

## Skeleton and Spinner

- **Skeleton:** one block in the shape of the content it stands for. Pass `height`, and `width` when it is not the container's, in spacing steps (`9` is 36px) or as a percent (`'66%'`). `round` draws a circle for an avatar. Never set its height with a class; a width class is layout, which stays allowed. Show it only for data the device does not have. Because: local data renders at once, and a flash of skeleton is noise.
- **Spinner:** a ring with `role="status"`. `size` is `sm` (`16px`), `md` (`20px`, the default), `lg` (`24px`) or `xl` (`32px`). `small` and `large` are aliases. Never pass them.
- **LoadingState:** an animated "working" line for an agent task, such as "Reading files". Never use it for a data load.
- **Progress:** a bar with `value` from 0 to 100. `size` is `sm` (`4px`), `md` (`8px`) or `lg` (`12px`). Use `sm`. It draws no label, so put the label and the percent beside it.

```ts
// Correct: from features/auth/web/auth-frame.ts. A bar in the shape of each field, then the button.
h.div
  .class('flex flex-col gap-4')
  .children(Skeleton(h, { height: 14 }), Skeleton(h, { height: 14 }), Skeleton(h, { height: 9 }));

// Incorrect: a spinner for a whole screen. The layout jumps when the content arrives.
Screen(h).children(Spinner(h, { size: 'xl' }));
```

## Toasts

Use a toast to confirm an action whose result is not on screen, such as "Note moved to Archive".
Never put an error that needs action in a toast. Because: it disappears before the user acts.

The product toast is `Toast`. Raise one with `toast({ title, description })` from `@repo/design-system/ui/toast-store`.
For a result, raise a tone: `toast.success`, `toast.info`, `toast.warning`, `toast.error` or `toast.loading`. Each draws its icon before the text, and an error is announced at once with an error border. Use `toast.error` for a failure that needs nothing from the user, such as a preview that was not made. A failure the user must act on stays on screen, as an `Alert` or the control's own error.
For a write that takes a moment, use `toast.promise(task, { loading, success, error })`. It shows the loading toast, then raises the success or the error as a toast of its own when the task settles, so the result shows even after the user closed the loading toast. Its handle's `dismiss` and `update` follow the toast on screen.
`Toaster(h, { position, visibleToasts, expand })` places the stack. `visibleToasts` defaults to 1. Above 1, on a screen 640px or wider whose pointer can hover, the older toasts stack behind the newest one. They spread out while the pointer or focus is on them, and `expand: true` keeps them in a list. A touch screen always shows the list, so every toast and its action stay reachable.
`Toaster(h)` draws the queued toasts. No toaster is mounted yet, so the first feature that raises a toast mounts `Toaster(h)` once in `apps/web/src/app.ts`.
`Sonner` and its `sonner-store` stay in the system, but product code never uses them. Because: one product has one toast style.

```ts
// Incorrect: from apps/web/src/gallery-toaster.ts. An error that needs action, in a toast, with copy that says nothing.
toast({
  variant: 'destructive',
  title: 'Uh oh! Something went wrong.',
  description: 'There was a problem with your request.',
});
```

## Notification and StatusIndicator

- **Notification:** a card in an inbox or a feed, with `variant` `default`, `success`, `warning` or `destructive`. It is not a toast.
- **StatusIndicator:** a presence dot. `status` is `online`, `offline`, `busy`, `away` or `idle`. `size` is `sm`, `md` (the default) or `lg`. Pass `showLabel`, because color alone fails a color-blind user.

## Duplicates

| Use          | Not in product code | Why                                                                |
| ------------ | ------------------- | ------------------------------------------------------------------ |
| `Skeleton`   | `IxSkeletonSwap`    | A gallery study of a swap with no shift. Size the Skeleton instead |
| `Progress`   | `IxProgressBar`     | A gallery study with its own label row                             |
| `EmptyState` | `Empty`             | One empty state per product. `Empty` stays until it is retired     |
| `Toast`      | `Sonner`            | One toast style per product                                        |
