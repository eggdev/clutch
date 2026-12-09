import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const pipelineBoardMeta = {
  component: 'PipelineBoard',
  whenNotToUse: [],
  aliases: ['pipeline', 'sales pipeline', 'stage board'],
  example:
    "PipelineBoard(h, { key, title: 'Sales pipeline', stages: samplePipelineStages, cards: model.cards, onMove: (move) => PipelineDemoMessage.Moved({ move }) })",
} satisfies ComponentMeta;
