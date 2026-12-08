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

|                    | Thesis                                                                      | Optimizes                                                      | Gives up                                                                         |
| ------------------ | --------------------------------------------------------------------------- | -------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Today              | Spaces are rows of Open buttons, and every note is an open text field.      |                                                                |                                                                                  |
| A: Spaces rail     | Spaces are navigation, so they live in a rail with the current one marked.  | Switching spaces in one press, with the current space in view. | The rail takes `224px` of desktop width. On a phone, spaces sit behind a select. |
| B: Composer first  | Capture is the job, so the composer leads and spaces step back into a menu. | Adding a note in one step, above a calm list.                  | Switching or joining a space takes two presses. Renaming a note opens it first.  |
| C: Spaces overview | Spaces are the unit of sharing, so the screen starts from them.             | Every space, its size and your membership at a glance.         | Every note sits one level deeper, so capture takes an extra press.               |

Renders: [`notes-list/`](./notes-list/). View: `/gallery/proposal-notes-list` in development.

## Problem

A member opens the notes screen to capture a note in a space, and to find it again.
Today the spaces panel is a list of rows with "Open" buttons, which reads as a demo.
Every note is an always-open text field, so the list looks like a form.
Loading and failure replace the whole screen with one line of muted text.

## Directions

- **Today:** a heading with a count, and a quick-add bar whose only label is a placeholder. Each note row is a text field with a Delete button. The spaces panel is rows of "Open", "Leave" and "Join" buttons.
- **A: Spaces rail.** A `SidebarItem` rail holds "Your spaces" and "Other spaces", with the current one marked. Below `36rem` of container width, a `Select` takes its place. The main column holds the title, a labelled composer and read-only note rows. Each row has one actions menu: rename, move, then delete after a separator.
- **B: Composer first.** One column. The title row holds a "Switch space" menu with the spaces, "Browse other spaces", "New space" and "Leave". The labelled composer comes next, then an `ItemList` of notes that open on press.
- **C: Spaces overview.** The screen lists spaces as cards with counts and a "Join" for spaces you are not in. "New space" is the primary action. A card opens the space's notes, under a breadcrumb back to the overview.

Each direction shares the composer and the states in `apps/web/src/proposals/notes-list-states.ts`.
Loading is a `Skeleton` list in the shape of the rows. Empty is an `Empty` with a reason. Error is a destructive `Alert` with an icon and a "Try again" button.
No direction needs a new component.

## Foundations review

The findings of the fresh reviewer, each applied before the owner saw the proposal. See [the foundations review](../../../.agents/skills/design-proposal/references/foundations.md).

| Direction | Before | After | Why |
| --------- | ------ | ----- | --- |

## Decision

Empty while proposed.

## Spec

Empty while proposed.
