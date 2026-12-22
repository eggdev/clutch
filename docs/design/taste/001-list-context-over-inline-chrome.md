---
id: T-001
title: List context over inline chrome
surfaces: [collection, row, list, detail]
archetypes: [triage-stream]
platforms: [web, native]
status: active
source: docs/design/proposals/notes-list.md
date: 2026-12-16
---

## Before

Rows wrapped inputs, card borders, and inline delete buttons directly inside
the list. Long titles clipped and the user lost context while editing.

## After

Rows show readable titles and aligned metadata separated by fine rules.
Opening a row shows the full record in a side pane or phone form sheet.
Destructive actions wait inside confirmation and secondary actions stay in More.

## Principle

Protect reading space in lists. Push occasional actions and editing chrome
into detail or contextual menus so users spot the right record first.
