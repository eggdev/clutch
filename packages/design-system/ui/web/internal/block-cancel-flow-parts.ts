import {
  BEFORE_YOU_GO,
  DONE_FILL,
  HOLD_FILL,
  HOLD_NAME,
  NOTE_ID,
  PAUSE_CHOICES,
  PICKED_WASH,
  REASONS,
  STEP_NAMES,
  fill,
  monthsLabel,
  reasonOf,
} from '@repo/design-system/ui/block-cancel-flow-data';
import type { Reason } from '@repo/design-system/ui/block-cancel-flow-data';
import { defaultCancelHoldMs } from '@repo/design-system/ui/block-cancel-flow-options';
import { CancelMessage as Message } from '@repo/design-system/ui/block-cancel-flow-state';
import type { CancelModel } from '@repo/design-system/ui/block-cancel-flow-state';
import { blockCancelFlow as styles } from '@repo/design-system/ui/styles/block-cancel-flow';
import { button } from '@repo/design-system/ui/web/button';
import { icon } from '@repo/design-system/ui/web/icon';
import { css } from '@repo/design-system/ui/web/internal/agent-kit';
import { blockCancelFlowWeb as web } from '@repo/design-system/ui/web/internal/block-cancel-flow.stylex';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { textarea } from '@repo/design-system/ui/web/textarea';
import { toggleGroup } from '@repo/design-system/ui/web/toggle-group';
import type { Html } from 'effect/ui/html';
import { Check, CircleCheck, Info, Tag } from 'lucide';

type H = Html.H<typeof Message.Type>;

const ok = (h: H, px: 16 | 20) =>
  icon(h, {
    icon: CircleCheck,
    size: px,
    color: 'var(--success-fg)',
    className: css(px === 20 && styles.statusIcon),
  });

export const stepHeader = (h: H, model: CancelModel) =>
  h.ol
    .attr('aria-label', 'Progress')
    .class(css(styles.steps, web.steps))
    .children(
      STEP_NAMES.map((name, i) => {
        const done = i < model.step || (model.cancelled && i === 2);
        const active = i === model.step && !model.cancelled;
        return h.li
          .key(name)
          .attr('aria-current', active ? 'step' : undefined)
          .class(css(styles.stepItem))
          .children(
            h.span
              .style(done ? { backgroundColor: DONE_FILL } : {})
              .class(
                css(
                  styles.marker,
                  active && styles.markerOn,
                  done && styles.markerDone,
                  styles.markerText,
                  active && styles.markerOnText,
                  done && styles.markerDoneText,
                  web.tabular,
                ),
              )
              .children(done ? icon(h, { icon: Check, size: 12, strokeWidth: 3 }) : String(i + 1)),
            h.span.class(css(styles.stepName, active && styles.stepNameOn)).children(name),
            done ? h.span.class(css(blockChromeWeb.srOnly)).children('done') : '',
          );
      }),
    );

export const reasonStep = (h: H, model: CancelModel) =>
  h.div.children(
    h.h3.class(css(styles.heading)).children('Why are you cancelling?'),
    h.div
      .attr('role', 'group')
      .attr('aria-label', 'Reason')
      .class(css(styles.reasons))
      .children(
        REASONS.map((r) => {
          const picked = r.id === model.reason;
          const card = h.button
            .key(r.id)
            .attr('type', 'button')
            .attr('aria-pressed', picked ? 'true' : 'false')
            .class(
              css(
                styles.reason,
                picked && styles.reasonOn,
                blockChromeWeb.buttonReset,
                web.reason,
                picked && web.reasonOn,
              ),
            )
            .on('click', Message.PickedReason({ id: r.id }))
            .children(
              h.span.class(css(styles.reasonName)).children(r.title),
              h.span.class(css(styles.reasonNote)).children(r.description),
            );
          return picked ? card.style({ backgroundColor: PICKED_WASH }) : card;
        }),
      ),
    h.p
      .class(css(styles.hint))
      .children(icon(h, { icon: Info, size: 14 }), 'Nothing changes until the last step.'),
  );

const accepted = (h: H, r: Reason, model: CancelModel) =>
  h.div
    .attr('role', 'status')
    .class(css(styles.status))
    .children(
      ok(h, 20),
      h.div
        .class(css(styles.statusText))
        .children(
          h.h3.class(css(styles.heading)).children('Your plan is updated'),
          h.p.class(css(styles.statusBody)).children(fill(r.offer.done, model.pauseMonths)),
        ),
    );

const offering = (h: H, r: Reason, model: CancelModel) => {
  const { offer } = r;
  return h.div.children(
    h.h3
      .class(css(styles.offerTitle))
      .children(icon(h, { icon: Tag, size: 16, color: 'var(--accent)' }), offer.title),
    offer.kind === 'note'
      ? h.div.class(css(styles.note)).children(
          h.label.attr('for', NOTE_ID).class(css(styles.noteLabel)).children(offer.body),
          textarea(h)
            .attr('id', NOTE_ID)
            .attr('rows', '3')
            .attr('aria-label', 'What is missing')
            .value(model.note)
            .on('input', ({ value }: { readonly value: string }) => Message.EditedNote({ value })),
        )
      : h.p.class(css(styles.offerBody)).children(fill(offer.body, model.pauseMonths)),
    offer.kind === 'pause'
      ? h.div.class(css(styles.pause)).children(
          toggleGroup(h, {
            key: 'cancel-flow-pause',
            type: 'single',
            variant: 'pill',
            value: String(model.pauseMonths),
            onValueChange: (next) =>
              next === '' || globalThis.Array.isArray(next)
                ? undefined
                : Message.PickedPause({ months: Number(next) }),
            attrs: { 'aria-label': 'Pause length' },
            view: (g) =>
              g
                .root()
                .children(
                  PAUSE_CHOICES.map((n) =>
                    g.item(String(n), { label: monthsLabel(n) }).children(monthsLabel(n)),
                  ),
                ),
          }),
        )
      : '',
    offer.price === undefined
      ? ''
      : h.p
          .class(css(styles.price))
          .children(
            `${offer.price.label} `,
            h.span
              .class(css(styles.priceValue))
              .children(rollingNumber(h, { key: 'offer-price', text: offer.price.value })),
            ` ${offer.price.suffix}`,
          ),
    offer.kind === 'export' && model.exported
      ? h.p.attr('role', 'status').class(css(styles.exported)).children(ok(h, 16), offer.done)
      : '',
  );
};

export const offerStep = (h: H, r: Reason, model: CancelModel) =>
  model.accepted ? accepted(h, r, model) : offering(h, r, model);

export const confirmStep = (h: H, model: CancelModel) =>
  model.cancelled
    ? h.div
        .attr('role', 'status')
        .class(css(styles.status))
        .children(
          ok(h, 20),
          h.div
            .class(css(styles.statusText))
            .children(
              h.h3.class(css(styles.heading)).children('Your plan is cancelled'),
              h.p
                .class(css(styles.statusBody))
                .children(
                  'Your team keeps full access until Dec 1, 2026. We keep your data for 90 days after that.',
                ),
            ),
        )
    : h.div.children(
        h.h3.class(css(styles.heading)).children('Before you go'),
        h.ul
          .class(css(styles.list, web.list))
          .children(
            BEFORE_YOU_GO.map((line) => h.li.key(line).class(css(styles.item)).children(line)),
          ),
      );

const holdKey = ({ key }: { readonly key: string }) => key === 'Enter' || key === ' ';

const holdButton = (h: H, model: CancelModel, holdMs: number) =>
  button(h, { variant: 'destructive', className: css(web.hold) })
    .attr('aria-label', HOLD_NAME)
    .attr('aria-pressed', model.holding ? 'true' : 'false')
    .on('pointerdown', Message.HoldStarted())
    .on('pointerup', Message.HoldEnded())
    .on('pointerleave', Message.HoldEnded())
    .on('pointercancel', Message.HoldEnded())
    .on('blur', Message.HoldEnded())
    .on(
      'keydown',
      (e: { readonly key: string }) => (holdKey(e) ? Message.HoldStarted() : undefined),
      {
        preventDefault: true,
      },
    )
    .on('keyup', (e: { readonly key: string }) => (holdKey(e) ? Message.HoldEnded() : undefined))
    .children(
      h.span
        .attr('aria-hidden', 'true')
        .class(css(styles.holdFill, web.fill))
        .style({
          backgroundColor: HOLD_FILL,
          width: model.holding ? '100%' : '0%',
          transition: (() => {
            if (
              typeof window !== 'undefined' &&
              window.matchMedia('(prefers-reduced-motion: reduce)').matches
            ) {
              return 'none';
            }
            return model.holding ? `width ${holdMs}ms linear` : 'width 180ms ease-out';
          })(),
        }),
      h.span.class(css(styles.holdLabel)).children('Hold to cancel plan'),
    );

const ink = { color: 'var(--fg)' } as const;

export const footer = (h: H, model: CancelModel, holdMs = defaultCancelHoldMs) => {
  const reason = reasonOf(model.reason);
  let left;
  if (model.cancelled) {
    left = h.span.attr('aria-hidden', 'true');
  } else if (model.step === 0) {
    left = button(h, { variant: 'ghost', disabled: true, label: 'Back' });
  } else {
    left = button(h, { variant: 'ghost', label: 'Back', onPress: Message.WentBack() }).style(ink);
  }
  let right;
  if (model.cancelled) {
    right = button(h, {
      variant: 'secondary',
      label: 'Keep my plan',
      onPress: Message.Restarted(),
    });
  } else if (model.step === 0) {
    right = button(h, {
      disabled: model.reason === '',
      label: 'Continue',
      onPress: Message.Continued(),
    });
  } else if (model.step === 1) {
    if (model.accepted) {
      right = button(h, { variant: 'secondary', label: 'Done', onPress: Message.Restarted() });
    } else {
      const kind = reason?.offer.kind;
      const accept =
        kind === 'export'
          ? button(h, { label: reason?.offer.accept ?? 'Accept', onPress: Message.Exported() })
          : button(h, {
              disabled: kind === 'note' && model.note.trim() === '',
              label: fill(reason?.offer.accept ?? 'Accept', model.pauseMonths),
              onPress: Message.AcceptedOffer(),
            });
      right = h.div.class(css(styles.actions)).children(
        button(h, {
          variant: 'secondary',
          label: 'Continue to cancel',
          onPress: Message.Continued(),
        }),
        accept,
      );
    }
  } else {
    right = holdButton(h, model, holdMs);
  }
  return h.div.class(css(styles.footer)).children(left, right);
};
