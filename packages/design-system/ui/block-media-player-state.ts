import {
  MEDIA_START_AT,
  MEDIA_TRACKS,
  clamp,
  mediaTrackAt,
} from '@repo/design-system/ui/block-media-player-data';
import { Schema, Stream } from 'effect';
import { Component, Subscription, UiSchema } from 'effect/ui';

export const BlockMediaPlayerMessage = UiSchema.TaggedEnum({
  Toggled: {},
  Picked: { index: Schema.Number },
  Skipped: { by: Schema.Number },
  Nudged: { by: Schema.Number },
  Seeked: { to: Schema.Number },
  Volumed: { value: Schema.Number },
  Muted: {},
  Tick: {},
  Ended: {},
});

const Message = BlockMediaPlayerMessage;

export const blockMediaPlayerSpec = {
  name: 'BlockMediaPlayer',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    track: Schema.Number,
    position: Schema.Number,
    playing: Schema.Boolean,
    volume: Schema.Number,
    muted: Schema.Boolean,
    seekTo: Schema.Number,
    seekN: Schema.Number,
  }),
  message: Message,
} as const;

const definition = Component.define(blockMediaPlayerSpec);

const blockMediaPlayerStateRaw = {
  init: () => ({
    track: 0,
    position: MEDIA_START_AT,
    playing: false,
    volume: 70,
    muted: false,
    seekTo: MEDIA_START_AT,
    seekN: 0,
  }),
  update: definition.update({
    Toggled: ($) => $.evolve({ playing: !$.model.playing }),
    Picked: ($, { index }) =>
      index === $.model.track
        ? $.evolve({ playing: !$.model.playing })
        : $.evolve({
            track: clamp(index, 0, MEDIA_TRACKS.length - 1),
            position: 0,
            seekTo: 0,
            seekN: $.model.seekN + 1,
            playing: true,
          }),
    Skipped: ($, { by }) => {
      const m = $.model;
      if (by < 0 && m.position > 3) {
        return $.evolve({ position: 0, seekTo: 0, seekN: m.seekN + 1 });
      }
      const next = (m.track + by + MEDIA_TRACKS.length) % MEDIA_TRACKS.length;
      return $.evolve({ track: next, position: 0, seekTo: 0, seekN: m.seekN + 1 });
    },
    Nudged: ($, { by }) => {
      const track = mediaTrackAt($.model.track);
      const to = clamp($.model.position + by, 0, track.seconds);
      return $.evolve({ position: to, seekTo: to, seekN: $.model.seekN + 1 });
    },
    Seeked: ($, { to }) => {
      const track = mediaTrackAt($.model.track);
      const next = clamp(to, 0, track.seconds);
      return $.evolve({ position: next, seekTo: next, seekN: $.model.seekN + 1 });
    },
    Volumed: ($, { value }) => $.evolve({ volume: clamp(value, 0, 100), muted: false }),
    Muted: ($) => $.evolve({ muted: !$.model.muted }),
    Tick: ($) => {
      if (!$.model.playing) {
        return $.model;
      }
      const track = mediaTrackAt($.model.track);
      const nextPos = $.model.position + 1;
      if (nextPos >= track.seconds) {
        return $.evolve({
          track: ($.model.track + 1) % MEDIA_TRACKS.length,
          position: 0,
          seekTo: 0,
          seekN: $.model.seekN + 1,
          playing: true,
        });
      }
      return $.evolve({ position: nextPos });
    },
    Ended: ($) =>
      $.evolve({
        track: ($.model.track + 1) % MEDIA_TRACKS.length,
        position: 0,
        seekTo: 0,
        seekN: $.model.seekN + 1,
        playing: true,
      }),
  }),
  subscriptions: definition.subscriptions(({ model }) => [
    model.playing &&
      Subscription.make('block-media-player-tick', model.track, () =>
        Stream.tick('1000 millis').pipe(Stream.as(Message.Tick())),
      ),
  ]),
};

export type BlockMediaPlayerModel = typeof blockMediaPlayerSpec.model.Type;

type BlockMediaPlayerStateUpdate = Component.Update<
  typeof blockMediaPlayerSpec.model.Type,
  typeof blockMediaPlayerSpec.message.Type,
  never,
  typeof blockMediaPlayerSpec.props.Type
>;

export const blockMediaPlayerState = {
  ...blockMediaPlayerStateRaw,
  update: ($: BlockMediaPlayerStateUpdate, message: typeof blockMediaPlayerSpec.message.Type) =>
    blockMediaPlayerStateRaw.update($, message),
};
