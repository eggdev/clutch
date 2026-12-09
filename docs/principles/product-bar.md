# Hold the product bar

Hold every screen to a product bar, not a demo bar. A feature is not done when
it only works. It is done when each state is designed, the copy is plain, and a
person would trust it on first use. Polish comes from written intent and from
taste built into the materials, not from review alone.

## Rules

- **The product thesis comes first.** Before a visible change, read
  [project intent](../contributing/project-intent.md) and the
  [UX thesis](../design/ux.md). Resolve each choice against them. Because: an
  agent with no written picture of the product builds a generic one.
- **Taste lives in the materials.** A token states the reason for its value,
  such as a measured contrast ratio. A component has no prop that escapes the
  design. A lint message names what to use instead. Because: an agent acts
  where it reads, and it reads the code more often than the docs.
- **Every rule carries its reason.** Write the failure that the rule prevents
  beside the rule. Because: an agent generalizes from a reason to a new case.
  It can only pattern-match a bare rule.
- **An incident becomes one narrow rule and a check.** Name the failure, add
  the narrowest rule that stops it, and add a check where a machine can see
  it. Trim the guidance that the check now holds. Because: appended guidance
  grows until no agent reads it.
- **Evidence makes feel checkable.** A visible change shows its screens on
  the pull request at phone and desktop widths. Motion states its duration
  and its easing. Because: "it feels right" is not something a reviewer can
  check, and a screenshot is.
- **Choose the direction before the code.** A new visible feature or a
  material UI change starts from an adopted
  [design proposal](../../.agents/skills/design-proposal/SKILL.md). Because:
  a direction is cheap to change in a proposal and costly to change in code.
- **States stay honest.** Each status is a separate fact. Never show an earlier
  state as proof of the next one. Because: a user who sees "connected" for a
  thing that is only installed stops trusting each status.
- **Copy stays quiet.** A description is optional and omitted by default. A
  button starts with a verb. Filler phrases never ship. Because: each extra
  sentence costs the user attention and hides the one that matters.
- **Machines hold the process.** `validate`, the merge gate and the deliver
  skill hold how work ships. Follow what they print. Because: attention spent
  on process is attention taken from the product.
- **The guidance keeps its shape.** Root `AGENTS.md` links project intent,
  the UX thesis, `DESIGN.md`, this page and the Add a feature recipe, with
  the product links above the process lines. The UX thesis keeps its sections
  in this order: Reference product, Screens, Honest states, What users never
  see, Voice and copy, and Done. `check-structure` holds both. Because: a
  guide that drifts stops being read before a change.

## Where each part lives

| Part                                   | Home                                                 |
| -------------------------------------- | ---------------------------------------------------- |
| The reference product and screen jobs  | [UX thesis](../design/ux.md)                         |
| States, copy and the done list         | [UX thesis](../design/ux.md)                         |
| Visual rules and common UI mistakes    | [DESIGN.md](../../DESIGN.md)                         |
| A value and its reason                 | The theme file, as [tokens](./design-tokens.md) says |
| The review rubric for a visible change | [Review](../contributing/review.md#product-craft)    |

## Example

A token with its reason, so the next agent knows what a change would break:

```css
/* 5.59:1 on surface, worst case 4.89:1 on hover (WCAG AA is 4.5:1).
   Darken it and secondary text on a hovered row fails AA. */
--secondary-fg: #898a9a;
```

A rule with its reason, from a design guide:

```md
One primary action per screen. Two primaries make the user choose which one
the screen is for.
```

## Related

- [Tokens for every visual value](./design-tokens.md)
- [Mobile first](./mobile-first.md)
- [Keep agent context lean](./lean-agent-context.md)
