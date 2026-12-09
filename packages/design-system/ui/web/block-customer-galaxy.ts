import { fill } from '@repo/design-system/ui/block-analytics';
import type {
  AccountStatus,
  BlockCustomerGalaxyOptions,
} from '@repo/design-system/ui/block-customer-galaxy-options';
import {
  BlockCustomerGalaxyMessage as Message,
  blockCustomerGalaxyEmit,
  blockCustomerGalaxyProps,
  blockCustomerGalaxySpec,
  blockCustomerGalaxyState,
  blockCustomerGalaxyView,
} from '@repo/design-system/ui/block-customer-galaxy-state';
import { STATUSES } from '@repo/design-system/ui/block-customer-galaxy-world';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { BlockRangePicker } from '@repo/design-system/ui/web/block-range-picker';
import { Icon } from '@repo/design-system/ui/web/icon';
import { StatusBody } from '@repo/design-system/ui/web/internal/block-analytics';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import {
  customerGalaxyCanvas,
  setGalaxyWorld,
} from '@repo/design-system/ui/web/internal/block-customer-galaxy-mount';
import { blockCustomerGalaxyWeb as web } from '@repo/design-system/ui/web/internal/block-customer-galaxy.stylex';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Maximize, Minus, Plus } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const nextIndex = (at: number, dir: number, len: number) => {
  if (at === -1) {
    return dir > 0 ? 0 : len - 1;
  }
  return (at + dir + len) % len;
};

const clampAccountIndex = (at: number, dir: number, len: number) => {
  if (at === -1) {
    return dir > 0 ? 0 : len - 1;
  }
  return Math.min(len - 1, Math.max(0, at + dir));
};

const stepAccountKey = (
  clusters: ReadonlyArray<{ readonly members: ReadonlyArray<number> }>,
  flown: { readonly members: ReadonlyArray<number> } | undefined,
  currentAccount: number,
  key: string,
): typeof Message.Type | undefined => {
  const list = clusters.length === 1 ? (clusters[0]?.members ?? []) : (flown?.members ?? []);
  if (list.length === 0) {
    return undefined;
  }
  const at = list.indexOf(currentAccount);
  const dir = key === 'ArrowDown' ? 1 : -1;
  const accountId = list[clampAccountIndex(at, dir, list.length)];
  return accountId === undefined ? undefined : Message.Pick({ account: accountId });
};

/** A status's role, or a cluster's categorical slot. */
const STATUS_FILL: Readonly<Record<AccountStatus, string>> = {
  healthy: 'var(--success-fg)',
  steady: 'var(--data-1-fill)',
  risk: 'var(--warning-fg)',
  leaving: 'var(--error-fg)',
};
const toneFill = (tone: { readonly status?: AccountStatus; readonly slot?: number }) =>
  tone.status === undefined ? `var(--data-${tone.slot ?? 1}-fill)` : STATUS_FILL[tone.status];

const Control = Html.component(blockCustomerGalaxySpec).make({
  ...blockCustomerGalaxyState,
  view: (h, model) => {
    const p = h.props;
    const v = blockCustomerGalaxyView(p, model);
    const { labels: words, clusters, flown, ranked, top, status, fmtMoney, fmtCount } = v;
    const titleId = h.id('customer-galaxy-title');
    const worldId = h.id('customer-galaxy-world');
    setGalaxyWorld(worldId, v.world);

    const onStageKey = ({ key }: { readonly key: string }) => {
      let msg: typeof Message.Type | undefined;
      if (key === 'Escape') {
        msg = Message.Back();
      } else if (key === '+' || key === '=') {
        msg = Message.Zoom({ dir: 'in' });
      } else if (key === '-') {
        msg = Message.Zoom({ dir: 'out' });
      } else if ((key === 'ArrowLeft' || key === 'ArrowRight') && clusters.length >= 2) {
        const at = clusters.findIndex((c) => c.key === model.cluster);
        const dir = key === 'ArrowRight' ? 1 : -1;
        const target = clusters[nextIndex(at, dir, clusters.length)];
        if (target !== undefined) {
          msg = Message.Fly({ cluster: target.key });
        }
      } else if (key === 'ArrowUp' || key === 'ArrowDown') {
        msg = stepAccountKey(clusters, flown, model.account, key);
      }
      return msg;
    };

    const zoomButton = (label: string, icon: typeof Minus, message: typeof Message.Type) =>
      h.button
        .key(label)
        .attrs({ type: 'button', 'aria-label': label })
        .class(
          css(
            blockChrome.button,
            blockChrome.outline,
            blockChromeWeb.buttonReset,
            blockChromeWeb.interactive,
            blockChromeWeb.hoverFill,
            web.zoomBtn,
          ),
        )
        .on('click', message)
        .children(Icon(h, { icon, size: 16 }));

    const header = h.header.class(css(web.header)).children(
      h.div
        .class(css(blockChrome.headerLead))
        .children(
          h.h2.attr('id', titleId).class(css(blockChrome.title)).children(p.title),
          p.subtitle === '' ? '' : h.p.class(css(blockChrome.subtitle)).children(p.subtitle),
        ),
      BlockRangePicker(h, {
        key: 'customer-galaxy-group',
        label: words.groupBy,
        options: v.groupOptions,
        value: v.group,
        onChange: (group) => Message.SetGroup({ group }),
      }),
    );
    if (p.status !== 'ready' || v.isEmpty) {
      return h.section
        .attr('aria-labelledby', titleId)
        .attr('aria-busy', p.status === 'loading' ? 'true' : 'false')
        .class(css(blockChrome.card), p.className)
        .children(
          header,
          StatusBody(h, {
            status: p.status,
            errorMessage: p.errorMessage,
            retry: p.canRetry ? Message.Retried() : undefined,
            empty: p.empty,
            isEmpty: v.isEmpty,
            labels: words,
            rows: 6,
            ready: () => h.div.key('none'),
          }),
        );
    }

    return h.section
      .attr('aria-labelledby', titleId)
      .class(css(blockChrome.card), p.className)
      .children(
        header,
        h.p
          .class(css(web.legend))
          .attr('aria-hidden', 'true')
          .children(
            ...STATUSES.map((name) =>
              h.span
                .key(name)
                .class(css(web.legendItem))
                .children(
                  h.span.class(css(web.legendDot)).style({ backgroundColor: STATUS_FILL[name] }),
                  v.statusWord[name],
                ),
            ),
            h.span
              .class(css(web.legendItem))
              .children(
                h.span.class(css(web.sizeDotSm)),
                h.span.class(css(web.sizeDotMd)),
                h.span.class(css(web.sizeDotLg)),
                words.sizeLegend,
              ),
          ),
        h.div.class(css(web.mainGrid)).children(
          h.div.class(css(web.stageWrap)).children(
            h.canvas
              .key('stage')
              .attrs({
                role: 'application',
                tabindex: '0',
                'aria-label': words.stageHelp,
              })
              .class(css(web.stageCanvas))
              .on('keydown', onStageKey, { preventDefault: true })
              .onMount(
                customerGalaxyCanvas({
                  world: worldId,
                  group: v.group,
                  cluster: model.cluster,
                  account: model.account,
                  yaw: model.yaw,
                  pitch: model.pitch,
                  zoom: model.zoom,
                }),
              ),
            h.p.class(css(web.hint)).children(words.hint),
            h.div
              .attrs({ role: 'group', 'aria-label': words.view })
              .class(css(web.zoomGroup))
              .children(
                zoomButton(words.zoomOut, Minus, Message.Zoom({ dir: 'out' })),
                zoomButton(words.zoomIn, Plus, Message.Zoom({ dir: 'in' })),
                zoomButton(words.fit, Maximize, Message.Back()),
              ),
          ),
          h.div.class(css(web.aside)).children(
            h.div
              .class(css(web.kpis))
              .children(
                h.div.children(
                  h.p.class(css(web.kpiLabel)).children(words.revenue),
                  h.p
                    .class(css(web.kpiValue))
                    .children(
                      RollingNumber(h, { key: 'cg-revenue', text: fmtMoney(v.totalRevenue) }),
                    ),
                ),
                h.div.children(
                  h.p.class(css(web.kpiLabel)).children(words.accounts),
                  h.p
                    .class(css(web.kpiValue))
                    .children(
                      RollingNumber(h, { key: 'cg-accounts', text: fmtCount(p.accounts.length) }),
                    ),
                ),
              ),
            BlockRangePicker(h, {
              key: 'customer-galaxy-rank',
              label: words.rankBy,
              options: [
                { value: 'revenue', label: words.rankRevenue },
                { value: 'accounts', label: words.accounts },
              ],
              value: model.rank,
              onChange: (rank) => Message.SetRank({ rank }),
            }),
            h.ul
              .class(css(web.rankList))
              .attr('aria-label', words.clustersRanked)
              .children(
                ...ranked.map((r) => {
                  const value = model.rank === 'revenue' ? r.c.revenue : r.c.count;
                  const active = model.cluster === r.c.key;
                  return h.li.key(r.c.key).children(
                    h.button
                      .attrs({
                        type: 'button',
                        'aria-pressed': active ? 'true' : 'false',
                        'aria-label': fill(words.rankRow, {
                          name: r.c.label,
                          revenue: fmtMoney(r.c.revenue),
                          count: fmtCount(r.c.count),
                        }),
                      })
                      .class(css(web.rankBtn))
                      .on('click', active ? Message.Back() : Message.Fly({ cluster: r.c.key }))
                      .children(
                        h.span.class(css(web.rankRow)).children(
                          h.span
                            .class(css(web.rankLabel, active && web.rankLabelActive))
                            .children(r.c.label),
                          h.span.class(css(web.rankVal)).children(
                            RollingNumber(h, {
                              key: `cg-rank-${r.c.key}`,
                              text: model.rank === 'revenue' ? fmtMoney(value) : fmtCount(value),
                            }),
                          ),
                        ),
                        h.span
                          .attr('aria-hidden', 'true')
                          .class(css(web.rankBar))
                          .style({
                            width: `${(value / top) * 100}%`,
                            backgroundColor: toneFill(r.tone),
                          }),
                      ),
                  );
                }),
              ),
          ),
        ),
        h.p.attr('role', 'status').class(css(web.status)).children(status),
        flown === undefined
          ? null
          : h.ol
              .class(css(blockChromeWeb.srOnly))
              .attr('aria-label', fill(words.largest, { name: flown.label }))
              .children(
                ...flown.members.slice(0, 12).map((id) => {
                  const a = p.accounts[id];
                  if (a === undefined) {
                    return null;
                  }
                  return h.li.key(`big-${id}`).children(
                    h.button
                      .attr('type', 'button')
                      .on('click', Message.Pick({ account: id }))
                      .children(
                        fill(words.accountRow, {
                          name: a.name,
                          revenue: fmtMoney(a.revenue),
                          status: v.statusWord[a.status].toLowerCase(),
                        }),
                      ),
                  );
                }),
              ),
      );
  },
});

/**
 * Every account as a dot sized by its revenue and colored by its health,
 * clustered by the grouping picked. Fly into a cluster, then step through
 * its largest accounts.
 */
export function BlockCustomerGalaxy<M>(h: Html.H<M>, options: BlockCustomerGalaxyOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: blockCustomerGalaxyProps(options),
    onEmit: blockCustomerGalaxyEmit(options),
  });
}
