import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

/**
 * Draft for the owner: an example of the metadata shape, not yet a decision.
 * The limit restates DESIGN.md rule 3 (one primary action per view) and counts
 * the primary synonyms of `ButtonVariant` and the `primary` flag. The owner
 * writes the `whenNotToUse` cases from real misuse.
 */
export const buttonMeta = {
  component: 'Button',
  whenNotToUse: [],
  limits: {
    maxPerView: {
      prop: 'variant',
      value: ['primary', 'default'],
      or: [{ prop: 'primary', value: true }],
      max: 1,
    },
  },
  replaces: ['button'],
  example:
    "Button(h, { label: 'Add', variant: 'primary', size: 'sm', onPress: NotesMessage.SubmittedNote() })",
} satisfies ComponentMeta;
