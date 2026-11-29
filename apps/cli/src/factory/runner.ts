import { Schema } from 'effect';

import type { Kind } from '@/factory/common';

export const runnerKind = {
  id: 'runner',
  path: 'runners/<name>.yaml',
  format: 'yaml',
  schema: Schema.Struct({
    description: Schema.String.check(Schema.isPattern(/\S/u)).annotate({
      description: 'One line that says what the machine is for.',
    }),
    machine: Schema.String.check(Schema.isPattern(/\S/u)).annotate({
      description: 'The host name of the machine.',
    }),
    t3_environment: Schema.String.check(Schema.isPattern(/\S/u)).annotate({
      description: 'The T3 environment id of the machine, or local.',
    }),
    workspace: Schema.Literals(['worktree', 'main_checkout']).annotate({
      description:
        'worktree: each lane gets its own git worktree. main_checkout: agents work in the main checkout, one at a time.',
    }),
    ssh: Schema.optional(
      Schema.String.check(Schema.isPattern(/\S/u)).annotate({
        description: 'The SSH host alias that reaches the machine.',
      }),
    ),
    setup: Schema.optional(
      Schema.Array(
        Schema.String.check(Schema.isPattern(/\S/u)).annotate({ description: 'A shell command.' }),
      )
        .check(Schema.isMinLength(1))
        .annotate({
          description:
            "Shell commands that the machine needs before the project's own setup, in order. The project's setup and check commands are worktree.setup and worktree.check in clutch.yaml.",
        }),
    ),
  }).annotate({
    title: 'runners/<name>.yaml',
    description: 'A machine that runs agents. The file name, without .yaml, is the runner name.',
  }),
} satisfies Kind;
