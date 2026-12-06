import * as Native from '@effect/ui-native/Native';
import { galleryNames, hasGallerySample } from '@repo/application/ui/gallery';
import { AppRoute } from '@repo/application/ui/routes';
import { AspectRatio } from '@repo/design-system/ui/native/aspect-ratio';
import { Button } from '@repo/design-system/ui/native/button';
import { Heading } from '@repo/design-system/ui/native/heading';
import { Screen } from '@repo/design-system/ui/native/screen';
import { Separator } from '@repo/design-system/ui/native/separator';
import { SidebarGroupLabel } from '@repo/design-system/ui/native/sidebar';
import { Text } from '@repo/design-system/ui/native/text';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Effect, Schema } from 'effect';
import { Command, Component, Router, UiSchema } from 'effect/ui';

import { gallerySamples } from '@/src/gallery-samples';

export class OpenGallery extends Command.Service<OpenGallery>()('gallery/Open', {
  args: { name: Schema.optional(Schema.String) },
}) {
  static readonly layer = this.toLayer(
    Router.Router.pipe(
      Effect.map(
        (router) =>
          ({ name }) =>
            router.push(
              name === undefined ? AppRoute.Gallery() : AppRoute.GalleryDemo({ params: { name } }),
            ),
      ),
    ),
  );
}

const Message = UiSchema.TaggedEnum({
  Open: { name: Schema.String },
  Pressed: {},
  Changed: { value: Schema.Boolean },
});

export const Gallery = Native.component({
  name: 'ComponentGallery',
  props: Schema.Struct({ name: Schema.optional(Schema.String) }),
  model: Schema.Struct({ count: Schema.Number, pressed: Schema.Boolean }),
  reads: nativeThemeReads,
  message: Message,
})
  .make({
    init: () => ({ count: 0, pressed: false }),
    update: {
      Changed: ($, { value }) => $.evolve({ pressed: value }),
      Pressed: ($) => $.evolve({ count: $.model.count + 1 }),
      Open: ($, { name }) => $.run(OpenGallery.make({ name })),
    },
    view: (h, { count, pressed }) => {
      const samples = gallerySamples(h, Message.Pressed(), pressed, (value) =>
        Message.Changed({ value }),
      );
      const frame = (ratio: number, label: string) =>
        AspectRatio(h, { ratio })
          .style({
            backgroundColor: h.reads.theme.press,
            alignItems: 'center',
            justifyContent: 'center',
          })
          .children(Text(h).children(label));
      const sample = () => {
        switch (h.props.name) {
          case 'aspect-ratio': {
            return h.view.style({ gap: 24 }).children(frame(16 / 9, '16:9'), frame(1, '1:1'));
          }
          case 'button-link': {
            return h.view.children(
              Button(h, {
                label: 'link sm',
                small: true,
                variant: 'link',
                onPress: Message.Pressed(),
              }),
              count > 0 && Text(h).children(String(count)),
            );
          }
          case 'sidebar-group-label': {
            return SidebarGroupLabel(h).children('Workspace');
          }
          case 'separator': {
            return h.view
              .style({ gap: 16 })
              .children(
                Text(h).children('Effect UI'),
                Separator(h),
                h.view
                  .style({ flexDirection: 'row', height: 20, alignItems: 'center', gap: 16 })
                  .children(
                    Text(h).children('Blog'),
                    Separator(h, { orientation: 'vertical' }).key('v1'),
                    Text(h).children('Docs'),
                    Separator(h, { orientation: 'vertical' }).key('v2'),
                    Text(h).children('Source'),
                  ),
                Separator(h, { decorative: false }),
              );
          }
          case undefined: {
            return h.view.children(
              Heading(h).children('Design system gallery'),
              ...galleryNames.map((name) =>
                Button(h, { label: name, onPress: Message.Open({ name }) }).key(name),
              ),
            );
          }
          default: {
            const { name } = h.props;
            return hasGallerySample(samples, name)
              ? samples[name]()
              : Text(h).children('Demo not found');
          }
        }
      };
      return Screen(h).children(h.scroll.children(sample()));
    },
  })
  .pipe(Component.provide(OpenGallery.layer));
