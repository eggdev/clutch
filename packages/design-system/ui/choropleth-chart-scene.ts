import {
  choroplethColors,
  choroplethDataset,
} from '@repo/design-system/ui/choropleth-chart-options';
import type {
  ChoroplethChartOptions,
  ChoroplethDatum,
} from '@repo/design-system/ui/choropleth-chart-options';
import {
  clamp,
  formatCount,
  insidePolygon,
  placeTip,
  polygonPath,
  round,
  stepIndex,
} from '@repo/design-system/ui/specialty-chart-shared';
import type { Point } from '@repo/design-system/ui/specialty-chart-shared';

/** The map's extent in degrees: the longitudes of the world and the latitudes the regions span. */
const west = -180;
const north = 85;
const lonSpan = 360;
const latSpan = 145;

/** Renderer-neutral geometry of a choropleth: projected regions, their colors, the zoom, and the inspection card. */
export function choroplethScene(options: ChoroplethChartOptions = {}) {
  const data: ReadonlyArray<ChoroplethDatum> = options.data ?? choroplethDataset('value');
  const colors = options.colors ?? choroplethColors;
  const width = Math.max(200, options.width ?? 640);
  const height = Math.max(120, options.height ?? Math.round((width * latSpan) / lonSpan));
  const bucketSize = Math.max(1, options.bucketSize ?? 90);
  const pad = 8;
  const scale = Math.min((width - pad * 2) / lonSpan, (height - pad * 2) / latSpan);
  const project = ([lon, lat]: readonly [number, number]): Point => ({
    x: round(pad + (lon - west) * scale),
    y: round(pad + (north - lat) * scale),
  });
  const regions = data.map((datum, index) => {
    const points = datum.ring.map(project);
    const xs = points.map((point) => point.x);
    const ys = points.map((point) => point.y);
    const bounds = {
      x0: Math.min(...xs),
      x1: Math.max(...xs),
      y0: Math.min(...ys),
      y1: Math.max(...ys),
    };
    const bucket = clamp(Math.floor(datum.value / bucketSize), 0, colors.length - 1);
    return {
      index,
      id: datum.id,
      name: datum.name,
      value: datum.value,
      points,
      path: polygonPath(points),
      bounds,
      center: { x: (bounds.x0 + bounds.x1) / 2, y: (bounds.y0 + bounds.y1) / 2 },
      bucket,
      color: colors[bucket] ?? colors[0] ?? '',
      summary: `${datum.name}: ${formatCount(datum.value)}`,
    };
  });
  const selected = regions.find((region) => region.id === options.selectedId);
  /** The part of the map in view: all of it, or the selected region with room around it and the box's shape. */
  const view = (() => {
    if (!selected) {
      return { x: 0, y: 0, width, height };
    }
    const { x0, x1, y0, y1 } = selected.bounds;
    const wide = Math.max((x1 - x0) * 1.6, 60);
    const tall = Math.max((y1 - y0) * 1.6, 60);
    const zoomWidth = Math.max(wide, (tall * width) / height);
    const zoomHeight = (zoomWidth * height) / width;
    return {
      x: round((x0 + x1) / 2 - zoomWidth / 2),
      y: round((y0 + y1) / 2 - zoomHeight / 2),
      width: round(zoomWidth),
      height: round(zoomHeight),
    };
  })();
  const toBox = (point: Point): Point => ({
    x: ((point.x - view.x) / view.width) * width,
    y: ((point.y - view.y) / view.height) * height,
  });
  const graticule = [
    ...globalThis.Array.from({ length: 11 }, (_, i) => west + (i + 1) * 30).map((lon) => ({
      key: `lon-${lon}`,
      path: `M${round(project([lon, north]).x)},${round(project([lon, north]).y)} L${round(project([lon, -60]).x)},${round(project([lon, -60]).y)}`,
    })),
    ...[60, 30, 0, -30, -60].map((lat) => ({
      key: `lat-${lat}`,
      path: `M${round(project([west, lat]).x)},${round(project([west, lat]).y)} L${round(project([west + lonSpan, lat]).x)},${round(project([west + lonSpan, lat]).y)}`,
    })),
  ];
  const label = options.valueLabel ?? 'Value';
  const box = { width, height };
  return {
    width,
    height,
    regions,
    graticule,
    view,
    selectedId: selected?.id ?? null,
    showGraticule: options.showGraticule ?? true,
    ariaLabel: options.ariaLabel ?? 'Choropleth map',
    legend: colors.map((color, step) => ({
      color,
      label:
        step === colors.length - 1
          ? `${step * bucketSize}+`
          : `${step * bucketSize}–${(step + 1) * bucketSize - 1}`,
    })),
    tooltip(index: number | null | undefined) {
      const region = index === null || index === undefined ? undefined : regions[index];
      if (!region) {
        return null;
      }
      return placeTip(
        {
          title: region.name,
          rows: [{ label, value: formatCount(region.value), color: region.color }],
        },
        toBox(region.center),
        box,
      );
    },
    /** The region under a point of the box. Later regions sit on top, so the last match wins. -1 for none. */
    hit(x: number, y: number) {
      const sx = view.x + (x / width) * view.width;
      const sy = view.y + (y / height) * view.height;
      const found = regions.findLast((region) => insidePolygon(region.points, sx, sy));
      return found ? found.index : -1;
    },
    /** The region an arrow key moves the inspection to; null clears. false when the key is no step. */
    step: (current: number | null, key: string) => stepIndex(current, key, regions.length),
  };
}
