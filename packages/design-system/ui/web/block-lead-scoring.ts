import { hueColors, withAlpha } from '@repo/design-system/ui/block-colors';
import {
  LEADS,
  LEAD_PARTS,
  LEAD_STRONG,
  leadAgeLabel,
  leadOverall,
  leadRingTone,
} from '@repo/design-system/ui/block-lead-scoring-data';
import type { Lead } from '@repo/design-system/ui/block-lead-scoring-data';
import type { BlockLeadScoringOptions } from '@repo/design-system/ui/block-lead-scoring-options';
import {
  BlockLeadScoringMessage as Message,
  blockLeadScoringSpec,
  blockLeadScoringState,
} from '@repo/design-system/ui/block-lead-scoring-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { Button } from '@repo/design-system/ui/web/button';
import { Icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockLeadScoringWeb as web } from '@repo/design-system/ui/web/internal/block-lead-scoring.stylex';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Check, ChevronDown, ChevronUp, RotateCw, Share2 } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const RING_STROKE = {
  good: 'var(--success-fill)',
  mid: 'var(--info-fill)',
  low: 'var(--warning-fill)',
} as const;

const Control = Html.component(blockLeadScoringSpec).make({
  ...blockLeadScoringState,
  view: (h, model) => {
    const rescoring = model.mode === 'rescoring';
    const scores = model.parts.map(leadOverall);
    const strong = scores.filter((s) => s >= LEAD_STRONG).length;
    const subtitle = rescoring
      ? `Rescoring ${LEADS.length} leads`
      : `${LEADS.length} new this week, ${strong} strong fits`;
    const reached = (i: number) => !rescoring || i < model.reached;

    const sortTab = (by: 'score' | 'newest', label: string) =>
      h.button
        .key(`sort-${by}`)
        .attr('type', 'button')
        .attr('aria-pressed', model.sort === by ? 'true' : 'false')
        .class(
          css(
            web.sortTab,
            blockChromeWeb.buttonReset,
            blockChromeWeb.interactive,
            model.sort === by ? web.sortTabActive : blockChromeWeb.hoverInk,
          ),
        )
        .on('click', Message.Sort({ by }))
        .children(label);

    const ring = (score: number, key: string, pending: boolean) => {
      const radius = 15;
      const circumference = 2 * Math.PI * radius;
      const stroke = RING_STROKE[leadRingTone(score)];
      return h.span
        .key(`ring-${key}`)
        .class(css(web.ringWrap, pending && web.ringPending))
        .children(
          h.svg
            .attrs({
              viewBox: '0 0 36 36',
              class: css(web.ringSvg),
              'aria-hidden': 'true',
            })
            .children(
              h.circle.attrs({
                cx: '18',
                cy: '18',
                r: String(radius),
                fill: 'none',
                stroke,
                'stroke-width': '3',
                'stroke-linecap': 'round',
                'stroke-dasharray': String(circumference),
                'stroke-dashoffset': String(circumference * (1 - Math.max(0.02, score / 100))),
              }),
            ),
          RollingNumber(h, {
            key: `score-${key}`,
            text: String(score),
            className: css(web.ringNum),
          }),
          h.span.class(css(blockChromeWeb.srOnly)).children(`Score ${score} out of 100.`),
        );
    };

    const detail = (lead: Lead, i: number) => {
      const parts = model.parts[i] ?? [];
      const sent = model.sent.includes(lead.id);
      const sending = model.sending === lead.id;
      return h.div
        .key(`detail-${lead.id}`)
        .attr('id', `lead-${lead.id}-detail`)
        .attr('role', 'region')
        .attr('aria-label', `Why ${lead.name} scored ${scores[i] ?? 0}`)
        .class(css(web.detailWrap))
        .children(
          h.ul
            .class(css(web.tagsList))
            .children(...lead.tags.map((t) => h.li.key(t).class(css(web.tagPill)).children(t))),
          h.div.class(css(web.partsGrid)).children(
            ...LEAD_PARTS.map((p, j) => {
              const val = parts[j] ?? 0;
              return h.div.key(p.label).children(
                h.div
                  .class(css(web.partHead))
                  .children(
                    h.span.class(css(web.partLabel)).children(p.label),
                    h.span.class(css(web.partVal, blockChromeWeb.tabular)).children(String(val)),
                  ),
                h.div
                  .attr('aria-hidden', 'true')
                  .class(css(web.partTrack))
                  .children(
                    h.div
                      .class(css(web.partFill))
                      .style({ width: `${val}%`, backgroundColor: p.color }),
                  ),
              );
            }),
          ),
          h.div.class(css(web.sendRow)).children(
            Button(h, {
              variant: 'default',
              onPress: Message.Send({ id: lead.id }),
              className: css(web.sendBtn, (sent || sending) && web.sendBtnDim),
            })
              .key(`send-${lead.id}`)
              .attr(
                'aria-label',
                sent ? `${lead.name} was sent to Pipeway` : `Send ${lead.name} to Pipeway`,
              )
              .attr('aria-disabled', sent || sending || rescoring ? 'true' : undefined)
              .children(
                Icon(h, {
                  icon: sent ? Check : Share2,
                  size: 14,
                }),
                sent ? 'Sent to Pipeway' : 'Send to Pipeway',
              ),
            sent
              ? h.span
                  .attr('role', 'status')
                  .class(css(web.sendStatus))
                  .children('Deal created in the New leads stage')
              : '',
            sending
              ? h.span
                  .attr('role', 'status')
                  .class(css(web.sendStatus))
                  .children('Sending to Pipeway')
              : '',
          ),
        );
    };

    const row = (i: number, idx: number) => {
      const lead = LEADS[i];
      if (lead === undefined) {
        return null;
      }
      const isOpen = model.open === lead.id;
      const hue = hueColors[lead.hue];
      const isLast = idx === model.order.length - 1;
      return h.li
        .key(`lead-${lead.id}`)
        .class(css(web.rowItem, isLast && web.rowItemLast))
        .children(
          h.button
            .attr('type', 'button')
            .attr('aria-expanded', isOpen ? 'true' : 'false')
            .attr('aria-controls', `lead-${lead.id}-detail`)
            .class(
              css(
                web.rowBtn,
                blockChromeWeb.buttonReset,
                blockChromeWeb.interactive,
                blockChromeWeb.hoverFill,
              ),
            )
            .on('click', Message.Toggled({ id: lead.id }))
            .children(
              h.span
                .class(css(web.avatar))
                .attr('aria-hidden', 'true')
                .style({
                  backgroundColor: withAlpha(hue.fill, 0.18),
                  color: hue.ink,
                })
                .children(lead.initials),
              h.span
                .class(css(web.leadBody))
                .children(
                  h.span
                    .class(css(web.leadTop))
                    .children(
                      h.span.class(css(web.leadName)).children(lead.name),
                      h.span.class(css(web.leadRole)).children(lead.role),
                    ),
                  h.span.class(css(web.leadWhy)).children(lead.why),
                ),
              h.span
                .class(css(web.leadAge, blockChromeWeb.tabular))
                .children(leadAgeLabel(lead.age)),
              ring(scores[i] ?? 0, lead.id, !reached(i)),
              h.span
                .attr('aria-hidden', 'true')
                .class(css(web.chevron))
                .children(Icon(h, { icon: isOpen ? ChevronUp : ChevronDown, size: 16 })),
            ),
          isOpen ? detail(lead, i) : '',
        );
    };

    return h.section
      .class(css(blockChrome.card))
      .attr('aria-label', 'Lead scoring')
      .on(
        'keydown',
        ({ key }) => {
          let msg: typeof Message.Type | undefined;
          if (key === 'Escape' && model.mode !== 'idle') {
            msg = Message.Stopped();
          }
          return msg;
        },
        { preventDefault: false },
      )
      .children(
        h.header.class(css(blockChrome.header)).children(
          h.div
            .class(css(blockChrome.headerLead))
            .children(
              h.h2.class(css(blockChrome.title)).children('Inbound leads'),
              h.p.attr('role', 'status').class(css(blockChrome.subtitle)).children(subtitle),
            ),
          h.div.class(css(web.headerActions)).children(
            h.div
              .attr('role', 'group')
              .attr('aria-label', 'Sort leads')
              .class(css(web.sortGroup))
              .children(sortTab('score', 'Score'), sortTab('newest', 'Newest')),
            Button(h, {
              variant: 'outline',
              onPress: rescoring ? Message.Stopped() : Message.Rescore(),
              className: css(web.rescoreBtn),
            })
              .key('rescore')
              .attr('aria-label', rescoring ? 'Stop rescoring' : 'Rescore the leads')
              .attr('aria-disabled', model.mode === 'sending' ? 'true' : undefined)
              .children(Icon(h, { icon: RotateCw, size: 14 }), rescoring ? 'Rescoring' : 'Rescore'),
          ),
        ),
        h.ul
          .attr('aria-label', 'Leads')
          .class(css(web.list))
          .children(...model.order.map(row)),
      );
  },
});

export function BlockLeadScoring<M>(h: Html.H<M>, options: BlockLeadScoringOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
