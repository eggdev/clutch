import { AiCssCodeBlock } from '@repo/design-system/ui/native/aicss-code-block';
import { AiCssDataTable } from '@repo/design-system/ui/native/aicss-data-table';
import { AiCssStreamingText } from '@repo/design-system/ui/native/aicss-streaming-text';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const aicssSampleCode = `export function getToken() {
  const t = cookies.get("session");
  if (!t) throw new Error("no session");
  return t;
}`;
export const aicssSampleText =
  'Streaming text reveals a reply two characters at a time, so the answer appears as it is written, with a solid caret that blinks once the stream is done.';
const acceptWrite = () => Promise.resolve();

export function galleryAicss<M>(h: ThemedH<M>) {
  return {
    'aicss-code-block': () =>
      h.view.style({ width: 520, maxWidth: '100%' }).children(
        AiCssCodeBlock(h, {
          key: 'code',
          lang: 'typescript',
          code: aicssSampleCode,
          writeText: acceptWrite,
        }),
      ),
    'aicss-data-table': () =>
      h.view.style({ width: 480, maxWidth: '100%' }).children(AiCssDataTable(h)),
    'aicss-streaming-text': () =>
      h.view
        .style({ width: 420, maxWidth: '100%' })
        .children(AiCssStreamingText(h, { key: 'stream', text: aicssSampleText })),
  };
}
