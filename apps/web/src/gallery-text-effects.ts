import { randomCode } from '@repo/design-system/ui/scramble-text-state';
import { color, radius, space } from '@repo/design-system/ui/tokens.stylex';
import { Button } from '@repo/design-system/ui/web/button';
import { ScrambleText } from '@repo/design-system/ui/web/scramble-text';
import { ShimmeringText } from '@repo/design-system/ui/web/shimmering-text';
import { TextFlip } from '@repo/design-system/ui/web/text-flip';
import * as stylex from '@stylexjs/stylex';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';

const styles = stylex.create({
  card: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 344,
    maxWidth: '100%',
    minHeight: 'calc(var(--spacing) * 40)',
    paddingBlock: space[6],
    paddingInline: space[4],
    borderRadius: radius.surface,
    backgroundColor: color.surface,
    color: color.fg,
  },
  row: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[2],
  },
});

const Message = UiSchema.TaggedEnum({ Regenerated: {} });

/** The invite code the scramble demo starts on, as the Linear showcase has it. */
export const initialCode = '7K4F2Q9M-X8NV';

const ScrambleDemo = Html.component({
  name: 'ScrambleTextDemo',
  model: Schema.Struct({ code: Schema.String }),
  message: Message,
}).make({
  init: () => ({ code: initialCode }),
  update: { Regenerated: ($) => $.evolve({ code: randomCode() }) },
  view: (h, model) =>
    h.div.class(stylex.props(styles.card).className).children(
      h.div.class(stylex.props(styles.row).className).children(
        h.div.children('invite/', ScrambleText(h, { key: 'code', text: model.code })),
        Button(h, {
          variant: 'outline',
          size: 'sm',
          label: 'Regenerate',
          onPress: Message.Regenerated(),
        }),
      ),
    ),
});

export function galleryTextEffects<M>(h: Html.H<M>) {
  return {
    'scramble-text': () => ScrambleDemo(h, {}),
    'shimmering-text': () =>
      h.div
        .class(stylex.props(styles.card).className)
        .children(ShimmeringText(h, { key: 'shimmer', text: 'Shimmering Text' })),
    'text-flip': () =>
      h.div.class(stylex.props(styles.card).className).children(
        TextFlip(h, {
          key: 'flip',
          prefix: 'I am a',
          words: ['Designer', 'Creator', 'Builder', 'Developer'],
        }),
      ),
  };
}
