import type { DataGridColumn, DataGridRow } from '@repo/design-system/ui/data-grid-options';
import { sampleFilterFields } from '@repo/design-system/ui/filter-builder-options';
import { DataGrid } from '@repo/design-system/ui/native/data-grid';
import { FilterBuilder } from '@repo/design-system/ui/native/filter-builder';
import { PipelineBoard } from '@repo/design-system/ui/native/pipeline-board';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import {
  samplePipelineCards,
  samplePipelineStages,
} from '@repo/design-system/ui/pipeline-board-options';

const columns: ReadonlyArray<DataGridColumn> = [
  { id: 'name', label: 'Name', kind: 'stack', secondary: 'email', sortable: true, width: 370 },
  { id: 'team', label: 'Team', sortable: true, width: 195 },
  { id: 'role', label: 'Role', sortable: true, width: 260 },
  { id: 'cost', label: 'Monthly cost', kind: 'currency', sortable: true },
];

const people: ReadonlyArray<readonly [string, string, string, number]> = [
  ['Amara Okafor', 'Design', 'Design lead', 9200],
  ['Bruno Silva', 'Platform', 'Staff engineer', 11_800],
  ['Chen Wei', 'Growth', 'Data analyst', 7400],
  ['Dana Levi', 'Support', 'Support manager', 6900],
  ['Elif Kaya', 'Platform', 'Site reliability', 10_400],
  ['Farid Nasser', 'Growth', 'Growth lead', 8800],
  ['Greta Lund', 'Design', 'Product designer', 8100],
  ['Hiro Tanaka', 'Platform', 'Engineer', 9600],
  ['Ines Moreau', 'Support', 'Support agent', 4800],
  ['Jonas Weber', 'Growth', 'Marketing manager', 7700],
  ['Kofi Mensah', 'Platform', 'Engineering manager', 12_600],
  ['Lena Petrova', 'Design', 'Researcher', 7900],
];

const rows: ReadonlyArray<DataGridRow> = people.map(([name, team, role, cost], index) => ({
  id: index + 1,
  name,
  email: `${name.split(' ')[0]?.toLowerCase() ?? 'person'}@northwind.co`,
  team,
  role,
  cost,
}));

export function galleryWorkspaceViews<M>(h: ThemedH<M>) {
  return {
    'data-grid': () =>
      DataGrid(h, {
        key: 'workspace-data-grid',
        columns,
        rows,
        defaultPageSize: 5,
        defaultSort: { column: 'name', direction: 'asc' },
        label: 'Team members',
      }),
    'filter-builder': () =>
      FilterBuilder(h, {
        key: 'workspace-filter-builder',
        fields: sampleFilterFields,
        defaultRules: [
          { field: 'status', operator: 'any_of', values: ['in-progress', 'in-review'] },
          { field: 'priority', operator: 'any_of', values: ['urgent'] },
        ],
      }),
    'pipeline-board': () =>
      PipelineBoard(h, {
        key: 'workspace-pipeline-board',
        title: 'Sales pipeline',
        description: 'Move cards between stages with the arrows on each card.',
        stages: samplePipelineStages,
        cards: samplePipelineCards,
      }),
  };
}
