import { hueColors } from '@repo/design-system/ui/block-colors';
import {
  EXPLODED_BAR_HUES,
  EXPLODED_DAYS,
  EXPLODED_LAYERS,
  EXPLODED_PAYMENTS,
  EXPLODED_STEPS,
  explodedClamp,
} from '@repo/design-system/ui/block-exploded-view-data';
import type { BlockExplodedViewOptions } from '@repo/design-system/ui/block-exploded-view-options';
import {
  BlockExplodedViewMessage as Message,
  blockExplodedViewSpec,
  blockExplodedViewState,
} from '@repo/design-system/ui/block-exploded-view-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { Button } from '@repo/design-system/ui/web/button';
import { Icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import {
  explodedFocusWhen,
  explodedSceneMount,
} from '@repo/design-system/ui/web/internal/block-exploded-view-mount';
import { blockExplodedViewWeb as web } from '@repo/design-system/ui/web/internal/block-exploded-view.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Check } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const LAYER_SPOTS: ReadonlyArray<stylex.StyleXStyles> = [
  stylex.create({ s: { bottom: '1.5rem' } }).s,
  stylex.create({ s: { top: '3.5rem' } }).s,
  stylex.create({ s: { top: '9rem' } }).s,
  stylex.create({ s: { top: '15rem' } }).s,
  stylex.create({ s: { bottom: '0.5rem' } }).s,
];

const SECTION = 'exploded-view-title';
const LIVE = 'exploded-view-live';
const goToStep = (to: number) =>
  Message.StepChosen({ step: explodedClamp(to, 0, EXPLODED_STEPS.length - 1), focus: true });

const Control = Html.component(blockExplodedViewSpec).make({
  ...blockExplodedViewState,
  view: (h, model) => {
    const current = EXPLODED_STEPS[model.step] ?? EXPLODED_STEPS[0] ?? { label: '', text: '' };

    const faces = [
      h.div
        .class(css(web.surfaceFace))
        .children(
          h.div
            .class(css(web.statusBar))
            .children(h.span.children('09:41'), h.span.children('Harbour Street')),
        ),
      h.div
        .class(css(web.takingsFace))
        .children(
          h.div
            .class(css(web.periodSwitch))
            .children(
              h.span.class(css(web.periodOn)).children('Week'),
              h.span.class(css(web.periodOff)).children('Month'),
            ),
          h.span.class(css(web.takingsLabel)).children('Takings this week'),
          h.span.class(css(web.takingsValue)).children('$4,820'),
        ),
      h.div.class(css(web.chartFace)).children(
        EXPLODED_DAYS.map((d, i) => {
          const hue = EXPLODED_BAR_HUES[i % EXPLODED_BAR_HUES.length] ?? 'sky';
          return h.div
            .key(`day-${i}`)
            .class(css(web.dayCol))
            .children(
              h.span
                .class(css(web.dayBar))
                .style({ height: `${d.value}%`, backgroundColor: hueColors[hue].fill }),
              h.span.class(css(web.dayLabel)).children(d.day),
            );
        }),
      ),
      h.ul.class(css(web.paymentsFace)).children(
        EXPLODED_PAYMENTS.map((p) =>
          h.li
            .key(p.who)
            .class(css(web.paymentItem))
            .children(
              h.span
                .class(css(web.paymentWho))
                .children(
                  h.span.class(css(web.paymentName)).children(p.who),
                  h.span.class(css(web.paymentWhat)).children(p.what),
                ),
              h.span.class(css(web.paymentAmt, blockChromeWeb.tabular)).children(p.amount),
            ),
        ),
      ),
      h.div
        .class(css(web.noticeFace))
        .children(Icon(h, { icon: Check, size: 14 }), 'Deposit of $30 received from A. Mistry'),
    ];

    const layerEls = EXPLODED_LAYERS.map((layer, i) =>
      h.div
        .key(`layer-${i}`)
        .attr('data-layer', String(i))
        .class(css(web.layer))
        .children(
          faces[i] ?? '',
          h.div
            .attr('data-label', String(i))
            .class(css(web.labelWrap, LAYER_SPOTS[i]))
            .children(
              h.span.class(css(web.labelLine)),
              h.button
                .attrs({
                  type: 'button',
                  'data-chip': String(i),
                  tabindex: '-1',
                  'aria-label': `${layer.name}. ${layer.blurb}`,
                })
                .class(css(web.labelChip))
                .children(layer.name),
            ),
        ),
    );

    return h.section
      .attr('aria-labelledby', SECTION)
      .class(css(blockChrome.card))
      .onMount(explodedFocusWhen({ token: model.focusToken, selector: model.focusSelector }))
      .children(
        h.header
          .class(css(web.header))
          .children(
            h.h2
              .attr('id', SECTION)
              .class(css(blockChrome.title))
              .children('Inside the takings screen'),
            h.p
              .class(css(blockChrome.subtitle))
              .children('Scroll the frame to take the screen apart, layer by layer.'),
          ),
        h.div
          .attrs({
            tabindex: '0',
            role: 'region',
            'aria-label': 'Exploded view. Scroll to move through the story.',
            'aria-describedby': LIVE,
          })
          .class(css(web.frame))
          .onMount(explodedSceneMount({ requestN: model.requestN, requestP: model.requestP }))
          .children(
            h.div.class(css(web.spacer)).children(
              h.div.class(css(web.sticky)).children(
                h.div
                  .class(css(web.perspective))
                  .style({ perspective: '75rem' })
                  .children(
                    h.div
                      .attr('data-stage', '')
                      .class(css(web.stage))
                      .children(...layerEls),
                  ),
              ),
            ),
          ),
        h.div.class(css(web.footer)).children(
          h.p
            .attrs({ id: LIVE, 'aria-live': 'polite' })
            .class(css(web.caption))
            .children(
              h.span.class(css(web.captionStrong)).children(`${current.label}.`),
              ` ${current.text}`,
            ),
          h.div
            .attrs({ role: 'group', 'aria-label': 'Jump to a step' })
            .class(css(web.stepBar))
            .children(
              ...EXPLODED_STEPS.map((s, i) =>
                Button(h, {
                  variant: i === model.step ? 'secondary' : 'ghost',
                  size: 'sm',
                  onPress: Message.StepChosen({ step: i, focus: false }),
                })
                  .attrs({
                    'data-step': String(i),
                    'aria-current': i === model.step ? 'step' : undefined,
                  })
                  .on('keydown', ({ key }: { readonly key: string }) => {
                    let msg: typeof Message.Type | undefined;
                    if (key === 'ArrowRight' || key === 'ArrowDown') {
                      msg = goToStep(Math.min(EXPLODED_STEPS.length - 1, i + 1));
                    } else if (key === 'ArrowLeft' || key === 'ArrowUp') {
                      msg = goToStep(Math.max(0, i - 1));
                    } else if (key === 'Home') {
                      msg = goToStep(0);
                    } else if (key === 'End') {
                      msg = goToStep(EXPLODED_STEPS.length - 1);
                    }
                    return msg;
                  })
                  .children(s.label),
              ),
            ),
          h.ul
            .class(css(blockChromeWeb.srOnly))
            .children(
              ...EXPLODED_LAYERS.map((l) => h.li.key(l.name).children(`${l.name}: ${l.blurb}`)),
            ),
        ),
      );
  },
});

export function BlockExplodedView<M>(h: Html.H<M>, options: BlockExplodedViewOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
