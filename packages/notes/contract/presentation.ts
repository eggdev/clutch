import * as Notes from '@repo/notes/contract/notes';
import * as Presentation from '@repo/sync/contract/presentation';

/**
 * Presentation contract for notes: keeps spatial archetype, decision-changing
 * fields, direct edits, and deleted chrome co-located with the wire contract
 * without changing `contract.json`.
 */
export const notePresentation = Presentation.presentation(Notes.noteRecord, {
  archetype: 'triage-stream',
  lead: ['title'],
  secondary: ['updatedAt', 'spaceId'],
  directEdits: [
    {
      field: 'title',
      affordance: 'inline detail editor',
      command: 'notes/rename',
    },
  ],
  chromeDeleted: ['row card borders', 'inline delete buttons', 'always-open composer bar'],
  detailOpensAs: {
    web: 'side detail pane',
    native: 'detent form sheet',
  },
  specimen: 'sheet-dismissal',
  chromeBudget: {
    desktopMaxRatio: 0.22,
    mobileMaxRatio: 0.18,
  },
});
