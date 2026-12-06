import * as Native from '@effect/ui-native/Native';
import { Button } from '@repo/design-system/ui/native/button';
import { streamingText } from '@repo/design-system/ui/native/styles/streaming-text';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { StreamingTextOptions } from '@repo/design-system/ui/streaming-text-options';
import {
  DEFAULT_FOLLOW_UPS,
  DEFAULT_SOURCES,
  DEFAULT_TEXT,
  initialTextModel,
  nextWordCount,
  plainText,
  sourceLabel,
  StreamingTextEvents,
  StreamingTextMessage,
  StreamingTextModel,
  StreamingTextProps,
  textDone,
  textReduce,
  textStatus,
  textSubscriptions,
  visibleWords,
  wordsOf,
  writeText,
} from '@repo/design-system/ui/streaming-text-state';

const Control = Native.component({
  name: 'StreamingText',
  props: StreamingTextProps,
  model: StreamingTextModel,
  message: StreamingTextMessage,
  events: StreamingTextEvents,
  reads: nativeThemeReads,
}).make({
  init: ($) => initialTextModel($.props),
  update: {
    Ticked: ($, { from }) =>
      from === $.model.count
        ? $.evolve({ count: nextWordCount($.model.count, wordsOf($.props).length) })
        : $.model,
    Replayed: ($) => $.evolve(textReduce($.model, $.props, 'Replayed')),
    PauseToggled: ($) => $.evolve(textReduce($.model, $.props, 'PauseToggled')),
    Stepped: ($) => $.evolve(textReduce($.model, $.props, 'Stepped')),
    SourcesToggled: ($) => $.evolve({ sourcesOpen: !$.model.sourcesOpen }),
    FollowedUp: ($, { item }) => $.emit(StreamingTextEvents.FollowUp({ item })),
    CopyPressed: ($) =>
      $.emit(StreamingTextEvents.Copied()).run(
        writeText.make({ value: plainText(wordsOf($.props)), writeText: $.props.writeText }),
      ),
    CopySucceeded: ($) => $.evolve({ copied: true, generation: $.model.generation + 1 }),
    CopyFailed: ($) => $.model,
    CopyReset: ($, { generation }) =>
      generation === $.model.generation ? $.evolve({ copied: false }) : $.model,
  },
  subscriptions: ({ model, props }) => textSubscriptions(model, props),
  view: (h, model) => {
    const s = streamingText(h.reads.theme);
    const { reducedMotion, citeAfterWord, sources, followUps } = h.props;
    const words = wordsOf(h.props);
    const shown = visibleWords(model, h.props);
    const done = textDone(model, h.props);
    const control = (label: string, onPress: typeof StreamingTextMessage.Type) =>
      Button(h, { label, variant: 'ghost', size: 'sm', onPress });
    const root = h.view.prop('accessibilityLabel', 'Streaming answer').style(s.root.view);
    return (
      h.props.className === undefined ? root : root.prop('className', h.props.className)
    ).children(
      h.view
        .style(s.header.view)
        .children(
          h.text
            .prop('accessibilityLiveRegion', 'polite')
            .style(s.status.text)
            .children(textStatus(model, h.props)),
          h.view
            .style(s.controls.view)
            .children(
              reducedMotion ? null : control('Replay', StreamingTextMessage.Replayed()),
              reducedMotion
                ? null
                : control(model.paused ? 'Resume' : 'Pause', StreamingTextMessage.PauseToggled()),
              reducedMotion ? null : control('Step', StreamingTextMessage.Stepped()),
            ),
        ),
      h.view.style(s.answer.view).children(
        words.slice(0, shown).map((word, index) =>
          h.text
            .key(`word-${index}`)
            .style({
              ...s.word.text,
              ...(word.kind === 'bold' && s.bold.text),
              ...(word.kind === 'code' && { ...s.code.text, ...s.code.view }),
            })
            .children(word.text),
        ),
        citeAfterWord > 0 && shown >= citeAfterWord && sources.length > 0
          ? h.text
              .prop('accessibilityLabel', `Source: ${sources[0]?.name ?? ''}`)
              .style({ ...s.cite.text, ...s.cite.view })
              .children('1')
          : null,
        done
          ? null
          : h.view
              .prop('accessibilityElementsHidden', true)
              .prop('testID', 'streaming-cursor')
              .style(s.cursor.view),
      ),
      done
        ? h.view
            .style(s.actions.view)
            .children(
              control(model.copied ? 'Copied' : 'Copy', StreamingTextMessage.CopyPressed()),
              control('Regenerate', StreamingTextMessage.Replayed()),
              control(
                sourceLabel(h.props.totalSources),
                StreamingTextMessage.SourcesToggled(),
              ).prop('accessibilityState', { expanded: model.sourcesOpen }),
            )
        : null,
      done && model.sourcesOpen
        ? h.view.style(s.section.view).children(
            h.view.style(s.chips.view).children(
              sources.map((source) =>
                h.view
                  .key(source.host)
                  .style(s.source.view)
                  .children(
                    h.view
                      .style(s.mark.view)
                      .children(h.text.style(s.mark.text).children(source.name.charAt(0))),
                    h.text.style(s.sourceName.text).children(source.name),
                    h.text.style(s.sourceHost.text).children(source.host),
                  ),
              ),
            ),
          )
        : null,
      done && followUps.length > 0
        ? h.view
            .style(s.section.view)
            .children(
              h.text.style(s.sectionLabel.text).children('Follow-ups'),
              h.view
                .style(s.chips.view)
                .children(
                  followUps.map((item) =>
                    control(item, StreamingTextMessage.FollowedUp({ item })).key(item),
                  ),
                ),
            )
        : null,
    );
  },
});

export const StreamingText = <M>(h: ThemedH<M>, options: StreamingTextOptions<M> = {}) =>
  Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      text: options.text ?? DEFAULT_TEXT,
      sources: options.sources ?? DEFAULT_SOURCES,
      totalSources: options.totalSources ?? options.sources?.length ?? 10,
      followUps: options.followUps ?? DEFAULT_FOLLOW_UPS,
      citeAfterWord: options.citeAfterWord ?? 19,
      wordMs: options.wordMs ?? 80,
      holdMs: options.holdMs ?? 3400,
      loop: options.loop ?? true,
      autoplay: options.autoplay ?? true,
      reducedMotion: options.reducedMotion ?? false,
      ...(options.writeText === undefined ? {} : { writeText: options.writeText }),
      ...(options.className === undefined ? {} : { className: options.className }),
    },
    onEmit: {
      FollowUp: ({ item }) => options.onFollowUp?.(item),
      Copied: () => options.onCopy?.(),
    },
  });
