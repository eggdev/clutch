import { Effect, Schema, SchemaGetter, SchemaIssue } from 'effect';

import { BudgetsSchema, CoreDecisionSchema, coreJourneys } from '@/clutch-config/core-journeys';
import { IntakeSchema } from '@/clutch-config/intake';

const { optional } = Schema;
const string = Schema.String;
const text = string.check(Schema.isPattern(/\S/u));
const strings = Schema.Array(string);
const nonNegative = Schema.Int.check(Schema.isGreaterThanOrEqualTo(0));
const positive = Schema.Int.check(Schema.isGreaterThanOrEqualTo(1));
const repo = string.check(Schema.isPattern(/^[\w.-]+\/[\w.-]+$/u));
const status = Schema.Literals(['adopted', 'waived', 'n/a']);
const Capability = Schema.Struct({
  status,
  reason: optional(string),
  issue: optional(string.check(Schema.isPattern(/^CL-\d{3}[a-z]?$/u))),
  until: optional(
    string.check(
      Schema.makeFilter((value) => {
        if (!/^\d{4}-\d{2}-\d{2}$/u.test(value)) {
          return 'Expected an ISO date.';
        }
        const date = new Date(`${value}T00:00:00Z`);
        return (
          (Number.isFinite(date.getTime()) && date.toISOString().startsWith(value)) ||
          'Expected a valid ISO date.'
        );
      }),
    ),
  ),
}).check(
  Schema.makeFilter(
    (value) =>
      value.status === 'adopted' ||
      (typeof value.reason === 'string' && value.reason.trim().length > 0) || [
        { path: ['reason'], issue: 'A waived or inapplicable capability needs a reason.' },
      ],
  ),
);
const ShortCapability = status.pipe(
  Schema.decodeTo(Capability, {
    decode: SchemaGetter.transform((value) => ({ status: value })),
    encode: SchemaGetter.transform((value) => value.status),
  }),
);
const Input = Schema.Struct({
  schemaVersion: Schema.Literal(1),
  project: text,
  template: Schema.Struct({
    repo,
    mode: Schema.Literals(['sync', 'doctor']),
    grace_days: optional(nonNegative),
    commit: optional(Schema.Unknown),
  }),
  capabilities: Schema.Record(
    string.check(Schema.isPattern(/^[a-z][a-z0-9_]*$/u)),
    Schema.Union([ShortCapability, Capability]),
  ),
  worktree: optional(
    Schema.Struct({
      root: string.check(Schema.isMinLength(1)),
      copy: strings.pipe(Schema.withDecodingDefaultKey(Effect.sync(() => []))),
      setup: strings.pipe(Schema.withDecodingDefaultKey(Effect.sync(() => []))),
      check: optional(text),
    }),
  ),
  automerge: optional(
    Schema.Struct({
      mode: Schema.Literals(['off', 'dry-run', 'on']),
      step: optional(Schema.Literals(['bots', 'low', 'medium'])),
      owner: optional(string.check(Schema.isPattern(/^[a-z\d](?:[a-z\d-]{0,38})$/iu))),
    }),
  ),
  autoRevert: optional(
    Schema.Struct({
      watch: Schema.Array(
        text.pipe(
          Schema.decodeTo(string, {
            decode: SchemaGetter.transform((value) => value.trim()),
            encode: SchemaGetter.transform((value) => value),
          }),
        ),
      ).pipe(Schema.withDecodingDefaultKey(Effect.sync(() => []))),
    }),
  ),
  deploy: optional(
    Schema.Struct({
      command: strings.check(Schema.isMinLength(1)),
      url: string.check(Schema.isPattern(/^https:\/\//u)),
    }),
  ),
  pr: optional(Schema.Struct({ branchPrefix: string.check(Schema.isPattern(/^[\w./-]+$/u)) })),
  tickets: optional(Schema.Struct({ prefix: string.check(Schema.isPattern(/^[A-Z][A-Z0-9]*$/u)) })),
  fleet: optional(
    Schema.Array(Schema.Struct({ repo, ref: string.check(Schema.isPattern(/^[\w./-]+$/u)) })),
  ),
  sast: optional(Schema.Literals(['auto', 'codeql', 'semgrep'])),
  verification: optional(Schema.Struct({ gate: Schema.Literals(['off', 'observe', 'enforce']) })),
  pr_size: optional(
    Schema.Struct({
      warn: positive.pipe(Schema.withDecodingDefaultKey(Effect.succeed(300))),
      max: optional(positive),
      exclude: strings.pipe(Schema.withDecodingDefaultKey(Effect.sync(() => []))),
    }),
  ),
  coreJourneys: optional(Schema.Record(Schema.Literals(coreJourneys), CoreDecisionSchema)),
  budgets: optional(BudgetsSchema),
  journeys: optional(
    Schema.Struct({
      webApp: optional(string.check(Schema.isPattern(/^apps\/[\w.-]+$/u))),
      inbox: optional(Schema.Array(text).check(Schema.isMinLength(1))),
    }).check(
      Schema.makeFilter(
        (value) =>
          value.webApp !== undefined ||
          value.inbox !== undefined ||
          'Expected a map with webApp or inbox.',
      ),
    ),
  ),
  factory: optional(
    Schema.Struct({
      root: optional(
        text.check(
          Schema.makeFilter(
            (value) =>
              (!value.startsWith('/') && !value.split(/[\\/]/u).includes('..')) ||
              'Expected a folder inside the project.',
          ),
        ),
      ),
      intake: optional(IntakeSchema),
    }),
  ),
  agentReview: optional(Schema.Unknown),
});

function normalized(input: typeof Input.Type) {
  const {
    agentReview: _review,
    template: { commit: _pin, ...template },
    ...config
  } = input;
  return { ...config, template };
}
type Mutable<T> =
  T extends ReadonlyArray<infer A>
    ? Array<Mutable<A>>
    : T extends object
      ? { -readonly [K in keyof T]: Mutable<T[K]> }
      : T;
export type ClutchConfig = Mutable<ReturnType<typeof normalized>>;
export type ConfigError = { path: string; message: string };

export function validateClutchConfig(data: unknown): {
  config?: ClutchConfig;
  errors: Array<ConfigError>;
} {
  const decoded = Schema.decodeUnknownResult(Input, { errors: 'all', onExcessProperty: 'error' })(
    data,
  );
  if (decoded._tag === 'Success') {
    // Configuration editors mutate the decoded YAML; Schema's readonly view has no runtime freeze.
    return { config: normalized(decoded.success) as ClutchConfig, errors: [] };
  }
  const errors = SchemaIssue.makeFormatterStandardSchemaV1()(decoded.failure.issue).issues.map(
    (issue) => {
      let path = '';
      for (const segment of issue.path ?? []) {
        const key = typeof segment === 'object' ? segment.key : segment;
        path += typeof key === 'number' ? `[${key}]` : `${path ? '.' : ''}${String(key)}`;
      }
      return { path, message: issue.message };
    },
  );
  return { errors };
}
