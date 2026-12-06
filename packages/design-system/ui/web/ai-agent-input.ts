import {
  filterSlashSkills,
  formatPrompt,
  hasPromptContent,
  registerAiAgentEnhancer,
} from '@repo/design-system/ui/ai-agent-input-helpers';
import type { AiAgentInputOptions } from '@repo/design-system/ui/ai-agent-input-options';
import {
  defaultAiAgentModels,
  defaultAiAgentPlaceholder,
  defaultAiAgentSkills,
} from '@repo/design-system/ui/ai-agent-input-options';
import type { AiAgentInputModel } from '@repo/design-system/ui/ai-agent-input-state';
import {
  AiAgentInputMessage,
  aiAgentInputSpec,
  aiAgentInputState,
} from '@repo/design-system/ui/ai-agent-input-state';
import { aiAgentInput as styles } from '@repo/design-system/ui/styles/ai-agent-input';
import { Icon } from '@repo/design-system/ui/web/icon';
import {
  renderWebAttachmentChips,
  renderWebPlusMenu,
  renderWebSkillPills,
  renderWebSlashMenu,
} from '@repo/design-system/ui/web/internal/ai-agent-input-menus';
import { aiAgentInputWeb as web } from '@repo/design-system/ui/web/internal/ai-agent-input.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ArrowUp, Loader2, Plus } from 'lucide';

const css = (...parts: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...parts).className ?? '';

type KeyEvent = {
  readonly key: string;
  readonly shiftKey?: boolean | undefined;
};

const slashKeyMessages: Readonly<Record<string, typeof AiAgentInputMessage.Type>> = {
  ArrowDown: AiAgentInputMessage.SlashMoved({ delta: 1 }),
  ArrowUp: AiAgentInputMessage.SlashMoved({ delta: -1 }),
  Enter: AiAgentInputMessage.SlashAccepted(),
  Tab: AiAgentInputMessage.SlashAccepted(),
  Escape: AiAgentInputMessage.SlashClosed(),
};

const handleEditorKeyDown = (
  event: KeyEvent,
  slashOpen: boolean,
  hasSlashResults: boolean,
): typeof AiAgentInputMessage.Type | undefined => {
  if (slashOpen && hasSlashResults) {
    return slashKeyMessages[event.key];
  }
  if (event.key === 'Escape') {
    return AiAgentInputMessage.MenuClosed();
  }
  return event.key === 'Enter' && !event.shiftKey ? AiAgentInputMessage.Submitted() : undefined;
};

const renderWebActionPill = (
  h: Html.H<typeof AiAgentInputMessage.Type>,
  model: AiAgentInputModel,
  hasContent: boolean,
) => {
  if (model.phase === 'enhancing') {
    return [
      h.span
        .key('spinner')
        .attr('aria-label', 'Enhancing prompt')
        .class(css(styles.iconBtn))
        .children(
          h.span
            .class(css(web.spinner))
            .children(Icon(h, { icon: Loader2, size: 14, strokeWidth: 2 })),
        ),
      h.button
        .key('stop')
        .attr('type', 'button')
        .class(css(styles.pill, web.pill))
        .on('click', AiAgentInputMessage.StopPressed())
        .children('Stop'),
    ];
  }
  if (!hasContent) {
    return null;
  }
  const enhanced = model.phase === 'enhanced';
  return h.button
    .key('pill')
    .attr('type', 'button')
    .class(css(styles.pill, web.pill))
    .on(
      'click',
      enhanced ? AiAgentInputMessage.RevertPressed() : AiAgentInputMessage.EnhancePressed(),
    )
    .children(enhanced ? 'Revert' : 'Enhance Prompt');
};

const renderWebNotice = (
  h: Html.H<typeof AiAgentInputMessage.Type>,
  notice: AiAgentInputModel['notice'],
) => {
  if (notice === 'none') {
    return null;
  }
  const failed = notice === 'failed';
  return h.div
    .key('notice')
    .attr('role', failed ? 'alert' : 'status')
    .class(css(styles.notice))
    .children(
      h.span
        .class(css(failed ? styles.noticeAlertText : styles.noticeText))
        .children(
          failed
            ? 'The prompt could not be enhanced. Your prompt is unchanged.'
            : 'Stopped. Your prompt is unchanged.',
        ),
      failed
        ? h.button
            .attr('type', 'button')
            .class(css(styles.noticeAction, web.noticeAction))
            .on('click', AiAgentInputMessage.EnhancePressed())
            .children('Try again')
        : null,
    );
};

const Control = Html.component(aiAgentInputSpec).make({
  ...aiAgentInputState,
  init: ($) => aiAgentInputState.init($.props),
  view: (h, model) => {
    const { placeholder, models, skills, className } = h.props;
    const enhancing = model.phase === 'enhancing';
    const hasContent = hasPromptContent(model);
    const sendActive = hasContent && !enhancing;
    const slashResults = filterSlashSkills(skills, model.slashQuery);
    const previewPrompt = formatPrompt(model.value, model.skills, skills);

    const editor = enhancing
      ? h.div
          .key('enhancing')
          .attr('aria-live', 'polite')
          .class(css(styles.enhancingText, web.enhancingText))
          .children(previewPrompt)
      : h.textarea
          .key('editor')
          .value(model.value)
          .attrs({
            rows: '2',
            placeholder,
            'aria-label': placeholder,
            'aria-multiline': 'true',
          })
          .class(css(styles.field, web.field))
          .on('input', ({ value }: { readonly value: string }) =>
            AiAgentInputMessage.Edited({ value }),
          )
          .on('keydown', (event: KeyEvent) =>
            handleEditorKeyDown(event, model.slashOpen, slashResults.length > 0),
          );

    const rightControls = h.div.class(css(styles.right)).children(
      renderWebActionPill(h, model, hasContent),
      h.button
        .key('send')
        .attrs({ type: 'button', 'aria-label': 'Send' })
        .disabled(!sendActive)
        .class(
          css(
            styles.iconBtn,
            web.iconBtn,
            styles.send,
            sendActive && styles.sendActive,
            sendActive && web.sendActive,
            !sendActive && web.sendDisabled,
          ),
        )
        .on('click', AiAgentInputMessage.Submitted())
        .children(Icon(h, { icon: ArrowUp, size: 14, strokeWidth: 2 })),
    );

    const notice = renderWebNotice(h, model.notice);

    return h.div.class(css(styles.wrap), className).children(
      h.div
        .key('frame')
        .attr('data-enhancing', enhancing ? 'true' : undefined)
        .class(css(styles.frame, web.frame, enhancing && styles.frameEnhancing))
        .children(
          renderWebAttachmentChips(h, model.attachments),
          renderWebSkillPills(h, model.skills, skills),
          h.div
            .class(css(styles.editorWrap))
            .children(editor, renderWebSlashMenu(h, model, skills)),
          h.div.class(css(styles.row)).children(
            h.div.class(css(styles.plusWrap)).children(
              h.button
                .attrs({
                  type: 'button',
                  'aria-label': 'Add attachment or switch model',
                  'aria-expanded': model.menuOpen ? 'true' : 'false',
                  'data-open': model.menuOpen ? 'true' : undefined,
                })
                .class(css(styles.iconBtn, web.iconBtn, model.menuOpen && styles.plusBtnOpen))
                .on('click', AiAgentInputMessage.MenuToggled())
                .children(
                  h.span
                    .class(css(web.plusIcon, model.menuOpen && web.plusIconOpen))
                    .children(Icon(h, { icon: Plus, size: 14, strokeWidth: 2 })),
                ),
              renderWebPlusMenu(h, model, models, skills),
            ),
            rightControls,
          ),
        ),
      notice,
    );
  },
});

/**
 * Interactive AI prompt composer with inline skill pills, `/` slash commands,
 * `+` menu for attachments, skills and model selection, Enhance Prompt / Stop / Revert
 * flow with error recovery, and keyboard submission.
 */
export function AiAgentInput<M>(h: Html.H<M>, options: AiAgentInputOptions<M> = {}) {
  const instance = options.key ?? 'ai-agent-input';
  const models = options.models ?? defaultAiAgentModels;
  const skills = options.skills ?? defaultAiAgentSkills;
  registerAiAgentEnhancer(instance, options.onEnhance);
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      instance,
      placeholder: options.placeholder ?? defaultAiAgentPlaceholder,
      models,
      skills,
      defaultModel: options.defaultModel ?? models[0]?.id ?? 'claude-opus-4.8',
      enhanceDelayMs: options.enhanceDelayMs ?? 2500,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
    onEmit: {
      Submitted: (payload) => options.onSubmit?.(payload),
    },
  });
}

export { AiAgentInput as PromptInput };
