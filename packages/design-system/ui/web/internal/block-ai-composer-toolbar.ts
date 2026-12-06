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
import type { IconOptions } from '@repo/design-system/ui/options';
import { blockAiComposer as styles } from '@repo/design-system/ui/styles/block-ai-composer';
import { DropdownMenu } from '@repo/design-system/ui/web/dropdown-menu';
import { Icon } from '@repo/design-system/ui/web/icon';
import { css, srOnly } from '@repo/design-system/ui/web/internal/agent-kit';
import { blockAiComposerWeb as web } from '@repo/design-system/ui/web/internal/block-ai-composer.stylex';
import { SendButton } from '@repo/design-system/ui/web/internal/block-reply-parts';
import type { Html } from 'effect/ui/html';
import { ChevronDown, Globe, Lightbulb, Mic, Paperclip, X } from 'lucide';

type H = Html.H<typeof Message.Type>;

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
) =>
  h.button
    .key(o.key)
    .attr('type', 'button')
    .attr('aria-pressed', o.pressed ? 'true' : 'false')
    .class(
      css(
        styles.toggle,
        web.hoverBg,
        o.pressed ? styles.toggleOn : null,
        o.pressed ? web.ink : web.muted,
      ),
    )
    .on('click', o.onPress)
    .children(
      Icon(h, { icon: o.icon, size: 14, color: o.pressed ? o.tone : 'currentColor' }),
      o.label,
    );

/** The `/command` and `@mention` list under the field. */
export const listbox = (
  h: H,
  model: ComposerModel,
  kind: 'command' | 'mention',
  items: ReadonlyArray<MenuItem>,
) =>
  h.div
    .key('menu')
    .attr('id', 'ai-composer-menu')
    .attr('role', 'listbox')
    .attr('aria-label', kind === 'command' ? 'Commands' : 'People and places')
    .class(css(styles.menu, web.menu))
    .children(
      items.map((item, i) =>
        h.button
          .key(`menu-${item.value}`)
          .attr('id', `ai-composer-option-${i}`)
          .attr('type', 'button')
          .attr('role', 'option')
          .attr('tabindex', '-1')
          .attr('aria-selected', i === model.pick ? 'true' : 'false')
          .class(
            css(
              styles.option,
              web.option,
              i === model.pick && styles.optionOn,
              i === model.pick && web.optionOn,
            ),
          )
          .on('pointerdown', Message.Chose({ index: i }), { preventDefault: true })
          .children(
            h.span.class(css(styles.optionValue)).children(item.value),
            h.span.class(css(styles.optionHint)).children(item.hint),
          ),
      ),
    );

/** The chips of the files that are attached. */
export const chips = (h: H, model: ComposerModel) =>
  model.files.length === 0
    ? null
    : h.ul
        .attr('aria-label', 'Attached files')
        .class(css(styles.chips, web.plain))
        .children(
          model.files.map((f) =>
            h.li
              .key(`file-${f.name}`)
              .class(css(styles.chip))
              .children(
                h.span.class(css(styles.chipName, web.chipName)).children(f.name),
                h.span.class(css(styles.chipSize)).children(formatBytes(f.size)),
                h.button
                  .attr('type', 'button')
                  .attr('aria-label', `Remove ${f.name}`)
                  .class(css(styles.chipRemove, web.remove))
                  .on('click', Message.Removed({ name: f.name }))
                  .children(Icon(h, { icon: X, size: 12 })),
              ),
          ),
        );

/** Attach, the two toggles, the model and effort picker, the microphone and Send. */
export const toolbar = (h: H, model: ComposerModel, busy: boolean) => {
  const current = modelOf(model.modelId);
  const effort = effortOf(model.effort);
  return h.div.class(css(styles.toolbar)).children(
    h.div.class(css(styles.left)).children(
      h.label
        .attr('title', 'Attach files')
        .class(css(styles.iconTarget, web.label))
        .children(
          h.span.class(srOnly).children('Attach files'),
          Icon(h, { icon: Paperclip, size: 16 }),
          h.input
            .attr('type', 'file')
            .attr('multiple', '')
            .attr('aria-label', 'Attach files')
            .class(css(web.file))
            .on('change', ({ files }: { readonly files: ReadonlyArray<File> }) =>
              files.length === 0
                ? undefined
                : Message.Attached({ files: files.map((f) => ({ name: f.name, size: f.size })) }),
            ),
        ),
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
    h.div.class(css(styles.right)).children(
      DropdownMenu(h, {
        key: 'model',
        align: 'end',
        side: 'top',
        className: css(styles.menuModels),
        trigger: h.button
          .attr('type', 'button')
          .attr('aria-label', `${current.name} ${effort.label}, model and effort`)
          .class(css(styles.modelButton, web.solidHover, web.pickerOpen))
          .children(
            h.span
              .attr('aria-hidden', 'true')
              .class(css(styles.dot))
              .style({ backgroundColor: current.dot }),
            h.span.class(css(styles.modelName)).children(current.name),
            ' ',
            h.span.class(css(styles.modelEffort)).children(effort.label),
            Icon(h, { icon: ChevronDown, size: 14, color: 'var(--fg-muted)' }),
          ),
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
      h.button
        .attr('type', 'button')
        .attr('aria-label', model.listening ? 'Stop dictating' : 'Dictate')
        .attr('aria-pressed', model.listening ? 'true' : 'false')
        .class(
          css(
            styles.iconTarget,
            web.solidHover,
            model.listening ? styles.iconTargetOn : null,
            model.listening ? web.ink : web.muted,
          ),
        )
        .on('click', Message.ToggledMic())
        .children(
          Icon(h, { icon: Mic, size: 16, color: model.listening ? SUCCESS : 'currentColor' }),
          model.listening
            ? h.span
                .attr('aria-hidden', 'true')
                .class(css(styles.listening, web.pulse))
                .style({ backgroundColor: SUCCESS })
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
