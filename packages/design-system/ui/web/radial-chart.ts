import type { RadialChartOptions } from '@repo/design-system/ui/chart-options';
import { radialBehavior, radialSpec } from '@repo/design-system/ui/radial-chart';
import { radialChartGeometry } from '@repo/design-system/ui/radial-chart-geometry';
import { card } from '@repo/design-system/ui/styles/card';
import { card as uiCard, cardDescription, cardTitle } from '@repo/design-system/ui/web/card';
import { icon } from '@repo/design-system/ui/web/icon';
import { radialSvg, radialTooltipCard } from '@repo/design-system/ui/web/internal/radial-plot';
import { trackRadial } from '@repo/design-system/ui/web/internal/radial-pointer';
import { radial } from '@repo/design-system/ui/web/internal/radial-styles';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { TrendingUp } from 'lucide';

const Chart = Html.component(radialSpec).make({
  ...radialBehavior,
  view: (h, model) => {
    const scene = radialChartGeometry(h.props.name, h.props);
    const { variant } = scene;
    return uiCard(h).children(
      h.div
        .class(stylex.props(card.header, radial.header).className)
        .children(
          cardTitle(h).children(scene.title),
          cardDescription(h).children('January - June 2024'),
        ),
      h.div
        .class(
          stylex.props(card.content, radial.content, variant.centered && radial.centered).className,
        )
        .children(
          h.div
            .class(stylex.props(radial.plot).className)
            .onMount(trackRadial(h.props))
            .children(radialSvg(h, scene, model), radialTooltipCard(h, scene, model)),
        ),
      h.div
        .class(stylex.props(card.footer, radial.footer).className)
        .children(
          h.div
            .class(stylex.props(radial.trend).className)
            .children(
              'Trending up by 5.2% this month',
              variant.trendIcon && icon(h, { icon: TrendingUp, size: 16 }),
            ),
          h.div
            .class(stylex.props(radial.note).className)
            .children('Showing total visitors for the last 6 months'),
        ),
    );
  },
});
export function radialChart<M>(h: Html.H<M>, options: RadialChartOptions) {
  return Chart(h, { key: options.name, props: options });
}
