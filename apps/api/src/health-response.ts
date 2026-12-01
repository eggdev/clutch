/** The response selected by GET /health; HTTP serving is checked separately. */
export function healthResponse(): { status: number; body: string } {
  return { status: 200, body: 'ok' };
}
