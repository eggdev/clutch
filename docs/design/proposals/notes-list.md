---
title: Notes screen
status: proposed
date: 2026-12-08
issue: CL-599
screen: features/notes/web/notes-screen.ts
prototype: apps/web/src/proposals/notes-list.ts
gallery: /gallery/proposal-notes-list
directions: [today, a, b, c]
adopted: ''
decided: ''
retired: ''
---

# Notes screen

## Choose

Which direction: A, B or C? "B, but …" works too.

Recommended: **A**, because switching spaces is the screen's second job, and A makes it one press while capture stays one step.

|                    | Thesis                                                                      | Optimizes                                                      | Gives up                                                                                  |
| ------------------ | --------------------------------------------------------------------------- | -------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Today              | Spaces are rows of Open buttons, and every note is an open text field.      |                                                                |                                                                                           |
| A: Spaces rail     | Spaces are navigation, so they live in a rail with the current one marked.  | Switching spaces in one press, with the current space in view. | The rail takes `224px` of desktop width. On a phone, spaces sit behind a select.          |
| B: Composer first  | Capture is the job, so the composer leads and spaces step back into a menu. | Adding a note in one step, above a calm list.                  | Switching space takes two presses, and joining one takes three. Renaming a note opens it. |
| C: Spaces overview | Spaces are the unit of sharing, so the screen starts from them.             | Every space, its size and your membership at a glance.         | Every note sits one level deeper, so capture takes an extra press.                        |

Renders: [`notes-list/`](./notes-list/). View: `/gallery/proposal-notes-list` in development.

## Problem

A member opens the notes screen to capture a note in a space, and to find it again.
Today the spaces panel is a list of rows with "Open" buttons, which reads as a demo.
Every note is an always-open text field, so the list looks like a form.
Loading and failure replace the whole screen with one line of muted text.

## Directions

- **Today:** a heading with a count, and a quick-add bar whose only label is a placeholder. Each note row is a text field with a Delete button. The spaces panel is rows of "Open", "Leave" and "Join" buttons.
- **A: Spaces rail.** A `SidebarItem` rail holds "Your spaces" and "Other spaces", with the current one marked. Below `36rem` of container width, a labelled `Select` with the same two groups and a "New space" button take its place. The main column holds the title with "Leave space", a labelled composer and read-only note rows. Each row has one `44px` actions menu: rename, move, then delete after a separator. A space you are not in shows "Join space" and a note in place of the notes.
- **B: Composer first.** One column. The title row holds a "Switch space" menu with the spaces, "Browse other spaces", "New space" and "Leave". The labelled composer comes next, then an `ItemList` of notes that open on press. An open note holds its title field and, set apart, "Delete note". "Browse other spaces" lists the spaces you are not in, each with "Join".
- **C: Spaces overview.** The screen lists spaces as an `ItemList`, each with its newest note and a count, and a "Join" for spaces you are not in. "New space" is the primary action. A row opens the space's notes, under a breadcrumb back to the overview, with "Leave space" in the title row.

Each direction shares the composer and the states in `apps/web/src/proposals/notes-list-states.ts`.
Loading is a `Skeleton` list in the shape of the rows. Empty is an `Empty` with a reason. Error is a destructive `Alert` with an icon and a "Try again" button.
No direction needs a new component.

## Foundations review

The findings of the fresh reviewer, each applied before the owner saw the proposal. See [the foundations review](../../../.agents/skills/design-proposal/references/foundations.md).

| Direction | Before                                                                                                              | After                                                                                                                                                       | Why                                                                                                      |
| --------- | ------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| A         | The props-shape `Select` drew its label "Space" in the popup's group-heading style: indented `32px`, `semibold`     | `Select` draws its label in `Field`'s label style. Fixed in `packages/design-system/ui/web/select.ts`                                                       | Visible labels and restraint: the label drifted from its field, and the view held two field-label styles |
| A         | The phone `Select` listed every space in one group, and "New space" was hidden below `@xl`                          | The `Select` groups "Your spaces" and "Other spaces", and "New space" sits beside it                                                                        | Every state designed: on a phone the user could not tell their spaces apart, or create one               |
| A         | "Support hiring" in the rail led to a screen no frame showed, and A had no "Join"                                   | A "Not joined" frame: "Join space" in the title row and an `Alert` in place of the notes                                                                    | Every state designed: the press A optimizes for led to a state the build would guess                     |
| A, C      | Note-row menu trigger: a `32px` `Button` with `size: 'icon-sm'`                                                     | `IconButton` with `size: 'xl'` (`44px`) and `ariaLabel`. `IconButton` gained a `button`-typed overload so it can open a menu                                | 44 by 44 touch targets: rename, move and delete sat behind one target a thumb misses                     |
| A, B, C   | Loading and error frames showed a "0 notes" badge                                                                   | The badge shows only in the list and empty states                                                                                                           | Honest states: "0 notes" over a failure says the space is empty                                          |
| A, B, C   | Error: "Check your connection, then try again. Notes saved on this device are safe."                                | "Check your connection, then try again."                                                                                                                    | Errors say how to fix it: the second sentence promised notes the screen did not show                     |
| B         | B's loading used A's bordered `List` skeleton                                                                       | Borderless rows in the shape of B's `ItemList`                                                                                                              | Skeleton in the shape of the content: the box vanished and every row moved                               |
| B         | `ItemList(h, { divided: true })` around pressable items: each hairline curved at both ends                          | `ItemList(h)` with no dividers. Hover and press mark the row                                                                                                | Nested radius: curved hairlines read as a rendering mistake                                              |
| B, C      | `Item` focus was a tint about `1.1:1` on the page                                                                   | `Item` draws a `2px` focus ring with a `2px` offset. Fixed in `packages/design-system/ui/styles/item.ts`                                                    | A visible focus ring: a keyboard user could not see the focused row                                      |
| C         | Each space was an `Item` inside a `Card`: two radii, and a dead `12px` edge                                         | One `ItemList` of space `Item`s, with the count or "Join" trailing                                                                                          | Nested radius and real buttons: the card looked pressable at its edge, where nothing responded           |
| C         | Subtitles mixed "Joined" with a note title                                                                          | Every member space shows its newest note                                                                                                                    | Hierarchy by subtraction: one line meant two things, and "Joined" repeated the badge                     |
| C         | `BreadcrumbLink` with no `href` rendered an `<a>` that took no focus                                                | The link has an `href`. The build points it at the overview through the notes gate                                                                          | Real buttons: a keyboard user could not get back to the overview                                         |
| C         | The overview had no loading or error frames                                                                         | "Overview loading" and "Overview error" frames                                                                                                              | Every state designed: C opens on the overview, so these are the first states a user meets                |
| C         | The space level with notes never rendered                                                                           | "In a space" frames at phone and desktop                                                                                                                    | Every state designed: the owner could not see C's cost of one level deeper                               |
| C         | No "Leave" control at either level                                                                                  | "Leave space" in the space level's title row                                                                                                                | One job per screen: a control that moves needs a new home                                                |
| A, B, C   | The count badge appeared only once notes loaded, so the title row rewrapped and the composer moved `44px`           | A `Skeleton` the badge's size holds its place while loading, and an empty slot holds it on error                                                            | Every state designed: the field jumped under a thumb already reaching for it                             |
| B         | The wrapped "Switch space" started `12px` inside the column's left edge                                             | The switcher takes `-ms-3`, so its icon lines up with the title                                                                                             | Aligned edges: a second left edge reads as an indent or a mistake                                        |
| B, C      | `ItemList` rows kept `16px` of padding with no surface, so titles started right of the composer                     | `ItemList` takes `-mx-4`, and so do the loading rows                                                                                                        | Aligned edges: the list looked indented under the composer                                               |
| B         | "Browse other spaces" led to a screen no frame showed                                                               | A "Browse spaces" frame: the spaces you are not in, each with "Join". B's cost now says joining takes three presses                                         | Every state designed: the owner could not check the claim, and the build would guess the screen          |
| B         | An open note held B's only rename and delete, and no frame showed it                                                | "Note open" frames at both widths: the title field, then "Delete note" set apart under a separator                                                          | Every state designed: no frame showed how to delete a note                                               |
| C         | The "Spaces" breadcrumb link was about `20px` tall, the only way back on a phone                                    | `BreadcrumbLink` grows its hit area to `44px` tall and keeps its height. Fixed in `packages/design-system/ui/styles/breadcrumb.ts`                          | 44 by 44 touch targets: a missed tap left the user one level deep                                        |
| C         | Repeated "Join" buttons had no accessible name of their own                                                         | `accessibleName: Join <space>`                                                                                                                              | Buttons name the outcome: two identical names confuse a screen reader and speech input                   |
| C         | On the overview error, "New space" stayed the one `primary`                                                         | While the overview has failed, "Try again" is `primary` and "New space" is `secondary`                                                                      | Hierarchy: the loudest control invited a duplicate of a space that exists                                |
| B, C      | `Item` subtitles were `12px`, from a spacing token                                                                  | `Item` subtitles use the caption role. Fixed in `packages/design-system/ui/styles/item.ts`                                                                  | Semantic tokens only, and no text under `text-caption`                                                   |
| A, C      | The `64px` count slot was wider than the count, so "Leave space" wrapped while loading and the composer still moved | The title row never wraps its action. The title block wraps inside itself, and the action keeps its width                                                   | Every state designed: the earlier fix for the jump did not hold at phone width                           |
| A, B, C   | The count was a `Badge` with `size: 'sm'`, which draws `10px` text                                                  | The count is caption text with `tabular-nums`, in the title and in C's rows. The docs now say a count is never a badge                                      | A `12px` floor: a `10px` count is unreadable at arm's length, and C is built on it                       |
| A, B, C   | No `Button` reached `44px` on a phone, and B's back button is the only way back                                     | On a touch screen, every `Button` grows an invisible `44px` tall hit area and keeps its drawn height. Fixed in `packages/design-system/ui/styles/button.ts` | 44 by 44 touch targets: a thumb missed the back button and the switcher                                  |
| A, B, C   | Menu rows and select options were `32px` tall, with "Delete note" right under "Move to space"                       | Each row is at least `44px` on a touch screen. Fixed in `menu-parts.ts` and `select-input.ts`                                                               | 44 by 44 touch targets: a thumb aiming at "Move to space" deleted the note                               |
| A, B, C   | The menu separator was the popup's own color, so the rule before "Delete note" did not show                         | The separator uses the line role. Fixed in `packages/design-system/ui/styles/dropdown-menu.ts`                                                              | Destructive actions stand apart: only `9px` separated delete from move                                   |
| A, B, C   | Menu highlights faded from row to row under the arrow keys                                                          | Menu items have no transition. Fixed in `packages/design-system/ui/styles/dropdown-menu.ts`                                                                 | No motion on keyboard navigation: the highlight lagged the keys                                          |
| B         | The open note's title was a one-line field that clipped a long title                                                | The title field is a 3-row `Textarea`, so the whole title shows                                                                                             | Find it again: two notes that start the same looked the same                                             |
| A, B, C   | `Button` `sm` text is `12px`, under the `text-caption` floor the docs had stated                                    | Not applied to `Button`. The docs' floor is `12px` again, as it was before this change, and the rubric states it                                            | The reviewer read a floor that this change had raised by mistake                                         |

## Decision

Empty while proposed.

## Spec

Empty while proposed.
