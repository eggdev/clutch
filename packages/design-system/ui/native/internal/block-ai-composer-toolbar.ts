import { Pressable } from '@effect/ui-native/kit';
import type { MenuItem } from '@repo/design-system/ui/block-ai-composer-data';
import { ComposerMessage as Message } from '@repo/design-system/ui/block-ai-composer-state';
import type { ComposerModel } from '@repo/design-system/ui/block-ai-composer-state';
import { hueColors } from '@repo/design-system/ui/block-colors';
import {
  EFFORTS,
  MODELS,
  SUCCESS,
  effortOf,
  formatBytes,
  modelOf,
} from '@repo/design-system/ui/block-reply-data';
import {
  menuLabel,
  menuRadioGroup,
  menuRadioItem,
  menuSeparator,
} from '@repo/design-system/ui/menu-nodes';
import { DropdownMenu } from '@repo/design-system/ui/native/dropdown-menu';
import { Icon } from '@repo/design-system/ui/native/icon';
import { IconButton } from '@repo/design-system/ui/native/internal/agent-kit';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { SendButton } from '@repo/design-system/ui/native/internal/block-reply-parts';
import { blockAiComposer } from '@repo/design-system/ui/native/styles/block-ai-composer';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { IconOptions } from '@repo/design-system/ui/options';
import { Globe, Lightbulb, Mic, X } from 'lucide';

type H = ThemedH<typeof Message.Type>;

const toggle = (
  h: H,
  o: {
    key: string;
    label: string;
    pressed: boolean;
    icon: IconOptions['icon'];
    tone: string;
    onPress: typeof Message.Type;
  },
) => {
  const s = blockAiComposer(h.reads.theme);
  const { theme } = h.reads;
  return Pressable(h, { onPress: o.onPress, props: { hitSlop: 6, pressedStyle: { opacity: 0.8 } } })
    .key(o.key)
    .prop('accessible', true)
    .prop('accessibilityRole', 'button')
    .prop('accessibilityLabel', o.label)
    .prop('accessibilityState', { selected: o.pressed })
    .style({ ...s.toggle.view, ...(o.pressed ? s.toggleOn.view : {}) })
    .children(
      Icon(h, { icon: o.icon, size: 14, color: o.pressed ? nativeColor(o.tone) : theme.fgMuted }),
      h.text.style({ ...s.toggle.text, ...(o.pressed ? s.toggleOn.text : {}) }).children(o.label),
    );
};

/** The `/command` and `@mention` list under the field: a tap inserts the item. */
export const listbox = (
  h: H,
  model: ComposerModel,
  kind: 'command' | 'mention',
  items: ReadonlyArray<MenuItem>,
) => {
  const s = blockAiComposer(h.reads.theme);
  return h.view
    .key('menu')
    .prop('accessibilityLabel', kind === 'command' ? 'Commands' : 'People and places')
    .style(s.menu.view)
    .children(
      items.map((item, i) =>
        Pressable(h, {
          onPress: Message.Chose({ index: i }),
          props: { pressedStyle: { opacity: 0.8 } },
        })
          .key(`menu-${item.value}`)
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', `${item.value}, ${item.hint}`)
          .prop('accessibilityState', { selected: i === model.pick })
          .style({ ...s.option.view, ...(i === model.pick ? s.optionOn.view : {}) })
          .children(
            h.text.style(s.optionValue.text).children(item.value),
            h.text.style(s.optionHint.text).children(item.hint),
          ),
      ),
    );
};

/** The chips of the files that are attached. */
export const chips = (h: H, model: ComposerModel) => {
  const s = blockAiComposer(h.reads.theme);
  return model.files.length === 0
    ? null
    : h.view
        .prop('accessibilityLabel', 'Attached files')
        .style(s.chips.view)
        .children(
          model.files.map((f) =>
            h.view
              .key(`file-${f.name}`)
              .style(s.chip.view)
              .children(
                h.text.prop('numberOfLines', 1).style(s.chipName.text).children(f.name),
                h.text.style(s.chipSize.text).children(formatBytes(f.size)),
                IconButton(h, {
                  variant: 'ghost',
                  px: 6,
                  label: `Remove ${f.name}`,
                  onPress: Message.Removed({ name: f.name }),
                })
                  .key(`remove-${f.name}`)
                  .children(Icon(h, { icon: X, size: 12, color: h.reads.theme.fgMuted })),
              ),
          ),
        );
};

/**
 * The two toggles, the model and effort picker, the microphone and Send. A phone
 * has no file chooser here, so there is no Attach button.
 */
export const toolbar = (h: H, model: ComposerModel, busy: boolean) => {
  const s = blockAiComposer(h.reads.theme);
  const { theme } = h.reads;
  const current = modelOf(model.modelId);
  const effort = effortOf(model.effort);
  return h.view.style(s.toolbar.view).children(
    h.view.style(s.left.view).children(
      toggle(h, {
        key: 'web',
        label: 'Web search',
        pressed: model.web,
        icon: Globe,
        tone: SUCCESS,
        onPress: Message.ToggledWeb(),
      }),
      toggle(h, {
        key: 'think',
        label: 'Extended thinking',
        pressed: model.thinking,
        icon: Lightbulb,
        tone: hueColors.violet.ink,
        onPress: Message.ToggledThinking(),
      }),
    ),
    h.view.style(s.right.view).children(
      DropdownMenu(h, {
        key: 'model',
        trigger: { label: `${current.name} ${effort.label}, model and effort`, variant: 'ghost' },
        nodes: [
          menuLabel({}, 'Model'),
          menuRadioGroup(
            { value: model.modelId, onValueChange: (id: string) => Message.PickedModel({ id }) },
            ...MODELS.slice(0, 3).map((m) => menuRadioItem({ value: m.id, label: m.name })),
          ),
          menuSeparator(),
          menuLabel({}, 'Effort'),
          menuRadioGroup(
            { value: model.effort, onValueChange: (id: string) => Message.PickedEffort({ id }) },
            ...EFFORTS.map((e) => menuRadioItem({ value: e.id, label: e.label })),
          ),
        ],
      }),
      Pressable(h, {
        onPress: Message.ToggledMic(),
        props: { hitSlop: 6, pressedStyle: { opacity: 0.8 } },
      })
        .key('mic')
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', model.listening ? 'Stop dictating' : 'Dictate')
        .prop('accessibilityState', { selected: model.listening })
        .style({ ...s.iconTarget.view, ...(model.listening ? s.iconTargetOn.view : {}) })
        .children(
          Icon(h, {
            icon: Mic,
            size: 16,
            color: model.listening ? nativeColor(SUCCESS) : theme.fgMuted,
          }),
          model.listening
            ? h.view
                .prop('accessibilityElementsHidden', true)
                .style({ ...s.listening.view, backgroundColor: nativeColor(SUCCESS) })
            : null,
        ),
      SendButton(h, {
        key: 'send',
        label: 'Send',
        busy,
        disabled: model.draft.trim() === '',
        onSend: Message.Submitted(),
        onStop: Message.Stopped(),
        small: true,
      }),
    ),
  );
};
