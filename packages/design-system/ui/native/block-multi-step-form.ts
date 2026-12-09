import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { FORM_STEPS, plural } from '@repo/design-system/ui/block-multi-step-form-data';
import type { BlockMultiStepFormOptions } from '@repo/design-system/ui/block-multi-step-form-options';
import {
  BlockMultiStepFormMessage as Message,
  blockMultiStepFormSpec,
  blockMultiStepFormState,
  blockMultiStepFormView,
} from '@repo/design-system/ui/block-multi-step-form-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Button } from '@repo/design-system/ui/native/button';
import { Icon } from '@repo/design-system/ui/native/icon';
import { renderNativeFormStepBody } from '@repo/design-system/ui/native/internal/block-multi-step-form-steps';
import { RollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check, LoaderCircle } from 'lucide';

const Control = Native.component({ ...blockMultiStepFormSpec, reads: nativeThemeReads }).make({
  ...blockMultiStepFormState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const { clinicName, step, last, summaryRows } = blockMultiStepFormView(model);
    const busy = model.creating;

    const bodyText = {
      fontFamily: nativeMetrics.fontFamily,
      fontSize: 14,
      lineHeight: 20,
      color: theme.fg,
    };
    const mutedText = { ...bodyText, color: theme.fgMuted };
    const smallText = {
      fontFamily: nativeMetrics.fontFamily,
      fontSize: 12,
      lineHeight: 16,
      fontWeight: '600' as const,
    };

    const header = h.view
      .style({
        paddingHorizontal: 20,
        paddingVertical: 16,
        gap: 14,
        borderBottomWidth: 1,
        borderColor: theme.line,
      })
      .children(
        h.view
          .style({
            flexDirection: 'row',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            gap: 8,
          })
          .children(
            h.text
              .prop('accessibilityRole', 'header')
              .style(chrome.title.text)
              .children('Set up your clinic'),
            h.text.style(mutedText).children(
              'Step ',
              RollingNumber(h, {
                key: 'step-roll',
                text: String(model.created ? FORM_STEPS.length : model.index + 1),
              }),
              ` of ${FORM_STEPS.length}`,
            ),
          ),
        model.created
          ? undefined
          : h.view
              .prop('accessibilityLabel', 'Clinic setup steps')
              .style({ flexDirection: 'row', alignItems: 'center', gap: 4 })
              .children(
                FORM_STEPS.map((s, i) => {
                  const done = i < model.index;
                  const here = i === model.index;
                  const reached = i <= model.furthest;
                  const isLast = i === FORM_STEPS.length - 1;
                  let circleBorder = theme.line;
                  let circleBg = 'transparent';
                  if (here) {
                    circleBorder = theme.accent;
                    circleBg = theme.accent;
                  } else if (done) {
                    circleBorder = '#4ade80';
                    circleBg = '#4ade80';
                  }
                  return h.view
                    .key(s.id)
                    .style({
                      flex: isLast ? 0 : 1,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 4,
                    })
                    .children(
                      Pressable(h, {
                        onPress: Message.ChangedIndex({ index: i }),
                        props: { disabled: !reached || busy, pressedStyle: { opacity: 0.7 } },
                      })
                        .prop('accessible', true)
                        .prop('accessibilityRole', 'button')
                        .prop('accessibilityLabel', `Step ${i + 1}, ${s.label}`)
                        .prop('accessibilityState', { selected: here, disabled: !reached || busy })
                        .style({
                          width: 26,
                          height: 26,
                          borderRadius: 13,
                          borderWidth: 1,
                          borderColor: circleBorder,
                          backgroundColor: circleBg,
                          alignItems: 'center',
                          justifyContent: 'center',
                        })
                        .children(
                          done
                            ? Icon(h, { icon: Check, size: 14, color: theme.bg, strokeWidth: 3 })
                            : h.text
                                .style({
                                  ...smallText,
                                  color: here ? theme.onAccent : theme.fgMuted,
                                })
                                .children(String(i + 1)),
                        ),
                      isLast
                        ? undefined
                        : h.view.style({
                            flex: 1,
                            height: 2,
                            borderRadius: 1,
                            backgroundColor: done ? '#4ade80' : theme.line,
                          }),
                    );
                }),
              ),
      );

    const finished = h.view
      .key('finished')
      .style({
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingVertical: 36,
        gap: 10,
      })
      .children(
        h.view
          .style({
            width: 56,
            height: 56,
            borderRadius: 28,
            borderWidth: 2,
            borderColor: '#4ade80',
            backgroundColor: '#4ade8026',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 6,
          })
          .children(Icon(h, { icon: Check, size: 28, color: '#4ade80' })),
        h.text
          .style({
            fontFamily: nativeMetrics.fontFamily,
            fontSize: 18,
            fontWeight: '600',
            color: theme.fg,
          })
          .children(`${clinicName} is ready`),
        h.text
          .style({ ...mutedText, textAlign: 'center', marginBottom: 6 })
          .children(
            `${plural(model.rooms, 'room', 'rooms')} and ${plural(model.people, 'practitioner', 'practitioners')} are set up. Next, invite your team.`,
          ),
        Button(h, { variant: 'outline', onPress: Message.Restart() })
          .prop('accessibilityLabel', 'Start again')
          .children('Start again'),
      );

    return h.view
      .key('multi-step-form')
      .prop('accessibilityLabel', 'Set up your clinic')
      .style(chrome.card.view)
      .children(
        header,
        model.created
          ? finished
          : h.view
              .key('body')
              .style({ padding: 20, gap: 18 })
              .children(
                h.view.style({ gap: 4 }).children(
                  h.text
                    .style({
                      fontFamily: nativeMetrics.fontFamily,
                      fontSize: 18,
                      lineHeight: 26,
                      fontWeight: '600',
                      color: theme.fg,
                    })
                    .children(step.title),
                  h.text.style(mutedText).children(step.subtitle),
                ),
                renderNativeFormStepBody(h, model, summaryRows),
                h.view
                  .style({
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    paddingTop: 18,
                    borderTopWidth: 1,
                    borderColor: theme.line,
                  })
                  .children(
                    Button(h, {
                      variant: 'outline',
                      disabled: model.index === 0 || busy,
                      onPress: Message.Back(),
                    })
                      .key('back')
                      .prop('accessibilityLabel', 'Back')
                      .children('Back'),
                    (() => {
                      const actionLabel = last ? `Create ${clinicName}` : 'Continue';
                      const continueLabel = busy ? 'Creating the clinic' : actionLabel;
                      const continueContent = busy
                        ? [
                            Icon(h, { icon: LoaderCircle, size: 16, color: theme.onAccent }),
                            'Creating the clinic',
                          ]
                        : actionLabel;
                      return Button(h, {
                        variant: 'primary',
                        disabled: busy,
                        onPress: Message.Continue(),
                      })
                        .key('continue')
                        .prop('accessibilityLabel', continueLabel)
                        .children(continueContent);
                    })(),
                  ),
              ),
      );
  },
});

/**
 * Clinic setup form: four decisions, one screen each, with validation,
 * step navigation, and review summary.
 */
export function BlockMultiStepForm<M>(h: ThemedH<M>, options: BlockMultiStepFormOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.className === undefined ? {} : { className: options.className }),
      ...(options.createMs === undefined ? {} : { createMs: options.createMs }),
    },
  });
}
