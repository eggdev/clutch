import {
  GUARDRAILS,
  MODELS,
  QUESTIONS,
  SOURCES,
  TONES,
  WIZARD,
  percentOf,
} from '@repo/design-system/ui/block-ai-setup-wizard-data';
import type { Source } from '@repo/design-system/ui/block-ai-setup-wizard-data';
import {
  WizardMessage as Message,
  modelAfterKey,
  questionKey,
} from '@repo/design-system/ui/block-ai-setup-wizard-state';
import type { WizardModel, wizardView } from '@repo/design-system/ui/block-ai-setup-wizard-state';
import { blockAiSetupWizardSteps as styles } from '@repo/design-system/ui/styles/block-ai-setup-wizard-steps';
import { textField } from '@repo/design-system/ui/styles/text-field';
import { icon } from '@repo/design-system/ui/web/icon';
import { caret, stopGlyph, agentButton, css } from '@repo/design-system/ui/web/internal/agent-kit';
import { blockAiSetupWizardWeb as web } from '@repo/design-system/ui/web/internal/block-ai-setup-wizard.stylex';
import { switchControl } from '@repo/design-system/ui/web/switch';
import * as stylex from '@stylexjs/stylex';
import type { View as Ui } from 'effect/ui';
import type { Html } from 'effect/ui/html';
import { ArrowUp, Check, Info, Plug, ShieldCheck, Sparkles } from 'lucide';

type H = Html.H<typeof Message.Type>;
type View = ReturnType<typeof wizardView>;
type Keys = { readonly key: string };

const status = (h: H, s: Source, i: number, state: number, pct: number) => {
  if (state === -2) {
    return h.span
      .key('synced')
      .class(css(styles.synced))
      .style({ color: WIZARD.synced })
      .children(icon(h, { icon: Check, size: 12 }), 'Synced');
  }
  if (state >= 0) {
    return h.span.key('syncing').class(css(styles.syncing)).children(`Syncing ${pct}%`);
  }
  return agentButton(h, { variant: 'outline', height: 8, pad: 3 })
    .key('connect')
    .attr('aria-label', `Connect ${s.name}`)
    .on('click', Message.Connect({ index: i }))
    .children(icon(h, { icon: Plug, size: 14 }), 'Connect');
};

const sourceRow = (h: H, s: Source, i: number, model: WizardModel) => {
  const state = model.sync[i] ?? -1;
  const syncing = state >= 0;
  const pct = syncing ? percentOf(model.syncTick, state) : 0;
  return h.li
    .key(`source-${i}`)
    .class(css(styles.source))
    .children(
      h.span
        .attr('aria-hidden', 'true')
        .class(css(styles.letter))
        .style({ backgroundColor: s.wash, color: s.ink })
        .children(s.letter),
      h.div.class(css(styles.sourceText)).children(
        h.p.class(css(styles.sourceName)).children(s.name),
        syncing
          ? h.div
              .key('bar')
              .attr('role', 'progressbar')
              .attr('aria-label', `Syncing ${s.name}`)
              .attr('aria-valuemin', '0')
              .attr('aria-valuemax', '100')
              .attr('aria-valuenow', String(pct))
              .class(css(styles.bar))
              .children(
                h.div
                  .class(css(styles.barFill))
                  .style({ width: `${pct}%`, backgroundColor: WIZARD.blue }),
              )
          : h.p.key('detail').class(css(styles.detail)).children(s.detail),
      ),
      status(h, s, i, state, pct),
    );
};

export const stepOne = (h: H, model: WizardModel) =>
  h.div
    .key('step-1')
    .class(css(styles.one))
    .children(
      h.ul
        .class(css(styles.sources, web.well))
        .children(...SOURCES.map((s, i) => sourceRow(h, s, i, model))),
      h.p
        .class(css(styles.note))
        .children(
          icon(h, { icon: Info, size: 14, color: 'var(--fg-muted)', className: css(web.nowrap) }),
          'The assistant only reads these sources. It never books, moves or cancels a visit.',
        ),
    );

const modelCards = (h: H, model: WizardModel) =>
  h.div
    .attr('role', 'radiogroup')
    .attr('aria-label', 'Model')
    .class(css(styles.models))
    .on(
      'keydown',
      ({ key }: Keys) => {
        const index = modelAfterKey(key, model.model, MODELS.length);
        return index === null ? undefined : Message.Picked({ index });
      },
      { preventDefault: true },
    )
    .children(
      ...MODELS.map((m, i) => {
        const on = model.model === i;
        return h.button
          .key(`model-${m.id}`)
          .attr('type', 'button')
          .attr('role', 'radio')
          .attr('aria-checked', on ? 'true' : 'false')
          .attr('tabindex', on ? '0' : '-1')
          .class(css(styles.model, web.model))
          .style({
            borderColor: on ? WIZARD.blueLine : 'var(--line)',
            ...(on ? { backgroundColor: WIZARD.blueTint } : {}),
          })
          .on('click', Message.Picked({ index: i }))
          .children(
            h.span.class(css(styles.modelHead)).children(
              h.span.class(css(styles.modelName)).children(m.id),
              h.span
                .attr('aria-hidden', 'true')
                .class(css(styles.radio))
                .style({
                  borderColor: on
                    ? WIZARD.blue
                    : 'color-mix(in oklab, var(--fg-muted) 60%, transparent)',
                })
                .children(
                  on
                    ? h.span.class(css(styles.radioDot)).style({ backgroundColor: WIZARD.blue })
                    : '',
                ),
            ),
            h.span.class(css(styles.modelDetail)).children(m.detail),
          );
      }),
    );

const toneTabs = (h: H, model: WizardModel) =>
  h.div
    .attr('role', 'group')
    .attr('aria-label', 'Tone')
    .class(css(styles.tones))
    .children(
      ...TONES.map((t, i) =>
        h.button
          .key(`tone-${t}`)
          .attr('type', 'button')
          .attr('aria-pressed', model.tone === i ? 'true' : 'false')
          .class(css(styles.tone, web.tone, model.tone === i ? styles.toneOn : web.toneOff))
          .on('click', Message.Tone({ index: i }))
          .children(t),
      ),
    );

const guardrail = (h: H, g: (typeof GUARDRAILS)[number], i: number, model: WizardModel) =>
  h.li
    .key(`guard-${g.id}`)
    .class(css(styles.guard))
    .children(
      icon(h, { icon: ShieldCheck, size: 14, color: WIZARD.shield, className: css(web.nowrap) }),
      h.div
        .class(css(styles.guardText))
        .children(
          h.label.attr('for', `guard-${g.id}`).class(css(styles.guardLabel)).children(g.label),
          h.span.attr('id', `guard-${g.id}-hint`).class(css(styles.guardHint)).children(g.hint),
        ),
      switchControl(h, {
        key: `guard-${g.id}`,
        id: `guard-${g.id}`,
        checked: model.guardrails[i] === true,
        onCheckedChange: (on) => Message.Guard({ index: i, on }),
        attrs: { 'aria-describedby': `guard-${g.id}-hint` },
      }),
    );

export const stepTwo = (h: H, model: WizardModel) =>
  h.div
    .key('step-2')
    .class(css(styles.two))
    .children(
      h.p.class(css(styles.label)).children('Model'),
      modelCards(h, model),
      h.div
        .class(css(styles.toneRow))
        .children(h.p.class(css(styles.label)).children('Tone'), toneTabs(h, model)),
      h.ul
        .class(css(styles.guards))
        .children(...GUARDRAILS.map((g, i) => guardrail(h, g, i, model))),
    );

const chip = (h: H, n: number) => {
  const source = SOURCES[n - 1];
  return h.span
    .key(`cite-${n}`)
    .attr('title', source?.name ?? '')
    .attr('role', 'img')
    .attr('aria-label', `Source ${n}: ${source?.name ?? ''}`)
    .class(css(styles.chip, web.chip))
    .style({ backgroundColor: source?.wash ?? '', color: source?.ink ?? '' })
    .children(String(n));
};

const reading = (h: H, model: WizardModel) =>
  h.span
    .class(css(styles.reading))
    .children(model.model === 2 ? 'Checking two sources' : 'Reading sources');

const answerPanel = (h: H, model: WizardModel, v: View) => {
  const body: (Ui.Content<typeof Message.Type, never> | string)[] = [];
  for (const [i, p] of v.shown.entries()) {
    body.push('t' in p ? p.t : h.span.key(`c-${i}`).children(chip(h, p.c)));
  }
  if (v.running && v.shown.length > 0) {
    body.push(caret(h));
  }
  return h.div
    .attr('tabindex', '0')
    .attr('aria-label', 'Test answer')
    .class(css(styles.answerBox, web.answerBox))
    .children(
      model.answer === 'none'
        ? h.p
            .key('placeholder')
            .class(css(styles.placeholder))
            .children(
              'Ask a question a patient might send. The answer uses only your connected sources.',
            )
        : h.div
            .key('answer')
            .class(css(styles.answer))
            .children(
              icon(h, {
                icon: Sparkles,
                size: 14,
                color: 'var(--accent)',
                className: css(styles.answerIcon, v.running && v.shown.length === 0 && web.pulse),
              }),
              h.div
                .class(css(styles.answerBody))
                .attr('aria-live', 'polite')
                .children(
                  h.p
                    .class(css(styles.answerText))
                    .children(v.shown.length === 0 ? [reading(h, model)] : body),
                  v.sourcesUnder
                    ? h.p
                        .key('under')
                        .class(css(styles.under))
                        .children(
                          `Sources: ${v.cited.map((n) => SOURCES[n - 1]?.name ?? '').join(', ')}`,
                        )
                    : '',
                ),
            ),
    );
};

export const stepThree = (h: H, model: WizardModel, v: View) =>
  h.div
    .key('step-3')
    .class(css(styles.three))
    .children(
      h.div.class(css(styles.questions)).children(
        ...QUESTIONS.map((q) =>
          agentButton(h, {
            variant: 'outline',
            height: 9,
            pad: 3,
            extra: [model.asked === q && styles.asked],
          })
            .key(`q-${q}`)
            .attr('aria-pressed', model.asked === q ? 'true' : 'false')
            .on('click', Message.Ask({ question: q }))
            .children(q),
        ),
      ),
      answerPanel(h, model, v),
      h.div.class(css(styles.composer)).children(
        h.input
          .class(stylex.props(textField.field, styles.field).className ?? '')
          .attr('aria-label', 'A patient question')
          .attr('placeholder', 'Ask as a patient')
          .attr('autocomplete', 'off')
          .value(model.draft)
          .on('input', ({ value }: { readonly value: string }) => Message.Typed({ value }))
          .on('keydown', ({ key }: Keys) => questionKey(key, v.running), { preventDefault: false }),
        agentButton(h, {
          variant: v.running ? 'outline' : 'primary',
          height: 9,
          square: true,
          extra: [styles.send, !v.canSend && styles.sendOff],
        })
          .key('send')
          .attr('aria-label', v.running ? 'Stop the answer' : 'Send the question')
          .attr('aria-disabled', v.canSend ? undefined : 'true')
          .on('click', v.running ? Message.Stopped() : Message.Submitted())
          .children(v.running ? stopGlyph(h) : icon(h, { icon: ArrowUp, size: 16 })),
      ),
    );
