import { toneColors } from '@repo/design-system/ui/agent-kit';
import {
  BENEFITS,
  CELL,
  GRID,
  ROOMS,
  STAGES,
  TIMES,
  WAITLIST,
} from '@repo/design-system/ui/block-ai-feature-launch-data';
import type { BlockAiFeatureLaunchOptions } from '@repo/design-system/ui/block-ai-feature-launch-options';
import {
  LaunchMessage as Message,
  launchSpec,
  launchState,
  launchView,
} from '@repo/design-system/ui/block-ai-feature-launch-state';
import { hueColors, withAlpha } from '@repo/design-system/ui/block-colors';
import { blockAiFeatureLaunch as styles } from '@repo/design-system/ui/styles/block-ai-feature-launch';
import { icon } from '@repo/design-system/ui/web/icon';
import { agentButton, css, srOnly } from '@repo/design-system/ui/web/internal/agent-kit';
import { blockAiFeatureLaunchWeb as web } from '@repo/design-system/ui/web/internal/block-ai-feature-launch.stylex';
import { switchControl } from '@repo/design-system/ui/web/switch';
import { Html } from 'effect/ui/html';
import { Check, Sparkles } from 'lucide';

type H = Html.H<typeof Message.Type>;
type View = ReturnType<typeof launchView>;

const cell = (h: H, kind: string, r: number, c: number, v: View) => {
  const free = kind === 'f';
  const base = [styles.cell, web.fade];
  if (!free) {
    return h.span
      .key(`cell-${r}-${c}`)
      .class(css(...base))
      .style({ backgroundColor: kind === 'b' ? CELL.booked : CELL.empty });
  }
  return h.span
    .key(`cell-${r}-${c}`)
    .class(css(...base, !v.filled && styles.cellFree))
    .style(
      v.filled
        ? { backgroundColor: CELL.filled, color: CELL.filledInk }
        : { backgroundColor: CELL.free, color: CELL.freeInk, borderColor: CELL.freeLine },
    )
    .children(v.filled ? icon(h, { icon: Check, size: 14 }) : 'Free');
};

const schedule = (h: H, v: View) =>
  h.div
    .attr('aria-hidden', 'true')
    .class(css(styles.schedule))
    .children(
      h.div
        .key('rooms')
        .class(css(styles.row))
        .children(
          h.span.key('spacer').class(css(styles.spacer)),
          ROOMS.map((room) => h.span.key(room).class(css(styles.roomLabel)).children(room)),
        ),
      TIMES.map((time, r) =>
        h.div
          .key(`time-${time}`)
          .class(css(styles.row))
          .children(
            h.span.class(css(styles.rowLabel)).children(time),
            (GRID[r] ?? '').split('').map((kind, c) => cell(h, kind, r, c, v)),
          ),
      ),
    );

const waitlist = (h: H, v: View) =>
  h.ul
    .key('waitlist')
    .attr('aria-hidden', 'true')
    .class(css(styles.waitlist, web.plain, web.fade))
    .style({ opacity: v.asking ? '1' : '0' })
    .children(
      WAITLIST.map((w, i) => {
        const yes = v.filled && i === 0;
        const answer = yes ? 'Yes!' : 'Me too';
        const hue = hueColors[w.hue];
        return h.li
          .key(`wait-${w.initial}`)
          .class(css(styles.waiter, web.fade))
          .style({
            backgroundColor: yes ? CELL.filled : CELL.waiter,
            color: yes ? CELL.filledInk : 'var(--fg-muted)',
            ...(v.filled && i > 0 ? { opacity: '0.6' } : {}),
          })
          .children(
            h.span
              .attr('aria-hidden', 'true')
              .class(css(styles.waiterAvatar))
              .style({ backgroundColor: withAlpha(hue.fill, 0.2), color: hue.ink })
              .children(w.initial),
            v.filled ? answer : h.span.class(css(web.pulse)).children('...'),
          );
      }),
    );

const dots = (h: H, v: View) =>
  h.div.class(css(styles.dots)).children(
    STAGES.map((s, i) => ({ s, i }))
      .filter(({ i }) => v.seen(i))
      .map(({ s, i }) =>
        h.button
          .key(`dot-${i}`)
          .attr('type', 'button')
          .attr('aria-label', `Show step ${i + 1} of ${v.steps}: ${s.title}`)
          .attr('aria-current', i === v.stage ? 'step' : undefined)
          .class(css(styles.dotButton, web.dotButton))
          .on('click', Message.Picked({ index: i }))
          .children(
            h.span
              .attr('aria-hidden', 'true')
              .class(css(styles.dot, web.grow))
              .style({
                backgroundColor: toneColors.blue.solid,
                opacity: i === v.stage ? '1' : '0.5',
                width: i === v.stage ? `${6 + v.progress * 26}px` : '6px',
              }),
          ),
      ),
  );

const Control = Html.component(launchSpec).make({
  ...launchState,
  view: (h, model) => {
    const v = launchView(model);
    return h.section
      .attr('aria-label', 'Feature launch card')
      .class(css(styles.card), h.props.className)
      .on('pointerenter', Message.Holding({ on: true }))
      .on('pointerleave', Message.Holding({ on: false }))
      .on('focusin', Message.Holding({ on: true }))
      .on('focusout', Message.Holding({ on: false }))
      .children(
        h.div.class(css(styles.stage)).children(schedule(h, v), waitlist(h, v)),
        h.div
          .class(css(styles.tour))
          .children(
            dots(h, v),
            h.span.class(css(styles.count, web.tabular)).children(`${v.stage + 1} of ${v.steps}`),
          ),
        h.div
          .class(css(styles.step))
          .attr('aria-live', 'off')
          .children(
            h.p
              .class(css(styles.stepTitle))
              .children(
                icon(h, { icon: Sparkles, size: 14, color: 'var(--accent)' }),
                STAGES[v.stage]?.title ?? '',
              ),
            h.p.class(css(styles.stepText)).children(STAGES[v.stage]?.text ?? ''),
          ),
        h.h2.class(css(styles.title)).children('Fill cancelled slots without a phone call'),
        h.p
          .class(css(styles.lead))
          .children(
            'Gap filler offers every freed slot to your waitlist, then books the first yes.',
          ),
        h.ul.class(css(styles.benefits, web.plain)).children(
          BENEFITS.map((b) =>
            h.li
              .key(b.text)
              .class(css(styles.benefit))
              .children(
                h.span
                  .attr('aria-hidden', 'true')
                  .class(css(styles.benefitTile))
                  .style({ backgroundColor: b.wash, color: b.ink })
                  .children(icon(h, { icon: b.icon, size: 14 })),
                b.text,
              ),
          ),
        ),
        h.div.class(css(styles.switchRow)).children(
          h.div
            .class(css(styles.switchLabel))
            .children(
              h.label
                .attr('for', 'launch-switch')
                .class(css(styles.switchTitle))
                .children('Turn on for my workspace'),
              h.span
                .attr('id', 'launch-hint')
                .class(css(styles.switchHint))
                .children('Only admins see this switch'),
            ),
          switchControl(h, {
            key: 'launch',
            id: 'launch-switch',
            checked: model.enabled,
            onCheckedChange: (on) => Message.Switched({ on }),
            attrs: { 'aria-describedby': 'launch-hint' },
          }),
        ),
        h.div
          .class(css(styles.actions))
          .children(
            model.note === ''
              ? h.p.key('note').attr('role', 'status').class(srOnly)
              : h.p.key('note').attr('role', 'status').class(css(styles.note)).children(model.note),
            agentButton(h, { variant: 'outline', height: 9, pad: 4, ink: true })
              .key('learn')
              .on('click', Message.Learned())
              .children('Learn more'),
            agentButton(h, { variant: 'primary', height: 9, pad: 4 })
              .key('try')
              .on('click', Message.Tried())
              .children('Try it now'),
          ),
      );
  },
});

/**
 * A launch card for a new assistant feature: a looping tour of a schedule that
 * fills a freed slot, three benefits, a switch to turn the feature on and a
 * button to try it. The tour advances on a beat that pauses while the pointer
 * or focus is on the card, and when a step dot is picked it starts from there.
 * Nothing is sent anywhere: "Try it now" and "Learn more" only say what they
 * would do.
 */
export function blockAiFeatureLaunch<M>(h: Html.H<M>, options: BlockAiFeatureLaunchOptions = {}) {
  const reducedMotion =
    options.reducedMotion ??
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.className === undefined ? {} : { className: options.className }),
      ...(options.beatMs === undefined ? {} : { beatMs: options.beatMs }),
      reducedMotion,
    },
  });
}
