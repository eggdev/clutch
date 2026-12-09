import { app } from '@repo/design-system/fixtures/agent-apps';
import { beatSubscription } from '@repo/design-system/ui/agent-kit';
import {
  ALLOW_BEATS,
  INSTALL_BEATS,
  agentOf,
  previewTotal,
  whereName,
} from '@repo/design-system/ui/block-agent-gallery-data';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import type { Component } from 'effect/ui';

export const GalleryMessage = UiSchema.TaggedEnum({
  Beat: {},
  Tab: { value: Schema.String },
  Query: { value: Schema.String },
  ClearFilters: {},
  Preview: { id: Schema.Number },
  Close: {},
  Install: { id: Schema.Number },
  Where: { value: Schema.String },
  Next: {},
  FlowBack: {},
  Allow: { app: Schema.String },
  DoInstall: {},
  Remove: { id: Schema.Number },
});

const PreviewSchema = Schema.Struct({ id: Schema.Number, beats: Schema.Number });
const FlowSchema = Schema.Struct({
  id: Schema.Number,
  step: Schema.Literals(['where', 'allow', 'installing']),
  where: Schema.String,
  allowed: Schema.Array(Schema.String),
  /** The app being allowed right now, or an empty string. */
  allowing: Schema.String,
  beats: Schema.Number,
});

export type Preview = typeof PreviewSchema.Type;
export type Flow = typeof FlowSchema.Type;

export const gallerySpec = {
  name: 'DesignSystemAgentGallery',
  props: Schema.Struct({ beatMs: Schema.Number, className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    tab: Schema.String,
    query: Schema.String,
    preview: Schema.NullOr(PreviewSchema),
    flow: Schema.NullOr(FlowSchema),
    /** Where each installed agent is, by agent id. */
    installed: Schema.Record(Schema.String, Schema.String),
    run: Schema.Number,
    /** Beats since the app opened: the subscription restarts at each one. */
    beat: Schema.Number,
    /** Focus moves to `focusTarget` each time `focusSeq` changes. */
    focusSeq: Schema.Number,
    focusTarget: Schema.String,
    note: Schema.String,
  }),
  message: GalleryMessage,
} as const;

export type GalleryModel = typeof gallerySpec.model.Type;
type Model = GalleryModel;
type Update = Component.Update<
  Model,
  typeof GalleryMessage.Type,
  never,
  typeof gallerySpec.props.Type
>;
type Msgs = typeof GalleryMessage.Type;

const previewBeat = (model: Model) => {
  const { preview } = model;
  const agent = preview === null ? undefined : agentOf(preview.id);
  if (preview === null || agent === undefined || preview.beats >= previewTotal(agent)) {
    return { preview, note: '' };
  }
  const next = { ...preview, beats: preview.beats + 1 };
  return {
    preview: next,
    note: next.beats === previewTotal(agent) ? `Sample run of ${agent.name} finished.` : '',
  };
};

const flowBeat = (model: Model) => {
  const { flow } = model;
  if (flow === null) {
    return { flow, installed: model.installed, note: '' };
  }
  const beats = flow.beats + 1;
  if (flow.step === 'allow' && flow.allowing !== '') {
    const next =
      beats >= ALLOW_BEATS
        ? { ...flow, allowed: [...flow.allowed, flow.allowing], allowing: '', beats: 0 }
        : { ...flow, beats };
    return { flow: next, installed: model.installed, note: '' };
  }
  if (flow.step !== 'installing') {
    return { flow, installed: model.installed, note: '' };
  }
  if (beats < INSTALL_BEATS) {
    return { flow: { ...flow, beats }, installed: model.installed, note: '' };
  }
  return {
    flow: null,
    installed: { ...model.installed, [String(flow.id)]: flow.where },
    note: `${agentOf(flow.id)?.name ?? 'Agent'} is installed in ${whereName(flow.where)}.`,
  };
};

const beat = ($: Update) => {
  const { model } = $;
  const p = previewBeat(model);
  const f = flowBeat(model);
  const note = f.note === '' ? p.note : f.note;
  return $.evolve({
    preview: p.preview,
    flow: f.flow,
    installed: f.installed,
    beat: model.beat + 1,
    ...(note === '' ? {} : { note }),
  });
};

const refocus = (model: Model, target: string) => ({
  focusSeq: model.focusSeq + 1,
  focusTarget: target,
});

const close = ($: Update) => {
  const { model } = $;
  const id = model.preview?.id ?? model.flow?.id;
  if (id === undefined) {
    return model;
  }
  const from = model.preview === null ? 'install' : 'preview';
  return $.evolve({
    preview: null,
    flow: null,
    ...refocus(model, `${from}-${id}`),
    note: 'Closed.',
  });
};

const step = ($: Update, m: Extract<Msgs, { _tag: 'Next' | 'FlowBack' | 'Where' }>) => {
  const { model } = $;
  const { flow } = model;
  if (flow === null) {
    return model;
  }
  switch (m._tag) {
    case 'Where': {
      return $.evolve({ flow: { ...flow, where: m.value } });
    }
    case 'Next': {
      return $.evolve({
        flow: { ...flow, step: 'allow' },
        ...refocus(model, 'panel'),
        note: 'Choose which apps to allow.',
      });
    }
    case 'FlowBack': {
      return flow.step === 'installing'
        ? model
        : $.evolve({
            flow: { ...flow, step: 'where', allowing: '', beats: 0 },
            ...refocus(model, 'panel'),
          });
    }
  }
};

const allow = ($: Update, id: string) => {
  const { model } = $;
  const f = model.flow;
  if (f === null || f.step !== 'allow' || f.allowing !== '' || f.allowed.includes(id)) {
    return model;
  }
  return $.evolve({
    flow: { ...f, allowing: id, beats: 0 },
    run: model.run + 1,
    note: `Allowing ${app(id).name}.`,
  });
};

const doInstall = ($: Update) => {
  const { model } = $;
  const f = model.flow;
  const a = f === null ? undefined : agentOf(f.id);
  if (f === null || a === undefined || f.step !== 'allow' || f.allowing !== '') {
    return model;
  }
  if (a.apps.some((x) => !f.allowed.includes(x))) {
    return model;
  }
  return $.evolve({
    flow: { ...f, step: 'installing', beats: 0 },
    run: model.run + 1,
    note: `Installing ${a.name}.`,
  });
};

const remove = ($: Update, id: number) => {
  const { [String(id)]: _gone, ...rest } = $.model.installed;
  return $.evolve({ installed: rest, note: `${agentOf(id)?.name ?? 'Agent'} removed.` });
};

export const galleryState = {
  init: (): Model => ({
    tab: 'all',
    query: '',
    preview: null,
    flow: null,
    installed: {},
    run: 0,
    beat: 0,
    focusSeq: 0,
    focusTarget: '',
    note: '',
  }),
  update: ($: Update, m: Msgs) => {
    const { model } = $;
    switch (m._tag) {
      case 'Beat': {
        return beat($);
      }
      case 'Tab': {
        return $.evolve({ tab: m.value });
      }
      case 'Query': {
        return $.evolve({ query: m.value });
      }
      case 'ClearFilters': {
        return $.evolve({ tab: 'all', query: '' });
      }
      case 'Preview': {
        return $.evolve({
          preview: { id: m.id, beats: 0 },
          flow: null,
          run: model.run + 1,
          ...refocus(model, 'panel'),
          note: 'Sample run started.',
        });
      }
      case 'Close': {
        return close($);
      }
      case 'Install': {
        return $.evolve({
          preview: null,
          flow: { id: m.id, step: 'where', where: 'all', allowed: [], allowing: '', beats: 0 },
          ...refocus(model, 'panel'),
          note: 'Choose where to install.',
        });
      }
      case 'Where':
      case 'Next':
      case 'FlowBack': {
        return step($, m);
      }
      case 'Allow': {
        return allow($, m.app);
      }
      case 'DoInstall': {
        return doInstall($);
      }
      case 'Remove': {
        return remove($, m.id);
      }
    }
  },
  /** One beat at a time while a sample run, an Allow or an install is pending; Back, Cancel or Escape ends it at once. */
  subscriptions: ({
    model,
    props,
  }: {
    readonly model: Model;
    readonly props: { readonly beatMs: number };
  }) => {
    const agent = model.preview === null ? undefined : agentOf(model.preview.id);
    const previewing =
      model.preview !== null && agent !== undefined && model.preview.beats < previewTotal(agent);
    const flowing =
      model.flow !== null && (model.flow.allowing !== '' || model.flow.step === 'installing');
    return [
      beatSubscription(
        'agent-gallery-beat',
        previewing || flowing,
        [model.run, model.beat],
        props.beatMs,
        GalleryMessage.Beat(),
      ),
    ];
  },
};
