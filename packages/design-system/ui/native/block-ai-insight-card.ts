import * as Native from '@effect/ui-native/Native';
import { toneColors } from '@repo/design-system/ui/agent-kit';
import {
  CHANGE,
  DRIVERS,
  FOLLOW_UPS,
  SEGMENTS,
  TOTAL,
  WIDEST,
  driverColor,
  shown,
  signed,
  wordsOf,
} from '@repo/design-system/ui/block-ai-insight-card-data';
import type { BlockAiInsightCardOptions } from '@repo/design-system/ui/block-ai-insight-card-options';
import {
  InsightMessage as Message,
  insightSpec,
  insightState,
  insightView,
} from '@repo/design-system/ui/block-ai-insight-card-state';
import type { InsightModel } from '@repo/design-system/ui/block-ai-insight-card-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { caret, textButton } from '@repo/design-system/ui/native/internal/agent-kit';
import { chart } from '@repo/design-system/ui/native/internal/block-ai-insight-card-chart';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { agentKit } from '@repo/design-system/ui/native/styles/agent-kit';
import { blockAiInsightCard as blockAiInsightCardStyles } from '@repo/design-system/ui/native/styles/block-ai-insight-card';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ArrowUp, RotateCcw, Sparkles, Square } from 'lucide';

type H = ThemedH<typeof Message.Type>;
type View = ReturnType<typeof insightView>;

const textOf = (s: { readonly view: object; readonly text: object }) => ({ ...s.view, ...s.text });

const legend = (h: H) => {
  const s = blockAiInsightCardStyles(h.reads.theme);
  const past = nativeColor(`${h.reads.theme.fgMuted}d9`);
  return h.view
    .prop('accessibilityElementsHidden', true)
    .style(s.legend.view)
    .children(
      h.view
        .style(s.legendItem.view)
        .children(
          h.view.style({ ...s.swatch.view, borderColor: nativeColor(toneColors.blue.solid) }),
          h.text.style(s.legend.text).children('This week'),
        ),
      h.view
        .style(s.legendItem.view)
        .children(
          h.view.style({ ...s.swatchDashed.view, borderColor: past }),
          h.text.style(s.legend.text).children('Last week'),
        ),
    );
};

const action = (h: H, v: View) => {
  if (v.streaming) {
    return textButton(h, {
      label: 'Stop explaining',
      text: 'Stop',
      variant: 'primary',
      icon: Square,
      iconColor: h.reads.theme.onAccent,
      onPress: Message.Stopped(),
    }).key('act');
  }
  return v.open
    ? textButton(h, {
        label: 'Hide the explanation',
        text: 'Hide',
        variant: 'outline',
        icon: Sparkles,
        onPress: Message.Hidden(),
      }).key('act')
    : textButton(h, {
        label: 'Explain why booked visits moved',
        text: 'Explain',
        variant: 'primary',
        icon: Sparkles,
        iconColor: h.reads.theme.onAccent,
        onPress: Message.Explained(),
      }).key('act');
};

const driver = (h: H, i: number, tick: number, v: View) => {
  const s = blockAiInsightCardStyles(h.reads.theme);
  const d = DRIVERS[i];
  if (d === undefined) {
    return null;
  }
  const titleAt = 1 + i * 2;
  const started = wordsOf(tick, titleAt) > 0;
  const done = v.done(i);
  return h.view
    .key(`driver-${i}`)
    .style({ ...s.driver.view, opacity: started ? 1 : 0 })
    .children(
      h.view
        .prop('accessibilityElementsHidden', true)
        .style({
          ...s.number.view,
          ...(done ? { backgroundColor: nativeColor(driverColor(d)) } : {}),
        })
        .children(
          h.text
            .style({ ...s.number.text, ...(done ? s.numberDone.text : {}) })
            .children(String(i + 1)),
        ),
      h.view.style(s.driverBody.view).children(
        h.view.style(s.driverRow.view).children(
          h.view
            .style(s.driverText.view)
            .children(
              h.text.style(textOf(s.driverTitle)).children(shown(tick, titleAt)),
              h.text.style(textOf(s.driverDetail)).children(shown(tick, 2 + i * 2)),
            ),
          h.text
            .prop('accessibilityLabel', `${signed(d.value)} visits`)
            .style({
              ...s.driverValue.text,
              opacity: done ? 1 : 0,
              color: nativeColor(d.value < 0 ? toneColors.orange.solid : toneColors.green.solid),
            })
            .children(signed(d.value)),
        ),
        h.view
          .prop('accessibilityElementsHidden', true)
          .style({ ...s.bar.view, backgroundColor: h.reads.theme.press })
          .children(
            h.view.style({
              ...s.barFill.view,
              backgroundColor: nativeColor(driverColor(d)),
              width: done ? `${(Math.abs(d.value) / WIDEST) * 100}%` : '0%',
            }),
          ),
      ),
    );
};

const explanation = (h: H, v: View, model: InsightModel) => {
  const s = blockAiInsightCardStyles(h.reads.theme);
  return h.view
    .key('explanation')
    .style(s.explanation.view)
    .children(
      h.view
        .style(s.lead.view)
        .children(
          icon(h, { icon: Sparkles, size: 16, color: h.reads.theme.accent }),
          h.text
            .style(textOf(s.summary))
            .children(
              shown(model.tick, 0),
              v.streaming && wordsOf(model.tick, 0) < (SEGMENTS[0]?.length ?? 0) ? caret(h) : '',
            ),
        ),
      h.view
        .style(s.movers.view)
        .children(
          h.text.style(textOf(s.moversLabel)).children('What moved it'),
          h.view.style(s.drivers.view).children(DRIVERS.map((_, i) => driver(h, i, model.tick, v))),
        ),
      h.view.style(s.asks.view).children(
        FOLLOW_UPS.map((f, i) =>
          textButton(h, {
            label: f.q,
            variant: 'outline',
            disabled: !v.askable,
            onPress: Message.Asked({ index: i }),
          }).key(`follow-${i}`),
        ),
        textButton(h, {
          label: 'Retry the explanation',
          text: 'Retry',
          variant: 'ghost',
          icon: RotateCcw,
          iconColor: h.reads.theme.fgMuted,
          disabled: v.streaming,
          onPress: Message.Explained(),
        }).key('retry'),
      ),
      model.follow >= 0 &&
        h.text
          .key(`answer-${model.follow}`)
          .prop('accessibilityLiveRegion', 'polite')
          .style(textOf(s.answer))
          .children(v.followText, model.followOn ? caret(h) : ''),
    );
};

const Control = Native.component({ ...insightSpec, reads: nativeThemeReads }).make({
  ...insightState,
  view: (h, model) => {
    const s = blockAiInsightCardStyles(h.reads.theme);
    const kit = agentKit(h.reads.theme);
    const v = insightView(model);
    return h.view
      .prop('accessibilityLabel', 'Booked visits this week')
      .style(kit.surface.view)
      .children(
        h.view.style(s.top.view).children(
          h.view.style(s.headRow.view).children(
            h.view.style({ flexShrink: 1 }).children(
              h.text.style(textOf(s.label)).children('Booked visits this week'),
              h.view.style(s.figures.view).children(
                h.text
                  .style(textOf(s.total))
                  .children(new Intl.NumberFormat('en-US').format(TOTAL)),
                h.view
                  .prop('accessibilityLabel', `Up ${CHANGE.toFixed(1)}%`)
                  .style(s.change.view)
                  .children(
                    icon(h, {
                      icon: ArrowUp,
                      size: 14,
                      color: nativeColor(toneColors.green.solid),
                    }),
                    h.text
                      .style({ ...s.change.text, color: nativeColor(toneColors.green.solid) })
                      .children(`${CHANGE.toFixed(1)}%`),
                  ),
                h.text.style(textOf(s.note)).children('on last week'),
              ),
            ),
            action(h, v),
          ),
          chart(h, v, model),
          legend(h),
        ),
        h.text
          .prop('accessibilityLiveRegion', 'polite')
          .style({ position: 'absolute', width: 1, height: 1, opacity: 0 })
          .children(v.status),
        v.open && explanation(h, v, model),
      );
  },
});

/**
 * An explained figure: a headline number and a two-week chart, and a button
 * that asks why the number moved. The explanation is canned sample text that
 * arrives one word at a time on a beat the model asks for only while a reply
 * is coming; Stop ends the beat at once. Each reason fills in with its bar as
 * its words arrive, and three follow-up questions have answers of their own.
 * A finger on the chart reads a day, and the chart answers the screen reader's
 * increment and decrement.
 */
export function blockAiInsightCard<M>(h: ThemedH<M>, options: BlockAiInsightCardOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.className === undefined ? {} : { className: options.className }),
      ...(options.wordMs === undefined ? {} : { wordMs: options.wordMs }),
      reducedMotion: options.reducedMotion ?? h.reads.theme.reducedMotion,
    },
  });
}
