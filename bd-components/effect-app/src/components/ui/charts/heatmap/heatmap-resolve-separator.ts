import { flat } from "../chart-keys";
import type { HeatmapChild, HeatmapColumn } from "./heatmap-context";
import type {
  HeatmapSeparatorGroupBy,
  HeatmapSeparatorLayout,
  HeatmapSeparatorParsedConfig,
} from "./heatmap-utils";
import { resolveHeatmapSeparatorLayout } from "./heatmap-utils";

function readHeatmapSeparatorConfig(props: {
  every?: number | undefined;
  groupBy?: HeatmapSeparatorGroupBy | undefined;
  spacing?: number | undefined;
}): HeatmapSeparatorParsedConfig | null {
  const groupBy = props.groupBy ?? "every";

  if (groupBy === "quarter") {
    return {
      groupBy: "quarter",
      spacing: props.spacing ?? 0,
    };
  }

  if (props.every == null || props.every <= 0) {
    return null;
  }

  return {
    groupBy: "every",
    every: props.every,
    spacing: props.spacing ?? 0,
  };
}

/**
 * Reads the first {@link HeatmapSeparator} child for separator config. The
 * React chart scans its child element tree; the descriptor carries the same
 * `every` / `groupBy` / `spacing` as `separator`.
 */
export function resolveHeatmapSeparatorConfig(
  children: unknown,
  chartSeparators?: HeatmapSeparatorParsedConfig | null
): HeatmapSeparatorParsedConfig | null {
  let config: HeatmapSeparatorParsedConfig | null = null;

  for (const child of flat(children) as HeatmapChild[]) {
    if (child.separator) {
      config = readHeatmapSeparatorConfig(child.separator);
      break;
    }
  }

  return config ?? normalizeHeatmapSeparatorConfig(chartSeparators);
}

function normalizeHeatmapSeparatorConfig(
  config?: HeatmapSeparatorParsedConfig | null
): HeatmapSeparatorParsedConfig | null {
  if (!config) {
    return null;
  }

  if (config.groupBy === "quarter") {
    return {
      groupBy: "quarter",
      spacing: config.spacing ?? 0,
    };
  }

  if (!config.every || config.every <= 0) {
    return null;
  }

  return {
    groupBy: "every",
    every: config.every,
    spacing: config.spacing ?? 0,
  };
}

/** Merges chart prop and child-derived config, then resolves column indices from data. */
export function resolveHeatmapSeparatorConfigWithData(
  children: unknown,
  columns: HeatmapColumn[],
  chartSeparators?: HeatmapSeparatorParsedConfig | null
): HeatmapSeparatorLayout | null {
  const config = resolveHeatmapSeparatorConfig(children, chartSeparators);
  return resolveHeatmapSeparatorLayout(config, columns);
}
