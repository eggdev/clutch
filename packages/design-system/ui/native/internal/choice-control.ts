import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { choiceSpec, choiceState, ChoiceMessage } from '@repo/design-system/ui/choice-state';

export const ChoiceControl = Native.component(choiceSpec).make({
  ...choiceState,
  parts: (p, model) => ({
    values: p.props.value ?? model.values,
    button: p.part('view', (view, value: string, disabled: boolean) =>
      Pressable({ view }, { props: { disabled }, onPress: ChoiceMessage.Pick({ item: value }) })
        .prop('accessible', true)
        .prop('accessibilityRole', p.props.mode === 'multiple' ? 'button' : 'radio')
        .prop('focusable', !disabled),
    ),
  }),
});
export type ChoiceView<M> = ReturnType<Native.H<M>['view']['attr']>;
export type ChoiceText<M> = ReturnType<Native.H<M>['text']['attr']>;
