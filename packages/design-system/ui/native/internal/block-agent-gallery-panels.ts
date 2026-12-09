import { Pressable } from '@effect/ui-native/kit';
import { app } from '@repo/design-system/fixtures/agent-apps';
import { toneColors } from '@repo/design-system/ui/agent-kit';
import { BEATS_PER_STEP, WHERES, whereName } from '@repo/design-system/ui/block-agent-gallery-data';
import type { Agent } from '@repo/design-system/ui/block-agent-gallery-data';
import { GalleryMessage as Message } from '@repo/design-system/ui/block-agent-gallery-state';
import type { Flow, Preview } from '@repo/design-system/ui/block-agent-gallery-state';
import { Icon } from '@repo/design-system/ui/native/icon';
import { AppTile, TextButton } from '@repo/design-system/ui/native/internal/agent-kit';
import { Spinner } from '@repo/design-system/ui/native/spinner';
import { blockAgentGallery } from '@repo/design-system/ui/native/styles/block-agent-gallery';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check, CircleCheck, Sparkles } from 'lucide';

type H = ThemedH<typeof Message.Type>;

const frame = (h: H, a: Agent) =>
  h.view.key(`panel-${a.id}`).style(blockAgentGallery(h.reads.theme).panel.view);

/** The sample run: each step starts after the one before it and ends with a check. */
export const previewPanel = (h: H, a: Agent, p: Preview) => {
  const s = blockAgentGallery(h.reads.theme);
  return frame(h, a).children(
    h.view
      .style(s.panelTitle.view)
      .children(
        Icon(h, { icon: Sparkles, size: 16, color: h.reads.theme.accent }),
        h.text.prop('accessibilityRole', 'header').style(s.panelTitle.text).children('Sample run'),
      ),
    h.view
      .prop('accessibilityLabel', 'Sample run')
      .style(s.steps.view)
      .children(
        a.run.map((line, i) => {
          if (p.beats < i * BEATS_PER_STEP) {
            return null;
          }
          const done = p.beats >= (i + 1) * BEATS_PER_STEP;
          return h.view
            .key(`step-${i}`)
            .prop('accessible', true)
            .prop('accessibilityLabel', `${line}${done ? ', done' : ', running'}`)
            .style(s.step.view)
            .children(
              done
                ? Icon(h, { icon: CircleCheck, size: 16, color: toneColors.green.solid })
                : Spinner(h, { size: 'sm', label: 'Running' }),
              h.text.style({ ...s.stepText.view, ...s.stepText.text }).children(line),
            );
        }),
      ),
    h.view.style(s.panelFoot.view).children(
      TextButton(h, { variant: 'ghost', onPress: Message.Close(), label: 'Back' }).key('back'),
      TextButton(h, {
        variant: 'primary',
        onPress: Message.Install({ id: a.id }),
        label: 'Install',
      }).key('go'),
    ),
  );
};

const whereRow = (h: H, a: Agent, f: Flow, w: (typeof WHERES)[number]) => {
  const s = blockAgentGallery(h.reads.theme);
  const on = w.id === f.where;
  return Pressable(h, {
    onPress: Message.Where({ value: w.id }),
    props: { pressedStyle: { opacity: 0.8 } },
  })
    .key(`where-${a.id}-${w.id}`)
    .prop('accessible', true)
    .prop('accessibilityRole', 'radio')
    .prop('accessibilityLabel', `${w.name}, ${w.hint}`)
    .prop('accessibilityState', { checked: on })
    .style({ ...s.option.view, ...(on && s.optionOn.view) })
    .children(
      h.view
        .prop('accessibilityElementsHidden', true)
        .prop('importantForAccessibility', 'no-hide-descendants')
        .style({ ...s.radio.view, ...(on && s.radioOn.view) })
        .children(on ? h.view.style(s.radioDot.view) : null),
      h.view
        .style(s.optionCopy.view)
        .children(
          h.text.style(s.optionName.text).children(w.name),
          h.text.style(s.optionHint.text).children(w.hint),
        ),
    );
};

/** Step one of installing: where the agent works. */
export const wherePanel = (h: H, a: Agent, f: Flow) => {
  const s = blockAgentGallery(h.reads.theme);
  return frame(h, a).children(
    h.text
      .prop('accessibilityRole', 'header')
      .style(s.panelTitle.text)
      .children(`Install ${a.name} in`),
    h.view
      .prop('accessibilityRole', 'radiogroup')
      .prop('accessibilityLabel', `Where to install ${a.name}`)
      .style(s.options.view)
      .children(WHERES.map((w) => whereRow(h, a, f, w))),
    h.view
      .style(s.panelFoot.view)
      .children(
        TextButton(h, { variant: 'ghost', onPress: Message.Close(), label: 'Cancel' }).key(
          'cancel',
        ),
        TextButton(h, { variant: 'primary', onPress: Message.Next(), label: 'Next' }).key('go'),
      ),
  );
};

const allowRow = (h: H, f: Flow, id: string) => {
  const s = blockAgentGallery(h.reads.theme);
  const ap = app(id);
  const allowed = f.allowed.includes(id);
  const allowing = f.allowing === id;
  const busy = allowing || f.step === 'installing';
  return h.view
    .key(`allow-${id}`)
    .style({ ...s.option.view, ...s.allowRow.view })
    .children(
      AppTile(h, ap, 5),
      h.text.style({ ...s.allowName.view, ...s.allowName.text }).children(ap.name),
      allowed
        ? h.view
            .prop('accessible', true)
            .prop('accessibilityLabel', `${ap.name} allowed`)
            .style(s.allowed.view)
            .children(
              Icon(h, { icon: Check, size: 16, color: toneColors.green.solid }),
              h.text.style(s.allowed.text).children('Allowed'),
            )
        : TextButton(h, {
            variant: 'outline',
            onPress: Message.Allow({ app: id }),
            label: `${allowing ? 'Allowing' : 'Allow'} ${ap.name}`,
            text: allowing ? 'Allowing' : 'Allow',
            loading: allowing,
            disabled: busy,
          }).key(`allow-btn-${id}`),
    );
};

/** Step two: which apps the agent may use, one Allow each, then the install itself. */
export const allowPanel = (h: H, a: Agent, f: Flow) => {
  const s = blockAgentGallery(h.reads.theme);
  const installing = f.step === 'installing';
  const all = a.apps.every((x) => f.allowed.includes(x));
  const blocked = (!all || f.allowing !== '') && !installing;
  return frame(h, a).children(
    h.text
      .prop('accessibilityRole', 'header')
      .style(s.panelTitle.text)
      .children(`Allow access in ${whereName(f.where)}`),
    h.view
      .prop('accessibilityLabel', 'Apps to allow')
      .style(s.allowList.view)
      .children(a.apps.map((id) => allowRow(h, f, id))),
    h.text
      .prop('accessibilityLiveRegion', 'polite')
      .style(s.allowCount.text)
      .children(`${f.allowed.length} of ${a.apps.length} apps allowed`),
    h.view.style({ ...s.panelFoot.view, ...s.panelFootTight.view }).children(
      TextButton(h, {
        variant: 'ghost',
        onPress: installing ? Message.Close() : Message.FlowBack(),
        label: installing ? 'Cancel' : 'Back',
      }).key('back'),
      TextButton(h, {
        variant: 'primary',
        onPress: Message.DoInstall(),
        label: installing ? 'Installing' : 'Install',
        loading: installing,
        disabled: blocked,
      }).key('go'),
    ),
  );
};
