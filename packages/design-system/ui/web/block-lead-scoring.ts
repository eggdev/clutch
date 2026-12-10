import type { BlockLeadScoringOptions } from '@repo/design-system/ui/block-lead-scoring-options';
import {
  BlockLeadScoringMessage as Message,
  blockLeadScoringEmit,
  blockLeadScoringProps,
  blockLeadScoringSpec,
  blockLeadScoringState,
  blockLeadScoringView,
} from '@repo/design-system/ui/block-lead-scoring-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { Button } from '@repo/design-system/ui/web/button';
import { Icon } from '@repo/design-system/ui/web/icon';
import { StatusBody } from '@repo/design-system/ui/web/internal/block-analytics';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockLeadScoringWeb as web } from '@repo/design-system/ui/web/internal/block-lead-scoring.stylex';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Check, ChevronDown, ChevronUp, RotateCw, Share2, Square } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const RING_STROKE = {
  good: 'var(--success-fill)',
  mid: 'var(--accent)',
  low: 'var(--warning-fill)',
} as const;

const RING_RADIUS = 15;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

const Control = Html.component(blockLeadScoringSpec).make({
  ...blockLeadScoringState,
  view: (h, model) => {
    const { props } = h;
    const v = blockLeadScoringView(props, model);
    const { l } = v;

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

    const ring = (
      id: string,
      score: number,
      band: 'good' | 'mid' | 'low',
      scoring: boolean,
      text: string,
    ) =>
      h.span
        .key(`ring-${id}`)
        .class(css(web.ringWrap, scoring && web.ringPending))
        .attr('aria-busy', scoring ? 'true' : undefined)
        .children(
          h.svg
            .attrs({ viewBox: '0 0 36 36', class: css(web.ringSvg), 'aria-hidden': 'true' })
            .children(
              h.circle.attrs({
                cx: '18',
                cy: '18',
                r: String(RING_RADIUS),
                fill: 'none',
                stroke: RING_STROKE[band],
                'stroke-width': '3',
                'stroke-linecap': 'round',
                'stroke-dasharray': String(RING_LENGTH),
                'stroke-dashoffset': String(RING_LENGTH * (1 - Math.max(0.02, score / 100))),
              }),
            ),
          h.span
            .attr('aria-hidden', 'true')
            .class(css(web.ringNum))
            .children(RollingNumber(h, { key: `score-${id}`, text: String(score) })),
          h.span.class(css(blockChromeWeb.srOnly)).children(text),
        );

    const detail = (lead: (typeof props.leads)[number], r: ReturnType<typeof v.lead>) =>
      h.div
        .key(`detail-${lead.id}`)
        .attr('id', h.id(`lead-${lead.id}-detail`))
        .attr('role', 'region')
        .attr('aria-label', r.whyText)
        .class(css(web.detailWrap))
        .children(
          lead.tags.length === 0
            ? undefined
            : h.ul
                .class(css(web.tagsList))
                .children(...lead.tags.map((t) => h.li.key(t).class(css(web.tagPill)).children(t))),
          h.dl.class(css(web.partsGrid)).children(
            ...v.factors.map((f, j) => {
              const val = lead.scores[j] ?? 0;
              return h.div.key(f.label).children(
                h.div
                  .class(css(web.partHead))
                  .children(
                    h.dt.class(css(web.partLabel)).children(f.label),
                    h.dd.class(css(web.partVal, blockChromeWeb.tabular)).children(String(val)),
                  ),
                h.div
                  .attr('aria-hidden', 'true')
                  .class(css(web.partTrack))
                  .children(
                    h.div
                      .class(css(web.partFill))
                      .style({ width: `${val}%`, backgroundColor: `var(--data-${f.slot}-fill)` }),
                  ),
              );
            }),
          ),
          h.div.class(css(web.sendRow)).children(
            Button(h, {
              variant: 'secondary',
              icon: r.sent ? Check : Share2,
              label: r.send,
              accessibleName: r.sendName,
              loading: r.sending,
              loadingLabel: r.sendingText,
              disabled: r.sent,
              onPress: Message.Send({ id: lead.id }),
            }).key(`send-${lead.id}`),
            r.sent && props.sentNote !== ''
              ? h.span.attr('role', 'status').class(css(web.sendStatus)).children(props.sentNote)
              : undefined,
          ),
        );

    const row = (lead: (typeof props.leads)[number]) => {
      const r = v.lead(lead);
      const isOpen = model.open === lead.id;
      return h.li
        .key(`lead-${lead.id}`)
        .class(css(web.rowItem))
        .children(
          h.button
            .attr('type', 'button')
            .attr('aria-expanded', isOpen ? 'true' : 'false')
            .attr('aria-controls', h.id(`lead-${lead.id}-detail`))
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
              h.span.class(css(web.avatar)).attr('aria-hidden', 'true').children(r.initials),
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
                .class(css(web.leadAge, blockChromeWeb.tabular, blockChromeWeb.nowrap))
                .children(r.age),
              ring(lead.id, r.score, r.band, lead.scoring, r.scoreText),
              h.span
                .attr('aria-hidden', 'true')
                .class(css(web.chevron))
                .children(Icon(h, { icon: isOpen ? ChevronUp : ChevronDown, size: 16 })),
            ),
          isOpen ? detail(lead, r) : undefined,
        );
    };

    return h.section
      .class(css(blockChrome.card, web.root), props.className)
      .attr('aria-labelledby', h.id('leads-title'))
      .attr('aria-busy', props.status === 'loading' ? 'true' : undefined)
      .on(
        'keydown',
        ({ key }: { readonly key: string }) =>
          key === 'Escape' && props.rescoring ? Message.Stopped() : undefined,
        { preventDefault: false },
      )
      .children(
        h.header.class(css(blockChrome.header, web.header)).children(
          h.div
            .class(css(blockChrome.headerLead))
            .children(
              h.h2
                .attr('id', h.id('leads-title'))
                .class(css(blockChrome.title))
                .children(props.title),
              props.status === 'ready'
                ? h.p.attr('role', 'status').class(css(blockChrome.subtitle)).children(v.summary)
                : undefined,
            ),
          h.div.class(css(web.headerActions)).children(
            h.div
              .attr('role', 'group')
              .attr('aria-label', l.sort)
              .class(css(web.sortGroup))
              .children(sortTab('score', l.byScore), sortTab('newest', l.byNewest)),
            Button(h, {
              variant: 'outline',
              icon: props.rescoring ? Square : RotateCw,
              label: props.rescoring ? l.stop : l.rescore,
              accessibleName: props.rescoring ? l.stop : l.rescoreName,
              disabled: props.status !== 'ready' || props.leads.length === 0,
              onPress: props.rescoring ? Message.Stopped() : Message.Rescore(),
            }).key('rescore'),
          ),
        ),
        StatusBody(h, {
          status: props.status,
          errorMessage: props.errorMessage,
          retry: props.canRetry ? Message.Retried() : undefined,
          empty: props.empty,
          isEmpty: props.leads.length === 0,
          labels: l,
          rows: 5,
          ready: () =>
            h.ul
              .attr('aria-label', l.leads)
              .class(css(web.list))
              .children(...v.order.map(row)),
        }),
      );
  },
});

/**
 * Inbound leads ranked by a score, each with the factors behind it and a send
 * to the sales tool. The caller scores the leads and answers rescore and send.
 */
export function BlockLeadScoring<M>(h: Html.H<M>, options: BlockLeadScoringOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: blockLeadScoringProps(options),
    onEmit: blockLeadScoringEmit(options),
  });
}
