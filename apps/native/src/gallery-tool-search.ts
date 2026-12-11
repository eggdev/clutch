import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { toolChip, toolChips } from '@repo/design-system/ui/native/tool-chips';
import { webSearch } from '@repo/design-system/ui/native/web-search';
import type { ToolRow } from '@repo/design-system/ui/tool-chips-options';

const customRows: ReadonlyArray<ToolRow> = [
  {
    icon: 'read',
    label: 'Search the docs',
    chip: 'retry policy',
    detail: [{ text: '3 pages matched the query.' }, { text: 'The newest is from last month.' }],
  },
  {
    icon: 'write',
    label: 'Edit config',
    chip: 'retry.json',
    mono: true,
    detailMono: true,
    detail: [{ text: '+ "maxAttempts": 4', tone: 'add' }],
  },
];

export function galleryToolSearch<M>(h: ThemedH<M>) {
  return {
    'tool-chips': () =>
      h.view.style({ width: 360, maxWidth: '100%', gap: 24 }).children(
        toolChips(h, { key: 'default', autoplay: false }),
        toolChips(h, {
          key: 'custom',
          summary: '2 tool calls',
          rows: customRows,
          diffs: [{ file: 'retry.json', add: 1, del: 1 }],
        }),
        h.view
          .style({ flexDirection: 'row', flexWrap: 'wrap', gap: 8 })
          .children(
            toolChip(h, { label: 'search_docs', meta: '120ms', status: 'done' }),
            toolChip(h, { label: 'edit_file', kind: 'edit', status: 'running' }),
            toolChip(h, { label: 'read_file', kind: 'read', status: 'failed' }),
            toolChip(h, { label: 'run_tests' }),
          ),
      ),
    'web-search': () =>
      h.view.style({ width: 560, maxWidth: '100%' }).children(webSearch(h, { key: 'search' })),
  };
}
