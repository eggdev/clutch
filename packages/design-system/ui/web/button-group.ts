import { joinedEdges } from '@repo/design-system/ui/button-group-parts';
import type { ButtonGroupOptions, SurfacePartOptions } from '@repo/design-system/ui/options';
import { buttonGroup } from '@repo/design-system/ui/styles/button-group';
import * as stylex from '@stylexjs/stylex';
import { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';

export function ButtonGroup<M>(h: Html.H<M>, options: ButtonGroupOptions = {}) {
  const vertical = options.orientation === 'vertical';
  const attached = options.attached ?? true;
  const root = h.div
    .attr('role', 'group')
    .class(
      stylex.props(
        buttonGroup.frame,
        vertical ? buttonGroup.vertical : buttonGroup.horizontal,
        attached ? buttonGroup.attached : buttonGroup.detached,
      ).className,
      options.className,
    );
  if (!attached) {
    return root;
  }
  return root.forward((group) => {
    const element = View.build(group, []);
    const count = element.children.filter((child) => child._tag !== 'Text').length;
    let index = 0;
    return {
      ...element,
      children: element.children.map((child) => {
        if (child._tag === 'Text') {
          return child;
        }
        const { first, last, overlap } = joinedEdges(vertical, index++, count);
        if (child._tag !== 'Element') {
          return child;
        }
        const corners = stylex.props(
          buttonGroup.joined,
          buttonGroup.square,
          first && buttonGroup[first],
          last && buttonGroup[last],
          overlap && buttonGroup[overlap],
        );
        return {
          ...child,
          attrs: {
            ...child.attrs,
            class: [child.attrs['class'], corners.className].filter(Boolean).join(' '),
          },
        };
      }),
    };
  });
}
export function ButtonGroupItem<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.div.class(stylex.props(buttonGroup.item).className, options.className);
}
