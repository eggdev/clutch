import {
  explodedLayers,
  explodedScreen,
  explodedSteps,
} from '@repo/design-system/fixtures/exploded-view';

/** What the gallery passes the exploded view: the sample takings screen and its story, or an empty one. */
export const explodedOptions = (loaded = true) => ({
  title: 'Inside the takings screen',
  subtitle: 'Scroll the frame to take the screen apart, layer by layer.',
  locale: 'en-US',
  currency: 'USD',
  screen: loaded ? explodedScreen : { ...explodedScreen, bars: [], items: [] },
  steps: explodedSteps,
  layers: explodedLayers,
  empty: {
    title: 'Nothing on this screen yet',
    description: 'Its layers show once it has takings.',
  },
});
