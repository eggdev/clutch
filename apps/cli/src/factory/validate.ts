import { Schema, SchemaIssue } from 'effect';

export type SchemaProblem = { key: string; reason: string };

/** Effect owns decoding, diagnostics and the JSON Schema exported for other validators. */
export function check(
  schema: Schema.ConstraintDecoder<unknown>,
  value: unknown,
  at: string,
  out: Array<SchemaProblem>,
) {
  const decoded = Schema.decodeUnknownResult(schema, { errors: 'all', onExcessProperty: 'error' })(
    value,
  );
  if (decoded._tag === 'Success') {
    return;
  }
  for (const issue of SchemaIssue.makeFormatterStandardSchemaV1()(decoded.failure.issue).issues) {
    let key = at;
    for (const part of issue.path ?? []) {
      const field = typeof part === 'object' ? part.key : part;
      key += typeof field === 'number' ? `[${field}]` : `${key ? '.' : ''}${String(field)}`;
    }
    out.push({ key, reason: issue.message });
  }
}
