import { app } from '@repo/design-system/fixtures/agent-apps';
import { toneColors } from '@repo/design-system/ui/agent-kit';
import { LIMIT, MODELS, TOOLS, kb, same } from '@repo/design-system/ui/block-agent-builder-data';
import type { FileRef, ToolDef } from '@repo/design-system/ui/block-agent-builder-data';
import { defaultBuilderBeatMs } from '@repo/design-system/ui/block-agent-builder-options';
import type { AgentBuilderOptions } from '@repo/design-system/ui/block-agent-builder-options';
import {
  BuilderMessage as Message,
  builderSpec,
  builderState,
} from '@repo/design-system/ui/block-agent-builder-state';
import type { BuilderModel } from '@repo/design-system/ui/block-agent-builder-state';
import { menuLabel, menuRadioGroup, menuRadioItem } from '@repo/design-system/ui/menu-nodes';
import { agentKit as kit } from '@repo/design-system/ui/styles/agent-kit';
import { blockAgentBuilder as styles } from '@repo/design-system/ui/styles/block-agent-builder';
import { textField } from '@repo/design-system/ui/styles/text-field';
import { dropdownMenu } from '@repo/design-system/ui/web/dropdown-menu';
import { icon } from '@repo/design-system/ui/web/icon';
import {
  appTile,
  pillTabs,
  spinner,
  agentButton,
  agentButtonClass,
  css,
  srOnly,
} from '@repo/design-system/ui/web/internal/agent-kit';
import { agentKitWeb as kitWeb } from '@repo/design-system/ui/web/internal/agent-kit.stylex';
import { chat, field } from '@repo/design-system/ui/web/internal/block-agent-builder-chat';
import { blockAgentBuilderWeb as web } from '@repo/design-system/ui/web/internal/block-agent-builder.stylex';
import { FocusOnMount } from '@repo/design-system/ui/web/internal/inline-edit-focus';
import { switchControl } from '@repo/design-system/ui/web/switch';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ChevronDown, CircleCheck, File, Pencil, Upload, X } from 'lucide';

type H = Html.H<typeof Message.Type>;
type Model = BuilderModel;
type Escape = (e: { readonly key: string }) => typeof Message.Type | undefined;

const header = (h: H, model: Model) => {
  const title = model.editing
    ? field(h, styles.nameField)
        .key('name-input')
        .attr('aria-label', 'Agent name')
        .attr('autocomplete', 'off')
        .value(model.nameDraft)
        .onMount(FocusOnMount({}))
        .on('input', ({ value }: { readonly value: string }) => Message.Name({ value }))
        .on('blur', Message.SaveName())
        .on(
          'keydown',
          ({ key }: { readonly key: string }) => {
            if (key === 'Enter') {
              return Message.SaveName();
            }
            return key === 'Escape' ? Message.CancelName() : undefined;
          },
          { preventDefault: true },
        )
    : h.span
        .key('name')
        .class(css(styles.nameRow))
        .children(
          h.h2.class(css(kit.title, web.title)).children(model.config.name),
          agentButton(h, {
            variant: 'ghost',
            height: 6,
            square: true,
            extra: [styles.renameButton],
          })
            .key('rename')
            .attr('aria-label', 'Rename the agent')
            .on('click', Message.EditName())
            .children(icon(h, { icon: Pencil, size: 14 })),
        );
  return h.div.class(css(styles.header)).children(
    h.div
      .class(css(styles.headerText))
      .children(
        title,
        h.p.class(css(styles.teamLine)).children(`Front desk team, version ${model.version}`),
      ),
    pillTabs(h, {
      key: 'builder-tabs',
      label: 'Configure or test',
      value: model.tab,
      tabs: [
        { value: 'configure', label: 'Configure' },
        { value: 'test', label: 'Test' },
      ],
      onChange: (v) => Message.Tab({ value: v }),
      bar: styles.tabsBar,
      pill: [kit.pillTall, styles.tabsPill],
      raised: true,
    }),
  );
};

const toolRow = (h: H, model: Model, t: ToolDef, i: number) => {
  const on = model.config.tools[i] === true;
  return h.li
    .key(`tool-${t.id}`)
    .class(css(styles.row, styles.toolRow, i === TOOLS.length - 1 && styles.toolRowLast))
    .children(
      appTile(h, app(t.app), 5, !on),
      h.div
        .class(css(styles.rowCopy))
        .children(
          h.p.class(css(styles.rowName)).children(t.name),
          h.p.class(css(styles.hint)).children(t.desc),
        ),
      switchControl(h, {
        key: `builder-tool-${t.id}`,
        className: css(web.trackOff),
        checked: on,
        onCheckedChange: (v) => Message.Tool({ index: i, on: v }),
        attrs: { 'aria-label': `${t.name}: ${t.desc}` },
      }),
    );
};

const fileRow = (h: H, f: FileRef, i: number) =>
  h.li
    .key(`file-${f.name}`)
    .class(css(styles.row))
    .children(
      icon(h, { icon: File, size: 16, color: 'var(--fg-muted)', className: css(kitWeb.noShrink) }),
      h.span.class(css(styles.fileName, web.clip)).children(f.name),
      h.span.class(css(styles.fileSize, web.tabular)).children(kb(f.size)),
      agentButton(h, { variant: 'ghost', height: 8, square: true, extra: [styles.removeFile] })
        .key(`remove-${f.name}`)
        .attr('aria-label', `Remove ${f.name}`)
        .on('click', Message.RemoveFile({ index: i }))
        .children(icon(h, { icon: X, size: 16 })),
    );

const modelMenu = (h: H, model: Model) =>
  dropdownMenu(h, {
    key: 'builder-model',
    align: 'end',
    className: css(web.menu),
    trigger: h.button
      .attr('type', 'button')
      .attr('aria-label', `Model: ${model.config.model}`)
      .class(css(web.modelTrigger))
      .children(
        model.config.model,
        icon(h, { icon: ChevronDown, size: 16, color: 'var(--fg-muted)' }),
      ),
    nodes: [
      menuLabel({}, 'Model'),
      menuRadioGroup(
        { value: model.config.model, onValueChange: (v: string) => Message.Model({ value: v }) },
        ...MODELS.map((m) => menuRadioItem({ value: m.value, label: m.value }, m.value)),
      ),
    ],
  });

const addFile = (h: H) =>
  h.label
    .class(
      agentButtonClass({
        variant: 'outline',
        height: 10,
        pad: 3.5,
        ink: true,
        extra: [web.fileLabel],
      }),
    )
    .children(
      icon(h, { icon: Upload, size: 16 }),
      'Add file',
      h.input
        .attr('type', 'file')
        .attr('multiple', '')
        .attr('accept', '.pdf,.docx,.txt,.md,.csv')
        .class(srOnly)
        .attr('aria-label', 'Add a knowledge file')
        .on(
          'change',
          ({
            files,
          }: {
            readonly files: ReadonlyArray<{ readonly name: string; readonly size: number }>;
          }) =>
            files.length === 0
              ? undefined
              : Message.Files({ files: files.map((f) => ({ name: f.name, size: f.size })) }),
        ),
    );

const configure = (h: H, model: Model) => {
  const cfg = model.config;
  const toolsOn = cfg.tools.filter(Boolean).length;
  const full = cfg.instructions.length >= LIMIT;
  return h.div
    .key('configure')
    .class(css(styles.body, web.scroll))
    .children(
      h.div
        .class(css(styles.modelRow))
        .children(
          h.div.children(
            h.p.class(css(styles.label)).children('Model'),
            h.p
              .class(css(styles.hint))
              .children(MODELS.find((m) => m.value === cfg.model)?.hint ?? ''),
          ),
          modelMenu(h, model),
        ),
      h.div.class(css(styles.sectionHead)).children(
        h.label
          .attr('for', 'builder-instructions')
          .class(css(styles.label))
          .children('Instructions'),
        h.span
          .attr('aria-live', 'polite')
          .class(css(styles.counter, web.tabular, full && styles.counterFull))
          .children(
            `${cfg.instructions.length.toLocaleString('en-US')} of ${LIMIT.toLocaleString('en-US')}`,
          ),
      ),
      h.textarea
        .class(
          stylex.props(
            textField.field,
            textField.multiline,
            styles.textarea,
            web.noResize,
            web.noShadow,
          ).className ?? '',
        )
        .attr('id', 'builder-instructions')
        .attr('maxlength', String(LIMIT))
        .attr('placeholder', 'Tell the agent what to do, and what never to do')
        .value(cfg.instructions)
        .on('input', ({ value }: { readonly value: string }) => Message.Instructions({ value })),
      h.div
        .class(css(styles.sectionHead))
        .children(
          h.h3.class(css(styles.label)).children('Tools'),
          h.span
            .class(css(styles.counter, web.tabular))
            .children(`${toolsOn} of ${TOOLS.length} on`),
        ),
      h.ul
        .attr('aria-label', 'Tools')
        .class(css(styles.list))
        .children(TOOLS.map((t, i) => toolRow(h, model, t, i))),
      h.div
        .class(css(styles.knowRow))
        .children(h.h3.class(css(styles.label)).children('Knowledge'), addFile(h)),
      cfg.files.length === 0
        ? h.p
            .class(css(styles.hint, styles.noFiles))
            .children('No files yet. The agent answers from its instructions and tools alone.')
        : h.ul
            .attr('aria-label', 'Knowledge files')
            .class(css(styles.list))
            .children(cfg.files.map((f, i) => fileRow(h, f, i))),
    );
};

const footer = (h: H, model: Model, escape: Escape) => {
  const dirty = !same(model.config, model.published);
  const publishing = model.publishing >= 0;
  const dot = (tone: 'pink' | 'amber', pulse: boolean) =>
    h.span
      .attr('aria-hidden', 'true')
      .class(css(kit.dot, kit.dot2, pulse && kitWeb.pulse))
      .style({ backgroundColor: toneColors[tone].solid });
  const state = () => {
    if (publishing) {
      return [dot('pink', true), 'Publishing'];
    }
    return dirty
      ? [dot('amber', false), 'Unpublished changes']
      : [
          icon(h, { icon: CircleCheck, size: 16, color: toneColors.green.solid }),
          `Version ${model.version} is live`,
        ];
  };
  return h.div.class(css(styles.footer)).children(
    h.p.attr('role', 'status').class(css(styles.status)).children(state()),
    publishing
      ? agentButton(h, { variant: 'outline', height: 10, pad: 4, ink: true })
          .key('publish')
          .attr('title', 'Cancel (Escape)')
          .on('click', Message.CancelPublish())
          .on('keydown', escape, { preventDefault: false })
          .children(spinner(h, 16, 'fg'), 'Publishing')
      : agentButton(h, { variant: 'primary', height: 10, pad: 4, disabled: !dirty })
          .key('publish')
          .attr('disabled', dirty ? undefined : '')
          .on('click', Message.Publish())
          .children('Publish'),
  );
};

/** What Escape does: stop the answer, cancel the publish or leave the name field. */
const escapeMessage = (model: Model) => {
  if (model.live !== null) {
    return Message.Stop();
  }
  if (model.publishing >= 0) {
    return Message.CancelPublish();
  }
  return model.editing ? Message.CancelName() : undefined;
};

const Control = Html.component(builderSpec).make({
  ...builderState,
  view: (h, model) => {
    const escape: Escape = ({ key }) => (key === 'Escape' ? escapeMessage(model) : undefined);
    return h.section
      .attr('aria-label', 'Agent builder')
      .class(css(kit.surface, styles.surface), h.props.className)
      .on('keydown', escape, { preventDefault: false })
      .children(
        header(h, model),
        model.tab === 'configure' ? configure(h, model) : chat(h, model, escape),
        footer(h, model, escape),
        h.p.attr('role', 'status').class(srOnly).children(model.note),
      );
  },
});

/**
 * Name an agent, write its instructions, pick a model, switch its tools on or
 * off and add knowledge files, then test it in a chat before you publish. There
 * is no model: a reply is picked by the question and by what is switched on, and
 * it is written on Effect sleeps until Stop or Escape ends it.
 */
export function agentBuilder<M>(h: Html.H<M>, options: AgentBuilderOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      beatMs: options.beatMs ?? defaultBuilderBeatMs,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
  });
}
