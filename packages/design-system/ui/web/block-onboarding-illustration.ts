import {
  CHECK_STROKE,
  LAST_SCENE_INDEX,
  SCENES,
  SHAPE_PALETTE,
} from '@repo/design-system/ui/block-onboarding-illustration-data';
import type { BlockOnboardingIllustrationOptions } from '@repo/design-system/ui/block-onboarding-illustration-options';
import {
  BlockOnboardingIllustrationMessage as Message,
  blockOnboardingIllustrationSpec,
  blockOnboardingIllustrationState,
  blockOnboardingIllustrationView,
} from '@repo/design-system/ui/block-onboarding-illustration-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { Button } from '@repo/design-system/ui/web/button';
import { morphMount } from '@repo/design-system/ui/web/internal/block-onboarding-illustration-mount';
import { blockOnboardingIllustrationWeb as web } from '@repo/design-system/ui/web/internal/block-onboarding-illustration.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const DEFAULT_PALETTE = { stroke: '#60a5fa', fill: 'rgba(96, 165, 250, 0.15)' } as const;

const Control = Html.component(blockOnboardingIllustrationSpec).make({
  ...blockOnboardingIllustrationState,
  view: (h, model) => {
    const { scene, firstScene, copy, activeDot, stepText, nextLabel } =
      blockOnboardingIllustrationView(model);

    return h.section
      .attr('aria-labelledby', 'onboarding-illustration-title')
      .class(css(blockChrome.card, web.card), h.props.className)
      .on('keydown', ({ key }) => {
        let msg: typeof Message.Type | undefined;
        if (key === 'ArrowRight') {
          msg = Message.Arrow({ forward: true });
        } else if (key === 'ArrowLeft') {
          msg = Message.Arrow({ forward: false });
        }
        return msg;
      })
      .children(
        h.div.class(css(web.stage)).children(
          Button(h, {
            variant: 'ghost',
            size: 'sm',
            disabled: model.step === LAST_SCENE_INDEX,
            className: css(web.skipBtn),
            onPress: Message.Skip(),
          }).children('Skip'),
          h.svg
            .attrs({ viewBox: '0 0 200 110', 'aria-hidden': 'true' })
            .class(css(web.svg))
            .children(
              firstScene.shapes.map((s, i) => {
                const target = scene.shapes[i] ?? s;
                const palette = SHAPE_PALETTE[i] ?? DEFAULT_PALETTE;
                return h.rect
                  .key(`shape-${i}`)
                  .attrs({
                    'stroke-width': '2',
                    stroke: palette.stroke,
                    fill: palette.fill,
                    width: String(s.w),
                    height: String(s.h),
                    rx: String(s.rx),
                    x: String(s.x),
                    y: String(s.y),
                    opacity: String(s.o),
                  })
                  .onMount(morphMount({ ...target, d: -1 }));
              }),
              h.path
                .key('check')
                .attrs({
                  d: 'M88 46l8 8 16-17',
                  fill: 'none',
                  stroke: CHECK_STROKE,
                  'stroke-width': '3',
                  'stroke-linecap': 'round',
                  'stroke-linejoin': 'round',
                  pathLength: '1',
                  opacity: '0',
                  'stroke-dasharray': '0 1',
                })
                .onMount(
                  morphMount({
                    x: 0,
                    y: 0,
                    w: 0,
                    h: 0,
                    rx: 0,
                    o: scene.check,
                    d: scene.check,
                  }),
                ),
            ),
        ),
        h.div.class(css(web.body)).children(
          h.div
            .attr('aria-live', 'polite')
            .class(css(web.copyWrap))
            .children(
              h.div
                .key(model.done ? 'done' : `step-${model.step}`)
                .class(css(web.copyInner))
                .children(
                  h.p.class(css(web.stepLabel)).children(stepText),
                  h.h2
                    .attr('id', 'onboarding-illustration-title')
                    .class(css(web.title))
                    .children(copy.title),
                  h.p.class(css(web.description)).children(copy.body),
                ),
            ),
          h.div.class(css(web.footer)).children(
            h.div.class(css(web.dots)).children(
              SCENES.map((s, i) => {
                const active = i === activeDot;
                return Button(h, {
                  variant: 'ghost',
                  size: 'icon',
                  className: css(web.dotBtn),
                  onPress: Message.Went({ index: i }),
                })
                  .key(`dot-${i}`)
                  .attrs({
                    'aria-label': `Step ${i + 1}: ${s.title}`,
                    ...(active ? { 'aria-current': 'step' } : {}),
                  })
                  .children(
                    h.span
                      .attr('aria-hidden', 'true')
                      .class(css(web.dotPill, active && web.dotPillActive)),
                  );
              }),
            ),
            h.div.class(css(web.actions)).children(
              Button(h, {
                variant: 'outline',
                size: 'sm',
                disabled: model.step === 0 && !model.done,
                onPress: Message.Back(),
              })
                .key('back')
                .children('Back'),
              Button(h, {
                variant: 'default',
                size: 'sm',
                onPress: Message.Next(),
              })
                .key('next')
                .children(nextLabel),
            ),
          ),
        ),
      );
  },
});

/**
 * Four-screen onboarding illustration tour: morphing SVG shapes between
 * clinic setup scenes with dot navigation, Back/Next, and Skip.
 */
export function BlockOnboardingIllustration<M>(
  h: Html.H<M>,
  options: BlockOnboardingIllustrationOptions = {},
) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
