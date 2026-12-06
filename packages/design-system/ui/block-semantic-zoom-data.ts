import { hueColors } from '@repo/design-system/ui/block-colors';
import {
  RAW_TEAMS,
  SEMANTIC_ZOOM_PEOPLE,
  TEAM_NAMES,
} from '@repo/design-system/ui/block-semantic-zoom-raw';
import type { RawTask, TaskStatus } from '@repo/design-system/ui/block-semantic-zoom-raw';

export const DATA_HUES = [
  hueColors.sky.fill,
  hueColors.emerald.fill,
  hueColors.orange.fill,
  hueColors.violet.fill,
  hueColors.pink.fill,
] as const;

export const WORLD_W = 1000;
export const WORLD_H = 620;
export const ASPECT = WORLD_H / WORLD_W;

type Kind = 'root' | 'team' | 'project' | 'task';

type MapStats = {
  readonly open: number;
  readonly blocked: number;
  readonly done: number;
  readonly total: number;
  readonly nextDue: string;
  readonly people: ReadonlyArray<string>;
};

export type MapNode = {
  readonly id: string;
  readonly kind: Kind;
  readonly name: string;
  readonly parent: string | null;
  readonly children: Array<string>;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly team: number;
  readonly stats: MapStats;
  readonly task?: { readonly status: TaskStatus; readonly due: string | null };
};

const dueKey = (due: string) => {
  const [day, month] = due.split(' ');
  return (month === 'Dec' ? 12 : 11) * 100 + Number(day);
};

const statsOf = (list: ReadonlyArray<RawTask>): MapStats => {
  const pending = list.filter((t) => t[1] !== 'done');
  const dues = pending
    .flatMap((t) => (t[2] === null ? [] : [t[2]]))
    .toSorted((a, b) => dueKey(a) - dueKey(b));
  const who: Array<string> = [];
  for (const t of list) {
    if (!who.includes(t[3])) {
      who.push(t[3]);
    }
  }
  return {
    open: pending.length,
    blocked: list.filter((t) => t[1] === 'blocked').length,
    done: list.length - pending.length,
    total: list.length,
    nextDue: dues[0] ?? 'Nothing due',
    people: who,
  };
};

const TEAM_RECTS = [
  [20, 20, 312, 280],
  [344, 20, 312, 280],
  [668, 20, 312, 280],
  [20, 320, 474, 280],
  [506, 320, 474, 280],
] as const;

const nodes = new Map<string, MapNode>();
export const teams: Array<MapNode> = [];
export const projects: Array<MapNode> = [];
const tasks: Array<MapNode> = [];

{
  const everything: Array<RawTask> = RAW_TEAMS.flatMap((team) => team.flatMap(([, list]) => list));
  const root: MapNode = {
    id: 'root',
    kind: 'root',
    name: 'Fernhill',
    parent: null,
    children: [],
    x: 0,
    y: 0,
    w: WORLD_W,
    h: WORLD_H,
    team: 0,
    stats: statsOf(everything),
  };
  nodes.set('root', root);
  for (const [ti, list] of RAW_TEAMS.entries()) {
    const rect = TEAM_RECTS[ti];
    if (!rect) {
      continue;
    }
    const [tx, ty, tw, th] = rect;
    const team: MapNode = {
      id: `team-${ti}`,
      kind: 'team',
      name: TEAM_NAMES[ti] ?? `Team ${ti}`,
      parent: 'root',
      children: [],
      x: tx,
      y: ty,
      w: tw,
      h: th,
      team: ti,
      stats: statsOf(list.flatMap(([, t]) => t)),
    };
    nodes.set(team.id, team);
    teams.push(team);
    root.children.push(team.id);
    const pw = (tw - 36) / 2;
    for (const [pi, [pname, list2]] of list.entries()) {
      const px = tx + 12 + (pi % 2) * (pw + 12);
      const py = ty + 56 + Math.floor(pi / 2) * 112;
      const project: MapNode = {
        id: `${team.id}-p${pi}`,
        kind: 'project',
        name: pname,
        parent: team.id,
        children: [],
        x: px,
        y: py,
        w: pw,
        h: 100,
        team: ti,
        stats: statsOf(list2),
      };
      nodes.set(project.id, project);
      projects.push(project);
      team.children.push(project.id);
      const step = 56 / list2.length;
      for (const [k, taskRow] of list2.entries()) {
        const [tname, status, due] = taskRow;
        const task: MapNode = {
          id: `${project.id}-t${k}`,
          kind: 'task',
          name: tname,
          parent: project.id,
          children: [],
          x: px + 0.06 * pw,
          y: py + 30 + k * step,
          w: 0.88 * pw,
          h: step * 0.82,
          team: ti,
          stats: statsOf([taskRow]),
          task: { status, due },
        };
        nodes.set(task.id, task);
        tasks.push(task);
        project.children.push(task.id);
      }
    }
  }
}

export const mapNode = (id: string): MapNode => {
  const found = nodes.get(id) ?? nodes.get('root');
  if (found === undefined) {
    throw new Error(`Missing map node: ${id}`);
  }
  return found;
};

export const mapPercent = (n: MapNode) =>
  n.stats.total === 0 ? 0 : Math.round((n.stats.done / n.stats.total) * 100);

const levelName: Readonly<Record<Kind, string>> = {
  root: 'Company',
  team: 'Team',
  project: 'Project',
  task: 'Task',
};

export const describeNode = (id: string) => {
  const n = mapNode(id);
  const pct = mapPercent(n);
  return {
    name: n.name,
    level: levelName[n.kind],
    open: n.stats.open,
    blocked: n.stats.blocked,
    nextDue: n.stats.nextDue,
    progress: `${n.stats.done} of ${n.stats.total} done`,
    percent: pct,
    people: n.stats.people.map((p) => ({ initials: p, name: SEMANTIC_ZOOM_PEOPLE[p] ?? p })),
    status: `${n.name}: ${n.stats.open} open task${n.stats.open === 1 ? '' : 's'}, ${pct}% done.${
      n.children.length > 0 ? ' Enter zooms in.' : ''
    }`,
  };
};

export const pathTo = (id: string): ReadonlyArray<MapNode> => {
  const path: Array<MapNode> = [];
  for (
    let n: MapNode | undefined = mapNode(id);
    n !== undefined;
    n = n.parent === null ? undefined : mapNode(n.parent)
  ) {
    path.unshift(n);
  }
  return path;
};

export const rightText = (n: MapNode): string => {
  if (!n.task) {
    return '';
  }
  if (n.task.status === 'done') {
    return 'Done';
  }
  return n.task.status === 'blocked' ? `Blocked, due ${n.task.due}` : `Due ${n.task.due}`;
};

export const dotHue = (status: TaskStatus) => {
  if (status === 'open') {
    return DATA_HUES[0];
  }
  return status === 'done' ? DATA_HUES[1] : DATA_HUES[2];
};
