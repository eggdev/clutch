# Product genome

Clutch separates two layers of design guidance. The **ergonomics kernel** comes
from the template: honest states, contrast floors, 44 by 44 pixel targets,
keyboard continuity, return paths, and token discipline.

The **product genome** belongs to one product. It replaces starter defaults
with deliberate art direction, materials, typography, signature moments, and
native platform craft. Kickoff fills each slot below before product screens
grow.

## Visual thesis

<!-- kickoff: One paragraph describing the emotional tone, visual tension, and physical metaphor of this product. Name what makes it recognizable without a logo. -->

Starter baseline: quiet, dense utility built for rapid reading and direct
correction in place. Replace this thesis with the product's own point of view
at kickoff.

## References

<!-- kickoff: Add 2 to 4 concrete visual or interaction references. State what each lends and what to reject so agents never clone the whole skin. -->

| Reference      | Borrow                                                      | Reject                                                          |
| -------------- | ----------------------------------------------------------- | --------------------------------------------------------------- |
| Relay study 06 | List-to-detail density, shared edges, and return continuity | Dark palette lock-in, invented fields, and missing draft guards |

## Material and color

<!-- kickoff: Name appearance polarity (light, dark, or both), surface chemistry (paper, ink, translucency, or vibrancy), OKLCH hue and chroma intent, contrast floor, and elevation metaphor. -->

Starter baseline: near-black layered surfaces, quiet hairlines, and a single
lavender-blue accent. Any product can replace `theme.css` with a distinct
light, dark, or dual-scheme OKLCH palette while keeping every semantic role
and WCAG AA contrast floor intact.

- Keep semantic role names in product code. Never leak hue names into roles.
- Define translucency and vibrancy per platform so text keeps contrast over
  scrolling content.
- Express depth through lightness steps and subtle borders, not stacked drop
  shadows.

## Typography

<!-- kickoff: Name display, body, and mono pairings, allowed weight range, optical sizing notes, and where tabular numbers apply. -->

Starter baseline: Inter for UI prose and controls, Geist Mono for identifiers,
code, and shortcuts. Use at most two weights per screen and keep visible text
at 12 pixels or larger. Enable tabular numbers on every count, total, price,
and aligned column.

## Signature moments

<!-- kickoff: List 1 to 3 tactile or visual moments that define the product's memory. Treat each moment as a protected invariant during routine feature PRs. -->

| Moment                 | Surface                 | Feel                                                                        | Protect                                                      |
| ---------------------- | ----------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Returning to the row   | Collection detail sheet | Sheet settles on `gestureReturn` and keeps filter, scroll, and focus intact | Never reset list offset or drop the active filter on close   |
| Direct property change | Collection row          | Inline picker opens on `snappy` with zero motion on keyboard arrow moves    | Never replace an editable icon or value with a passive label |

## Platform idioms

Components share intent contracts, not lowest-common-denominator visuals.
Record deliberate web and native divergence in each component's
`platformIdioms` metadata field.

- **Web:** stable desktop navigation rail, inline hover and focus states,
  keyboard shortcuts, side panes, and crisp hairline rules.
- **iOS:** translucent bars, floating docks, and native sheet detents with
  velocity dismissal. Use Dynamic Type scaling, SF Symbols optical weights,
  system toolbars, and semantic haptic cues from `hapticCadence`.
- **macOS and tablet:** multi-column breathing room, pointer hover precision,
  and continuous window resizing without hiding phone-reachable actions.
