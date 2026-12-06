import { galleryNames, hasGallerySample } from '@repo/application/ui/gallery';
import { AspectRatio } from '@repo/design-system/ui/web/aspect-ratio';
import { Button } from '@repo/design-system/ui/web/button';
import { Separator } from '@repo/design-system/ui/web/separator';
import { SidebarGroupLabel } from '@repo/design-system/ui/web/sidebar';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

import { gallerySamples } from '@/src/gallery-samples';

const styles = stylex.create({
  sampleStage: { width: 960, maxWidth: '100%' },
  aspectRow: { display: 'flex', width: 480, maxWidth: '100%', alignItems: 'flex-start', gap: 24 },
  wide: { width: 280 },
  square: { width: 140 },
  sample: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
    backgroundColor: 'var(--press)',
    color: 'var(--fg-muted)',
    fontSize: 14,
    lineHeight: '20px',
  },
  separatorDemo: { width: 400, maxWidth: '100%', fontSize: 14, lineHeight: '20px' },
  column: { display: 'flex', flexDirection: 'column', gap: 4 },
  title: { fontWeight: 500 },
  description: { color: 'var(--fg-muted)' },
  divider: { marginBlock: 16 },
  links: { display: 'flex', height: 20, alignItems: 'center', gap: 16 },
  stage: { minHeight: '100svh', padding: 40, backgroundColor: 'var(--bg)', color: 'var(--fg)' },
  index: {
    columnCount: { default: 1, '@media (min-width: 640px)': 3 },
    columnGap: 32,
    paddingInlineStart: 0,
    listStyleType: 'none',
    fontSize: 14,
    lineHeight: '24px',
  },
  indexItem: { breakInside: 'avoid' },
  indexLink: {
    color: 'var(--fg)',
    textDecoration: { default: 'none', ':hover': { '@media (hover: hover)': 'underline' } },
  },
});

/** The sample dimensions and content match the incoming gallery for pixel comparisons. */
function aspectRatio<M>(h: Html.H<M>) {
  return h.div.class(stylex.props(styles.aspectRow).className).children(
    h.div.class(stylex.props(styles.wide).className).children(
      AspectRatio(h, {
        ratio: 16 / 9,
        className: stylex.props(styles.sample).className,
      }).children('16:9'),
    ),
    h.div
      .class(stylex.props(styles.square).className)
      .children(
        AspectRatio(h, { className: stylex.props(styles.sample).className }).children('1:1'),
      ),
  );
}

function separator<M>(h: Html.H<M>) {
  return h.div
    .class(stylex.props(styles.separatorDemo).className)
    .children(
      h.div
        .class(stylex.props(styles.column).className)
        .children(
          h.div.class(stylex.props(styles.title).className).children('Effect UI'),
          h.div
            .class(stylex.props(styles.description).className)
            .children('Components for the web, without React.'),
        ),
      Separator(h, { className: stylex.props(styles.divider).className }),
      h.div
        .class(stylex.props(styles.links).className)
        .children(
          h.span('Blog'),
          Separator(h, { orientation: 'vertical' }).key('v1'),
          h.span('Docs'),
          Separator(h, { orientation: 'vertical' }).key('v2'),
          h.span('Source'),
        ),
      Separator(h, { decorative: false, className: stylex.props(styles.divider).className }),
    );
}

const LinkMessage = UiSchema.TaggedEnum({ Pressed: {} });
const LinkSample = Html.component({
  name: 'LinkButtonSample',
  model: Schema.Number,
  message: LinkMessage,
}).make({
  init: () => 0,
  update: { Pressed: ($) => $.model + 1 },
  view: (h, count) =>
    h.div.children(
      Button(h, { label: 'link sm', variant: 'link', small: true, onPress: LinkMessage.Pressed() }),
      count > 0 && h.output(String(count)),
    ),
});
function linkButton<M>(h: Html.H<M>) {
  return LinkSample(h, {});
}
function sidebarLabel<M>(h: Html.H<M>) {
  return SidebarGroupLabel(h).children('Workspace');
}

const SampleMessage = UiSchema.TaggedEnum({ Pressed: {}, Changed: { value: Schema.Boolean } });
const SamplePage = Html.component({
  name: 'ComponentGallerySample',
  props: Schema.Struct({ name: Schema.String }),
  model: Schema.Struct({ pressed: Schema.Boolean }),
  message: SampleMessage,
}).make({
  init: () => ({ pressed: false }),
  update: { Pressed: ($) => $.model, Changed: ($, { value }) => $.evolve({ pressed: value }) },
  view: (h, { pressed }) => {
    const samples = gallerySamples(h, SampleMessage.Pressed(), pressed, (value) =>
      SampleMessage.Changed({ value }),
    );
    const { name } = h.props;
    return hasGallerySample(samples, name) ? samples[name]() : h.p('Demo not found');
  },
});
const demos = {
  'aspect-ratio': aspectRatio,
  'button-link': linkButton,
  separator,
  'sidebar-group-label': sidebarLabel,
};
const hasDemo = (name: string): name is keyof typeof demos => Object.hasOwn(demos, name);

function gallery<M>(h: Html.H<M>, name?: string) {
  const demo = name && hasDemo(name) ? demos[name] : undefined;
  return h.main.class(stylex.props(styles.stage).className).children(
    name === undefined
      ? h.div.children(
          h.h1('Design system gallery'),
          h.ul.class(stylex.props(styles.index).className).children(
            galleryNames
              .toSorted((a, b) => a.localeCompare(b))
              .map((key) =>
                h.li
                  .key(key)
                  .class(stylex.props(styles.indexItem).className)
                  .children(
                    h.a
                      .attr('href', `/gallery/${key}`)
                      .class(stylex.props(styles.indexLink).className)
                      .children(key),
                  ),
              ),
          ),
        )
      : h.div
          .attr('id', 'stage')
          .class(stylex.props(styles.sampleStage).className)
          .children(demo ? demo(h) : SamplePage(h, { key: name, props: { name } })),
  );
}

export const Gallery = Html.component({
  name: 'ComponentGallery',
  props: Schema.Struct({ name: Schema.optional(Schema.String) }),
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => gallery(h, h.props.name),
});
