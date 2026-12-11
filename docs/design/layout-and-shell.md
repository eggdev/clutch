# Layout, shell and surfaces

Source of truth: [app.ts](../../apps/web/src/app.ts), [sidebar-options.ts](../../packages/design-system/ui/sidebar-options.ts), [card.ts](../../packages/design-system/ui/web/card.ts), [section-header.ts](../../packages/design-system/ui/web/section-header.ts) and [screen.ts](../../packages/design-system/ui/web/screen.ts).

## The shell

`apps/web/src/app.ts` owns the shell. A feature renders its screen into it, and never builds its own header or sidebar.

- **Desktop, `64rem` and wider:** a `240px` `sidebar` on `bg-bg` with a `border-line` hairline, beside the main canvas. A sticky `h-14` header shows the section name and the account actions.
- **Below `64rem`:** the sidebar hides. The sticky header shows the brand and the account actions. The floating tab bar in [mobile navigation](./mobile-navigation.md) is planned, not built.
- **Focused flows** (sign in, sign up, onboarding): no sidebar and no header. A `max-w-md` `card` sits centered under the brand mark.

Only `apps/web/src/app.ts` and `apps/native/src/app.ts` read the viewport width.
`repo-layout/no-viewport-reads` enforces it. A screen responds to its container with `@container` classes.

## Choose the surface

```text
Is it the frame of a whole screen?
 └── Yes -> Screen
Is it a screen title, with an optional line and one action?
 ├── The screen's own title -> H1, and the action beside it
 └── A section inside the screen -> SectionHeader
Is it a group: a form, a summary, a settings block?
 └── Yes -> Card with CardHeader, CardContent, CardFooter
Is it rows of the same kind?
 └── Yes -> List, ItemList or DataTable (data-display.md)
Is it nothing to show?
 └── Yes -> EmptyState (feedback.md)
Is it a break between two sections of a screen?
 └── Yes -> Separator, or more gap
```

## Screen

A `<main>` capped at `56rem` (`--container-4xl`), centered, with `gap-6` between its children and `px-4 py-6` padding. It has no options.
Every routed screen starts with `screen(h)`.

```ts
// Correct: from features/notes/web/notes-screen.ts. A container query sets the two-column layout.
screen(h)
  .class('@container')
  .children(
    h.div
      .class('flex flex-col gap-6 @xl:flex-row-reverse @xl:items-start @xl:gap-8')
      .children(/* ... */),
  );

// Incorrect: a page frame by hand, with a width the theme does not define.
h.main.class('mx-auto max-w-5xl p-8').children(/* ... */);
```

## SectionHeader

An `h2` title with an optional `description` and one `action` on the right.
`size` is `sm` (`18px`), `md` (`20px`, the default) or `lg` (`24px`). Use `md`, and never `lg`.
Never use `sectionHeader` as the screen's title. It renders an `h2`, so the screen would have no `h1`.
The screen's title is `h1`, as in [type, space and motion](./type-space-motion.md#typography).
Omit `description` unless a user would misunderstand the section without it.

```ts
// Correct: from apps/web/src/gallery-samples.ts, with an explicit variant.
sectionHeader(h, {
  title: 'Residents',
  size: 'md',
  action: button(h, { label: 'Add resident', variant: 'secondary', size: 'sm', onPress: press }),
});
```

## Card

Use `card` for a group a user reads as one thing. Use `list` for rows, and no surface for a single line.

- `size`: `default` or `sm`. `sm` pads `12px`. Pass `size: 'sm'` to `cardContent` too, because it does not inherit.
- `layout`: `stack` (the default) or `row`. `row` lays the children in one line, as the "New note" bar does.
- `flat: true` keeps the border and drops the shadow. Use it for a card inside a card.
- `raised` has no effect. Never pass it.
- Parts: `cardHeader`, `cardTitle` (an `h3`), `cardDescription`, `cardContent` and `cardFooter`.

```ts
// Correct: from features/notes/web/notes-screen.ts. A row card holds the quick-add bar.
card(h, { layout: 'row', size: 'sm' })
  .attr('aria-label', 'Note creation')
  .children(
    textField(h, {
      label: 'New note',
      value: model.title,
      maxLength: maxTitleLength,
      onUpdate: (title) => NotesMessage.UpdatedTitle({ title }),
    }),
    button(h, {
      label: 'Add',
      variant: 'primary',
      size: 'sm',
      onPress: NotesMessage.SubmittedNote(),
    }),
  );

// Incorrect: a whole card wrapped in a link. The user cannot select its text, and a screen reader reads it as one long link.
h.a.attr('href', '/notes').children(card(h).children(/* ... */));
```

## Spacing and width

- `gap-6` between major sections, `gap-4` between cards or fields, `gap-2` between paired controls.
- Write phone classes first, then add `@md:` or `@xl:` container classes for wider space. Because: the phone layout is the one most often forgotten.
- Cap reading copy near `65ch` with `max-w-xl`.
- Never nest a `card` in a `card` without `flat: true`. Because: two shadows read as a mistake.

## Separator

`orientation` is `horizontal` (the default) or `vertical`. `decorative` defaults to `true`, so screen readers skip it.
Pass `decorative: false` only when the break separates content a screen reader should hear as two parts.

## Blocks

Before you design a full screen, read the matching `block-*` module in `packages/design-system/ui/web/`. Each one is a whole screen on the real components, and it is in the system.

- **Shells and settings:** `block-sidebar`, `block-settings-page`, `block-settings-command`, `block-profile-page`
- **Auth and onboarding:** `block-login`, `block-magic-link`, `block-two-factor-setup`, `block-onboarding-survey`
- **Work tracking:** `block-issue-tracker`, `block-kanban-board`, `block-inbox-triage`, `block-project-board`, `block-project-overview`
- **Team and billing:** `block-team-members`, `block-roles-permissions`, `block-invite-people`, `block-billing-overview`, `block-usage-pricing`
- **Analytics and AI:** `block-metrics-dashboard`, `block-activity-feed`, `block-ai-chat`, `block-ai-composer`, `block-agent-tasks`

A converted block takes its data as props, reports each intent as an event and has a meta. Until then it holds sample data: copy its structure and components, never its private styles.

An AI block, such as `block-model-arena`, takes a stream from the caller. The caller grows the text on each chunk and sets its status: `thinking`, `writing` or `done`. The block runs no timer. `Stop` and `Escape` send `onStop`, and the caller marks the answer `stopped`.
