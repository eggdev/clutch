import { MAKERS, PICKER_MODELS } from '@repo/design-system/ui/block-model-picker-data';
import type { BlockModelPickerOptions } from '@repo/design-system/ui/block-model-picker-options';
import {
  BlockModelPickerMessage as Message,
  blockModelPickerSpec,
  blockModelPickerState,
  blockModelPickerView,
} from '@repo/design-system/ui/block-model-picker-state';
import { EFFORTS } from '@repo/design-system/ui/block-reply-data';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { Icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockModelPickerWeb as web } from '@repo/design-system/ui/web/internal/block-model-picker.stylex';
import { Popover } from '@repo/design-system/ui/web/popover';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Check, ChevronDown } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(blockModelPickerSpec).make({
  ...blockModelPickerState,
  view: (h, model) => {
    const { mdl, eff, stats, announcement } = blockModelPickerView(model);

    const picker = Popover(h, {
      key: 'model-picker-popover',
      open: model.open,
      onOpenChange: (open) => Message.Opened({ open }),
      align: 'end',
      view: (p) =>
        h.div.class(css(web.contents)).children(
          p
            .trigger(
              h.button
                .attr('type', 'button')
                .attr('aria-label', `Model: ${mdl.name}, ${eff.label} effort`)
                .class(css(web.trigger, blockChromeWeb.interactive)),
            )
            .children(
              h.span
                .attr('aria-hidden', 'true')
                .class(css(web.dot))
                .style({ backgroundColor: mdl.dot }),
              h.span.class(css(web.triggerName)).children(mdl.name),
              h.span.class(css(web.triggerEffort)).children(eff.label),
              Icon(h, { icon: ChevronDown, size: 14, color: 'var(--fg-muted)' }),
            ),
          p.content({ className: css(web.popoverContent) })?.children(
            h.div
              .attrs({ role: 'radiogroup', 'aria-label': 'Model' })
              .class(css(web.modelList))
              .children(
                ...MAKERS.flatMap((maker) => [
                  h.p.key(`maker-${maker}`).class(css(web.makerHeading)).children(maker),
                  ...PICKER_MODELS.filter((m) => m.maker === maker).map((m) => {
                    const selected = m.id === model.modelId;
                    return h.button
                      .key(`model-${m.id}`)
                      .attrs({
                        type: 'button',
                        role: 'radio',
                        'aria-checked': selected ? 'true' : 'false',
                      })
                      .class(
                        css(
                          web.modelItem,
                          selected && web.modelItemOn,
                          blockChromeWeb.interactive,
                          blockChromeWeb.buttonReset,
                        ),
                      )
                      .on('click', Message.PickedModel({ id: m.id }))
                      .children(
                        h.span
                          .attr('aria-hidden', 'true')
                          .class(css(web.dot, web.dotRow))
                          .style({ backgroundColor: m.dot }),
                        h.span
                          .class(css(web.modelText))
                          .children(
                            h.span.class(css(web.modelName)).children(m.name),
                            h.span
                              .class(css(web.modelBlurb, blockChromeWeb.truncate))
                              .children(m.blurb),
                          ),
                        selected
                          ? Icon(h, { icon: Check, size: 16, color: 'var(--fg)' })
                          : undefined,
                      );
                  }),
                ]),
              ),
            h.div.class(css(web.effortBar)).children(
              h.span.class(css(web.effortLabel)).children('Effort'),
              h.div
                .attrs({ role: 'radiogroup', 'aria-label': 'Effort' })
                .class(css(web.effortGroup))
                .children(
                  EFFORTS.map((e) => {
                    const on = model.effort === e.id;
                    return h.button
                      .key(`effort-${e.id}`)
                      .attrs({
                        type: 'button',
                        role: 'radio',
                        'aria-checked': on ? 'true' : 'false',
                      })
                      .class(
                        css(
                          web.effortBtn,
                          on && web.effortBtnOn,
                          blockChromeWeb.interactive,
                          blockChromeWeb.buttonReset,
                        ),
                      )
                      .on('click', Message.PickedEffort({ id: e.id }))
                      .children(e.label);
                  }),
                ),
            ),
          ),
        ),
    });

    return h.section
      .attr('aria-label', 'Model picker')
      .class(css(blockChrome.card, web.cardBody), h.props.className)
      .children(
        h.div
          .class(css(web.topRow))
          .children(
            h.h2.class(css(blockChrome.title)).children('Model for the clinic assistant'),
            picker,
          ),
        h.p.class(css(web.blurb)).children(`${mdl.name} from ${mdl.maker}. ${mdl.blurb}`),
        h.dl.class(css(web.statsGrid)).children(
          stats.map((s, i) =>
            h.div
              .key(s.key)
              .class(css(web.statCell, i < stats.length - 1 && web.statRule))
              .children(
                h.dt.class(css(web.statLabel)).children(s.label),
                h.dd
                  .class(css(web.statValue))
                  .children(RollingNumber(h, { key: `${s.key}-value`, text: s.value })),
                h.dd.class(css(web.statSub)).children(s.sub),
              ),
          ),
        ),
        h.p
          .class(css(blockChrome.mutedSmall))
          .children('Prices are samples for this demo, not quotes.'),
        h.p.attr('role', 'status').class(css(blockChromeWeb.srOnly)).children(announcement),
      );
  },
});

/**
 * Model picker: pick the model and effort the assistant uses, and compare its
 * context size and sample prices.
 */
export function BlockModelPicker<M>(h: Html.H<M>, options: BlockModelPickerOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
