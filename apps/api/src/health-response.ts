/** The response selected by GET /health; HTTP serving is checked separately. */
export function healthResponse(): { status: number; body: string } {
  //@ verify
  //@ ensures \result.status === 200
  //@ ensures \result.body === "ok"
  return { status: 200, body: 'ok' };
}
