import { Animation, Pan, Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { carouselLabels } from '@repo/design-system/ui/carousel-options';
import type { CarouselOptions, CarouselParts } from '@repo/design-system/ui/carousel-options';
import {
  carouselBehavior,
  carouselBindings,
  carouselMessage,
  carouselPresentation,
  carouselSpec,
} from '@repo/design-system/ui/carousel-state';
import {
  carouselControl,
  carouselTransition,
} from '@repo/design-system/ui/native/internal/carousel-parts';
import { carousel as carouselStyles } from '@repo/design-system/ui/native/styles/carousel';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';

type Box<M> = ReturnType<ThemedH<M>['view']['attr']>;
type Parts<M> = CarouselParts<Box<M>>;

const Control = Native.component({ ...carouselSpec, reads: nativeThemeReads }).make({
  ...carouselBehavior,
  parts: (p, model) => {
    const scene = carouselPresentation(p.props, model);
    const size = (layout: { readonly width: number; readonly height: number }) =>
      scene.vertical ? layout.height : layout.width;
    return {
      scene,
      content: p.part('view', (b) =>
        b.on('layout', ({ layout }) => carouselMessage.View({ size: size(layout) })),
      ),
      slide: p.part('view', (b) =>
        b.on('layout', ({ layout }) => carouselMessage.Slide({ size: size(layout) })),
      ),
      gesture: p.part('view', (b, enabled: boolean) =>
        enabled
          ? Pan(
              { view: b },
              {
                props: { axis: scene.vertical ? 'y' : 'x', threshold: 5, capture: false },
                onMove: (g) => carouselMessage.Drag({ delta: scene.vertical ? g.dy : g.dx }),
                onEnd: (g) =>
                  carouselMessage.Release({
                    delta: scene.vertical ? g.dy : g.dx,
                    velocity: Math.abs(scene.vertical ? g.vy : g.vx),
                  }),
                onCancel: () => carouselMessage.Cancel(),
              },
            )
          : b,
      ),
      press: p.part('view', (b, previous: boolean, enabled: boolean) =>
        Pressable(
          { view: b },
          {
            onPress: previous ? carouselMessage.Previous() : carouselMessage.Next(),
            props: { disabled: !enabled, pressedStyle: { opacity: 0.95 } },
          },
        ),
      ),
    };
  },
});

/** `<Carousel>`: a region of slides moved by buttons and a swipe along its axis. */
export function carousel<M>(
  h: ThemedH<M>,
  options: CarouselOptions<M, Parts<M>, ReadonlyArray<Native.NoTextInput<M>>>,
) {
  const styles = carouselStyles(h.reads.theme);
  const labels = { ...carouselLabels, ...options.labels };
  return Control(h, {
    ...carouselBindings(options),
    view: ({ scene, content, slide, gesture, press }) => {
      const { vertical } = scene;
      const move = vertical ? { translateY: scene.offset } : { translateX: scene.offset };
      const parts: Parts<M> = {
        content: () =>
          content(
            h.view
              .style({ ...styles.content.view, ...(vertical && styles.contentVertical.view) })
              .pipe(
                Animation.style(
                  { transform: [move] },
                  carouselTransition(scene.dragging, h.reads.theme.reducedMotion),
                ),
              ),
          ).forward((inner) =>
            gesture(h.view.style({ ...styles.viewport.view }), options.draggable ?? true).children(
              inner,
            ),
          ),
        item: () =>
          slide(
            h.view
              .prop('role', 'group')
              .style({ ...styles.item.view, ...(vertical && styles.itemVertical.view) }),
          ),
        previous: (o) =>
          carouselControl(
            h,
            'previous',
            scene.canPrevious,
            o,
            (b) => press(b, true, scene.canPrevious),
            labels.previous,
          ),
        next: (o) =>
          carouselControl(
            h,
            'next',
            scene.canNext,
            o,
            (b) => press(b, false, scene.canNext),
            labels.next,
          ),
      };
      return h.view
        .prop('role', 'region')
        .prop('accessibilityLabel', options.label)
        .style(styles.root.view)
        .children(...options.view(parts));
    },
  });
}
