import { openHoursOf } from '@repo/design-system/ui/block-activity-terrain-data';
import type { OpenHours } from '@repo/design-system/ui/block-activity-terrain-data';
import { BlockActivityTerrainMessage as Message } from '@repo/design-system/ui/block-activity-terrain-state';
import { clamp, cellKey, parseCell } from '@repo/design-system/ui/block-terrain-scene';

type Key = Pick<KeyboardEvent, 'key' | 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>;
type Current = {
  readonly mode: 'terrain' | 'heatmap';
  /** The busiest hour across the week: where the first arrow lands. */
  readonly peakHour: number;
  readonly open: OpenHours;
  readonly cell: string;
  readonly flown: boolean;
};

/** Where an arrow key moves the highlighted hour: one hour or one day, kept to the open hours. */
function moved(open: OpenHours, day: number, hour: number, key: string) {
  const nextDay = clamp(day + (key === 'ArrowDown' ? 1 : 0) - (key === 'ArrowUp' ? 1 : 0), 0, 6);
  const [from, to] = openHoursOf(open, nextDay);
  const step = (key === 'ArrowRight' ? 1 : 0) - (key === 'ArrowLeft' ? 1 : 0);
  return { day: nextDay, hour: clamp(hour + step, from, to) };
}

const ARROWS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);

function plainKey(cur: Current, key: string): typeof Message.Type | undefined {
  if (key === 'Escape') {
    return Message.Reset();
  }
  const at = parseCell(cur.cell) ?? { day: 0, hour: cur.peakHour };
  const pick = (cell: string) =>
    cur.mode === 'heatmap' ? Message.Highlight({ cell }) : Message.FlyIn({ cell });
  if (key === 'Enter' || key === ' ') {
    return pick(cellKey(at.day, at.hour));
  }
  if (ARROWS.has(key)) {
    const next = parseCell(cur.cell) === null ? at : moved(cur.open, at.day, at.hour, key);
    const cell = cellKey(next.day, next.hour);
    return cur.flown ? Message.FlyIn({ cell }) : Message.Highlight({ cell });
  }
  return undefined;
}

const TURNS: Readonly<globalThis.Record<string, readonly [number, number]>> = {
  ArrowLeft: [-0.14, 0],
  ArrowRight: [0.14, 0],
  ArrowUp: [0, -0.1],
  ArrowDown: [0, 0.1],
};

/** Zoom with plus and minus, and turn the terrain with Shift and an arrow. */
function viewKey(cur: Current, event: Key): typeof Message.Type | undefined {
  const { key } = event;
  if (key === '+' || key === '=') {
    return Message.ZoomBy({ factor: 1.25 });
  }
  if (key === '-' || key === '_') {
    return Message.ZoomBy({ factor: 1 / 1.25 });
  }
  const turn = event.shiftKey && cur.mode !== 'heatmap' ? TURNS[key] : undefined;
  return turn === undefined ? undefined : Message.Nudge({ yaw: turn[0], pitch: turn[1] });
}

/**
 * The message a key press means, or undefined when the canvas leaves the key
 * alone. Arrows move the highlighted hour (the first lands on the busiest),
 * Enter or Space flies in, Escape shows the whole week, plus and minus zoom
 * and Shift with an arrow turns the terrain.
 */
export function terrainKeyMessage(cur: Current, event: Key): typeof Message.Type | undefined {
  if (event.altKey || event.ctrlKey || event.metaKey) {
    return undefined;
  }
  return (event.shiftKey ? undefined : plainKey(cur, event.key)) ?? viewKey(cur, event);
}
