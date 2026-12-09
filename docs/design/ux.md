# UX thesis

<!-- kickoff: One or two sentences: what using the product should feel like, and the one quality that every screen protects. -->

This page says how the product feels to use. Read it after
[project intent](../contributing/project-intent.md) and before any change that
a user can see. [DESIGN.md](../../DESIGN.md) holds the visual rules and the
components. This page holds the experience, the states and the copy. When a
screen disagrees with this page, the page states the intent. To change the
intent, ask the owner and change this page in the same PR.

## Reference product

A named reference gives every agent the same picture of the finished product.
When a screen meets a case that no rule here covers, do what the reference
does. Break from it only where this page says so.

<!-- kickoff: The reference product or products, and the share of the experience that follows each. Name what is taken from each one and what differs, with the reason. For example: "Three quarters follows Linear: dense lists, keyboard first, quiet chrome. Our capture flow is new, because no reference has one." -->

## Screens

Each primary screen has one job. Its row names the job and what the screen
never asks of the user. A control that serves another job moves to the screen
that owns that job. A new screen gets a row here before it gets code.

<!-- kickoff: A table with one row for each primary screen: Screen, Job, Never asks. Write one or two sentences in each cell. For example: "Home | Shows what needs the user today. | Never asks for a setting, a model or a technical choice." -->

## Honest states

Each status is a separate fact. A screen never shows an earlier state as proof
of the next one. Installed is not configured, configured is not connected, and
sent is not delivered. A screen shows the state it can prove, and the next step
toward the state after it.

- Show a state only when the product holds proof of it. A check in progress
  says so, such as "Checking connection".
- A change saved on this device is not yet confirmed by the server. A write
  that waits for the server shows its pending state until the server answers.
  See [local first](../principles/local-first.md#writes).
- An error is not an empty list. When a read fails, the screen says it failed
  and offers a retry. An empty state means the read worked and found nothing.
- A rejected write tells the user what did not happen. The screen never keeps
  showing the change as if it stayed.

<!-- kickoff: The product's own state ladder. A numbered list of the states that a core object passes through, in order, with the proof of each one. For example: "1. Invited: the invite email was sent. 2. Joined: the person signed in once." -->

## What users never see

- Internal vocabulary: package, module, record, transaction, sync, tenant,
  schema, or any term that names the architecture. Use the words a user would
  say. The [glossary](../contributing/glossary.md) owns the internal terms.
  An internal word that reached users once goes into `.clutch/copy-rules.yaml`,
  so `check-copy` stops it the next time.
- Raw error strings: a stack trace, an error class, a status code or a vendor
  message. Log those for operators.

## Voice and copy

<!-- kickoff: Three to five bullets on the product's voice: who it speaks to, how formal it is, and the words it prefers. For example: "Speak to a busy shop owner. Plain words, no jargon, never cute." -->

These rules hold in every voice:

- A description is optional, and omitted by default. Add one only when a user
  would misunderstand the screen without it. It never restates the title, the
  label or the action.
- A button label starts with a verb and names the result, such as "Save note"
  or "Invite member". "OK", "Submit" and "Yes" say nothing.
- No filler. Filler makes a person read more to learn less. `check-copy`
  holds the list of phrases: `tools/copy-rules.yaml` for every project and
  `.clutch/copy-rules.yaml` for this one. Each rule prints its reason and what
  to write instead. Add a phrase the team keeps seeing to
  `.clutch/copy-rules.yaml`, never to this page, so the prose and the list
  cannot drift apart.
- Error copy names what happened, then the next action, such as "Could not
  save the note. Check your connection and try again." Because: an error
  that stops at what failed leaves the person to guess how to recover.
  `check-copy` fails a string under an error key when no sentence starts with
  a step from `error_copy.next_actions`; add a project's own steps there.
- A consequence stays visible: a permission, a cost, a limit or what a
  destructive action removes. Never put it only in a tooltip or on hover.
- Sentence case for titles, labels and buttons.

## Done for a visible change

A feature is not done when it only works. Each state below is designed and
shown on screen at phone and desktop widths before handoff:

- Loading, for data the device does not have yet, in the shape of the content,
  so the layout does not shift.
- Empty, with the reason and the one next action.
- Error, distinct from empty, with what happened and the next action.
- Pending and disabled while a write that waits for the server is in flight.
- Long text and overflow: a long name, a large count, a translated label.
- Each appearance mode the product supports.
- Phone and desktop widths.

The visual checklist is in [DESIGN.md](../../DESIGN.md#pre-handoff-ui-checklist).
The doctrine behind this page is the [product bar](../principles/product-bar.md).
