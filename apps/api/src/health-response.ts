import type { Access } from '@repo/identity/service/actors';

/**
 * The response selected by GET /health: 200, and the access mode of the
 * `Actors` Layer that runs. The production proof reads `access` from the
 * deployment, so it never proves a public deployment that is not one. HTTP
 * serving is checked separately.
 */
export function healthResponse(access: Access): {
  status: number;
  body: { status: 'ok'; access: Access };
} {
  return { status: 200, body: { status: 'ok', access } };
}
