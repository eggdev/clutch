/**
 * Public API of the Effect UI charts port (line and area families so far).
 * Charts are functions `(h, props) => vdom`; children (`Grid`, `Line`, ...)
 * are `ChartChild` descriptors. See PORTING.md.
 */
export { Area, type AreaProps } from "./area"
export { AreaChart, type AreaChartProps } from "./area-chart"
export { AreaChartLoading, type AreaChartLoadingProps } from "./area-chart-loading"
export { ChartLegend, type ChartLegendProps, type ChartLegendRenderItem, type LegendItem } from "./chart-legend"
export { ChartLoadingLabel, type ChartLoadingLabelOptions } from "./chart-loading-label"
export {
  type ChartChild,
  type ChartCtx,
  type ChartLayer,
  type ChartSelection,
  chartCssVars,
  type Margin,
  type TooltipData
} from "./chart-context"
export { type ChartPhase, type ChartStatus, type LoadingStyle } from "./chart-phase"
export { flat, keyed } from "./chart-keys"
export { generateChartSkeletonData } from "./generate-chart-skeleton-data"
export { Grid, type GridProps } from "./grid"
export { Line, type LineProps, type LineGlow, type LineHighlight } from "./line"
export { LineChart, type LineChartProps } from "./line-chart"
export { LineChartLoading, type LineChartLoadingProps } from "./line-chart-loading"
export { ShimmeringText, type ShimmeringTextOptions } from "./shimmering-text"
export { TimeSeriesChart, type TimeSeriesChartSpec } from "./time-series-chart-shell"
export { XAxis, type XAxisProps } from "./x-axis"
export { YAxis, type YAxisProps } from "./y-axis"
export {
  curveBasis,
  curveBumpX,
  curveBumpY,
  curveCardinal,
  curveCatmullRom,
  curveLinear,
  curveMonotoneX,
  curveMonotoneY,
  curveNatural,
  curveStep,
  curveStepAfter,
  curveStepBefore
} from "./visx-shapes"
export {
  ChartTooltip,
  type ChartTooltipProps,
  DateTicker,
  TooltipBox,
  TooltipContent,
  TooltipDot,
  TooltipHeader,
  TooltipIndicator,
  type TooltipRow
} from "./tooltip"
export {
  Legend,
  LegendItem as LegendItemComponent,
  LegendLabel,
  LegendMarker,
  LegendProgress,
  LegendValue,
  type LegendItemContextValue,
  type LegendItemData,
  legendCssVars
} from "./legend"
export { Background, type BackgroundProps, type BackgroundPatternPreset } from "./background"
export { Weekends, type WeekendsProps, type WeekendsFillType } from "./weekends"
export { Deadline, type DeadlineProps, type DeadlineDate, type DeadlineFillType } from "./deadline"
export {
  computeWeekendIndexRuns,
  computeWeekendRanges,
  type DateRange,
  type DateRangeAlign,
  DEFAULT_WEEKEND_DAYS,
  detectDateKey,
  firstIndexOnOrAfter,
  isWeekendDate,
  toValidDate
} from "./date-ranges"
export {
  PROFIT_LOSS_NEGATIVE_COLOR,
  PROFIT_LOSS_POSITIVE_COLOR,
  PROFIT_LOSS_TOOLTIP_LABEL_FALLBACK,
  ProfitLossLine,
  type ProfitLossLineProps,
  profitLossColor,
  resolveProfitLossTooltipLabel
} from "./profit-loss-line"
export { PROFIT_LOSS_LEGEND_ITEMS, ProfitLossLegend, type ProfitLossLegendProps } from "./profit-loss-legend"
export { ProfitLossLegendHoverProvider, type ProfitLossLegendHover, useProfitLossLegendHover } from "./profit-loss-legend-hover"
export { type ProfitLossSegment, splitProfitLossSegments } from "./profit-loss-segments"
export {
  ChartLegendHoverProvider,
  type ChartLegendHover,
  type ChartLegendHoverProviderOptions,
  NO_LEGEND_HOVER
} from "./chart-legend-hover"
export { PATTERN_PRESET_IDS, type PatternPresetId, type PatternPresetOptions, renderPatternPreset } from "./pattern-preset"
export { ChartBrush, type ChartBrushProps, type ChartBrushSelection } from "./chart-brush"
export { ChartBrushHandleOverlay, type ChartBrushHandleOverlayProps } from "./chart-brush-handle"
export { ChartBrushLayout, type ChartBrushLayoutProps, type ChartBrushLayoutState } from "./chart-brush-layout"
export {
  type ChartBrushPatternPreset,
  ChartBrushSelectionOverlay,
  type ChartBrushSelectionOverlayProps,
  type ChartBrushSelectionPattern
} from "./chart-brush-selection-overlay"
export {
  ChartBrushTrackOverlay,
  type ChartBrushTrackOverlayProps,
  type ChartBrushTrackOverlayStyle
} from "./chart-brush-track-overlay"

export { ReferenceArea, type ReferenceAreaProps, type ReferenceAreaStrokeStyle } from "./reference-area"
export { Band, type BandFadeEdges, type BandFillType, type BandProps, type BandStrokeProps } from "./band"
export { ProjectionLine, type ProjectionLineProps, type ProjectionStrokeStyle } from "./projection-line"
export { ProjectionLineEndMarker, type ProjectionLineEndMarkerProps } from "./projection-line-end-marker"
export {
  buildProjectionPath,
  type BuildProjectionPathOptions,
  type ProjectionAutoMethod,
  type ProjectionCurveKind,
  type ProjectionMode,
  type ProjectionPathDensity,
  type ProjectionPoint
} from "./projection-utils"
export { TrendLine, type TrendLineProps, type TrendLineStrokeStyle } from "./trend-line"
export { LineBackdrop, type LineBackdropProps, type LineBackdropStop } from "./line-backdrop"
export { type BollingerBandsOptions, withBollingerBands } from "./bollinger"
export {
  SeriesMarkers,
  type SeriesMarkersOptions
} from "./series-markers"
export {
  getSeriesMarkerVisualExtent,
  SeriesPointMarker,
  type SeriesPointMarkerOptions,
  type SeriesPointMarkerStyle,
  StaticSeriesPointMarker,
  type StaticSeriesPointMarkerOptions
} from "./series-point-marker"
export { LineSeriesTerminalMarker, type LineSeriesTerminalMarkerProps } from "./line-series-terminal-marker"
export { AreaValueLabels } from "./area-value-labels"
export { DashTailStroke, type DashTailStrokeOptions } from "./dash-tail-stroke"
export { SeriesDashTailOverlay, type SeriesDashTailOverlayOptions } from "./series-dash-tail-overlay"
export {
  ChartMarkers,
  type ChartMarkersProps,
  activeMarkers,
  MarkerTooltipContent,
  type MarkerTooltipContentProps,
  type ChartMarker,
  type MarkerContent,
  MarkerGroup,
  MarkerGroupPortal,
  type MarkerGroupProps
} from "./markers"
export { animatedSeriesPath, type AnimatedSeriesPathOptions } from "./use-animated-series-path"
export { timeSeriesChart } from "./line-chart"
export { ChartEvents } from "./time-series-chart-shell"

// --- bar, composed, candlestick, patterns (bar family) ---
export { Bar, type BarProps, type BarLineCap, type BarAnimationType, computeBarSeriesLayout, type BarGeometry, type BarSeriesLayout } from "./bar"
export { BarChart, type BarChartProps, type BarOrientation } from "./bar-chart"
export { BarChartLoading, type BarChartLoadingProps } from "./bar-chart-loading"
export { BarXAxis, type BarXAxisProps } from "./bar-x-axis"
export { BarYAxis, type BarYAxisProps } from "./bar-y-axis"
export {
  BarDepthBack,
  type BarDepthBackProps,
  type BarDepthConfig,
  type BarDepthEntry,
  BarDepthFront,
  type BarDepthFrontProps,
  BarDepthProvider,
  type BarDepthSegment,
  barDepthEntries,
  BarPulse,
  type BarPulseProps
} from "./bar-depth"
export {
  BarColumnTrack,
  type BarColumnTrackProps,
  BarSquares,
  type BarSquaresProps,
  type GradientStop
} from "./bar-squares"
export { barMotion, barMotionAttrs, barMotionStyle, type BarMotionValues, stableFrom } from "./bar-motion"
export { SeriesBar, type SeriesBarProps } from "./series-bar"
export { ComposedChart, type ComposedChartProps } from "./composed-chart"
export { Candlestick, type CandlestickProps } from "./candlestick"
export { CandlestickChart, type CandlestickChartProps, type OHLCDataPoint } from "./candlestick-chart"
export {
  SegmentBackground,
  type SegmentBackgroundProps,
  SegmentLineFrom,
  type SegmentLineProps,
  SegmentLineTo,
  type SegmentLineVariant
} from "./segment"
export { ChartGrid, type ChartGridProps } from "./chart-grid"
export { PatternArea, type PatternAreaProps } from "./pattern-area"
export {
  PatternCircles,
  PatternCirclesDef,
  PatternHexagons,
  PatternHexagonsDef,
  PatternLines,
  PatternLinesDef,
  PatternWaves,
  PatternWavesDef
} from "./visx-pattern"
export {
  ChartDefs,
  collectChartDefsChildren,
  isChartDefsChild,
  isGradientDefChild,
  isPatternDefChild,
  partitionChartDefChildren
} from "./chart-defs"
export {
  type ChartChildNode,
  chartChildLayer,
  flattenChartChildren,
  forEachChartChild,
  groupChartChildrenByLayer,
  isClipExcludedComponent,
  isPostOverlayComponent,
  isUnderlayComponent
} from "./chart-child-passthrough"
export { StaticChartPreviewProvider, useStaticChartPreview } from "./static-chart-preview-context"
export { categorySlots, type CategorySlots } from "./use-category-slots"
export { isEnterComplete } from "./use-enter-complete"
export { animateMountProgress } from "./use-mount-progress"
export { animateYDomains, lerpDomain } from "./use-animated-y-domains"
export { CursorTooltipBox, type CursorTooltipBoxOptions } from "./tooltip/cursor-tooltip-box"
export {
  adjustDelayedTooltip,
  type DelayedTooltipState,
  delayedTooltipTimer,
  initialDelayedTooltip,
  TOOLTIP_HIDE_DELAY_MS
} from "./tooltip/use-delayed-tooltip-data"

// Polar charts: pie, ring, radar, sunburst, gauge, funnel, stat flow
export {
  chartCenterContainerClassName,
  chartCenterLabelClassName,
  chartCenterValueClassName
} from "./chart-center-typography"
export {
  ChartStatFlow,
  type ChartStatFlowFormat,
  type ChartStatFlowProps,
  defaultChartStatFlowFormat,
  formatStatValue
} from "./chart-stat-flow"
export { PieCenter, type PieCenterProps } from "./pie-center"
export { PieCenterShell, type PieCenterShellProps } from "./pie-center-shell"
export { computePieArcs, DEFAULT_HOVER_OFFSET, PieChart, type PieChartProps } from "./pie-chart"
export {
  defaultPieColors,
  type PieArcData,
  type PieChild,
  type PieCtx,
  type PieData,
  pieCssVars
} from "./pie-context"
export { PieSlice, type PieSliceHoverEffect, type PieSliceProps } from "./pie-slice"
export { Ring, type RingLineCap, type RingProps } from "./ring"
export { RingCenter, type RingCenterProps } from "./ring-center"
export { RingChart, type RingChartProps } from "./ring-chart"
export {
  defaultRingColors,
  getRingHitRadii,
  type RingChild,
  type RingCtx,
  type RingData,
  ringCssVars
} from "./ring-context"
export { RadarArea, type RadarAreaProps } from "./radar-area"
export { RadarAxis, type RadarAxisProps } from "./radar-axis"
export { RadarChart, type RadarChartProps } from "./radar-chart"
export {
  defaultRadarColors,
  type RadarChild,
  type RadarCtx,
  type RadarData,
  type RadarMetric,
  radarCssVars
} from "./radar-context"
export { RadarGrid, type RadarGridProps } from "./radar-grid"
export { RadarLabels, type RadarLabelsProps } from "./radar-labels"
export {
  type ArcDatum,
  arcPath,
  buildArcs,
  buildRevealDelays,
  buildRevealSchedule,
  buildSunburstEnterTiming,
  centroidAngle,
  clockwiseFraction,
  defaultSunburstGrowPadding,
  type Focus,
  geomCentroidAngle,
  geomCentroidRadius,
  geometryFor,
  lerpGeometry,
  localProgress,
  ringOptions,
  type SunburstEnterTiming,
  type SunburstRevealSchedule,
  type SunburstSegmentEnterDelays,
  segmentRevealFromRingSweep,
  sumValues,
  transitionGeometry
} from "./sunburst"
export {
  SunburstBreadcrumb,
  type SunburstBreadcrumbItem,
  type SunburstBreadcrumbProps,
  sunburstBreadcrumbItems
} from "./sunburst-breadcrumb"
export { SunburstCenter, type SunburstCenterProps } from "./sunburst-center"
export { SunburstChart, type SunburstChartProps } from "./sunburst-chart"
export {
  defaultSunburstColors,
  opacityForRelativeDepth,
  type SunburstChild,
  type SunburstCtx,
  sunburstCssVars
} from "./sunburst-context"
export type { SunburstNode } from "./sunburst-data"
export { SunburstHint, type SunburstHintContext, type SunburstHintProps } from "./sunburst-hint"
export { SunburstLabels, type SunburstLabelsProps } from "./sunburst-labels"
export { SunburstSegment, type SunburstSegmentProps } from "./sunburst-segment"
export { Gauge, type GaugeOrientation, type GaugeProps } from "./gauge"
export {
  GaugeLabelLayout,
  type GaugeLabelAlign,
  type GaugeLabelPlacement,
  GaugeLabelShell,
  type GaugeLabelShellProps
} from "./gauge-label-layout"
export {
  type ComputedNotch,
  createNotchPath,
  DEFAULT_ACTIVE_FILL_OPACITY,
  DEFAULT_ACTIVE_GRADIENT,
  DEFAULT_INACTIVE_FILL_OPACITY,
  DEFAULT_LINEAR_GAUGE_HEIGHT,
  interpolateGaugeHex,
  type NotchPoint
} from "./notch-gauge-shared"
export {
  FunnelChart,
  type FunnelChartProps,
  type FunnelGradientStop,
  type FunnelGridOptions,
  type FunnelStage
} from "./funnel-chart"
// Scatter, live line, sankey, heatmap and choropleth chart components
export { Scatter, type ScatterInactiveMode, type ScatterProps } from "./scatter"
export { ScatterChart, type ScatterChartProps } from "./scatter-chart"
export type { ScatterJitter } from "./scatter-jitter"
export { detectMomentum, LiveLine, type LiveLineProps, type Momentum, type MomentumColors } from "./live-line"
export { LiveLineChart, type LiveLineChartProps, type LiveLinePoint } from "./live-line-chart"
export { LiveXAxis, type LiveXAxisProps } from "./live-x-axis"
export { LiveYAxis, type LiveYAxisProps } from "./live-y-axis"
export {
  SankeyChart,
  type SankeyChartProps,
  type SankeyChild,
  type SankeyCtx,
  type SankeyData,
  SankeyLink,
  type SankeyLinkDatum,
  type SankeyLinkProps,
  type SankeyLabelOrientation,
  SankeyNode,
  type SankeyNodeDatum,
  type SankeyNodeProps,
  SankeyTooltip,
  type SankeyTooltipData,
  type SankeyTooltipProps,
  sankeyCssVars
} from "./sankey"
export {
  buildHeatmapColorScale,
  buildHeatmapColorScaleFromStyles,
  buildHeatmapFillScale,
  buildHeatmapLegendGradient,
  buildHeatmapRowOpacity,
  defaultHeatmapColorScale,
  defaultHeatmapFillScale,
  filterHeatmapColumns,
  formatHeatmapContributionLabel,
  formatHeatmapTooltipDate,
  formatHeatmapTooltipWeekday,
  formatHeatmapYAxisLabel,
  getHeatmapCalendarRangeStart,
  getHeatmapColumnMonthAnchor,
  getHeatmapDayLabels,
  getHeatmapSeparatorColumnIndices,
  getHeatmapTimeExtent,
  getHeatmapWeekCount,
  getHeatmapWeekStartAlignedToRange,
  getHeatmapWeekStartSunday,
  getHeatmapYearStartMonth,
  HEATMAP_DAY_LABELS,
  HEATMAP_DEFAULT_LEVEL_COLORS,
  HEATMAP_DEFAULT_LEVEL_STYLES,
  HEATMAP_LEGEND_LEVELS,
  HEATMAP_MONTHS_ONE_YEAR,
  HEATMAP_MONTHS_SIX,
  HEATMAP_WEEKS_ONE_YEAR,
  type HeatmapBin,
  type HeatmapChild,
  HeatmapCells,
  type HeatmapCellsProps,
  HeatmapChart,
  HeatmapChartLoading,
  type HeatmapChartLoadingProps,
  type HeatmapChartProps,
  type HeatmapColumn,
  type HeatmapCtx,
  type HeatmapInteraction,
  HeatmapInteractionBoundary,
  HeatmapInteractionProvider,
  type HeatmapLayout,
  HeatmapLegend,
  type HeatmapLegendProps,
  type HeatmapLegendVariant,
  type HeatmapLevelColors,
  type HeatmapLevelFillMode,
  type HeatmapLevelStyle,
  type HeatmapLevelStyles,
  HeatmapSeparator,
  type HeatmapSeparatorProps,
  HeatmapTooltip,
  type HeatmapTooltipProps,
  type HeatmapWeekRange,
  type HeatmapWeekStartDay,
  HeatmapXAxis,
  type HeatmapXAxisProps,
  HeatmapYAxis,
  type HeatmapYAxisLabelFormat,
  type HeatmapYAxisProps,
  type HeatmapYAxisTickFilter,
  heatmapCssVars,
  heatmapLevelPatternId,
  inferHeatmapCalendarRangeStart,
  isHeatmapLevelPattern,
  levelColorsFromStyles,
  levelStylesFromColors,
  resolveHeatmapLevelStyles,
  resolveHeatmapWeekRange,
  shouldShowHeatmapYAxisTick
} from "./heatmap"
export {
  ChoroplethChart,
  type ChoroplethChartProps,
  type ChoroplethChild,
  type ChoroplethCtx,
  type ChoroplethFeature,
  ChoroplethFeatureComponent,
  type ChoroplethFeatureProperties,
  type ChoroplethFeatureProps,
  ChoroplethGraticule,
  type ChoroplethGraticuleProps,
  ChoroplethTooltip,
  type ChoroplethTooltipData,
  type ChoroplethTooltipProps,
  choroplethCssVars,
  defaultChoroplethColors,
  type TransformMatrix
} from "./choropleth"
