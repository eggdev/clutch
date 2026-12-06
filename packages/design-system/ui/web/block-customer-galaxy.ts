import {
  GALAXY_GROUP_OPTIONS,
  GALAXY_HEALTHS,
  GALAXY_HEALTH_COLORS,
  GALAXY_N,
  fmtInt,
  galaxyAccounts,
  galaxyTotalRevenue,
  galaxyUsd,
} from '@repo/design-system/ui/block-customer-galaxy-data';
import type { BlockCustomerGalaxyOptions } from '@repo/design-system/ui/block-customer-galaxy-options';
import {
  BlockCustomerGalaxyMessage as Message,
  blockCustomerGalaxySpec,
  blockCustomerGalaxyState,
  blockCustomerGalaxyView,
} from '@repo/design-system/ui/block-customer-galaxy-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { BlockRangePicker } from '@repo/design-system/ui/web/block-range-picker';
import { Icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { customerGalaxyCanvas } from '@repo/design-system/ui/web/internal/block-customer-galaxy-mount';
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

const Control = Html.component(blockCustomerGalaxySpec).make({
  ...blockCustomerGalaxyState,
  view: (h, model) => {
    const { clusters, flown, ranked, top, status } = blockCustomerGalaxyView(model);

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

    return h.section
      .attr('aria-labelledby', 'customer-galaxy-title')
      .class(css(blockChrome.card))
      .children(
        h.header.class(css(web.header)).children(
          h.div
            .class(css(blockChrome.headerLead))
            .children(
              h.h2
                .attr('id', 'customer-galaxy-title')
                .class(css(blockChrome.title))
                .children('Every account at a glance'),
              h.p
                .class(css(blockChrome.subtitle))
                .children('Each dot is a clinic, sized by what it pays each month.'),
            ),
          BlockRangePicker(h, {
            key: 'customer-galaxy-group',
            label: 'Group accounts by:',
            options: GALAXY_GROUP_OPTIONS,
            value: model.group,
            onChange: (group) => Message.SetGroup({ group }),
          }),
        ),
        h.p
          .class(css(web.legend))
          .attr('aria-hidden', 'true')
          .children(
            ...GALAXY_HEALTHS.map((name) =>
              h.span
                .key(name)
                .class(css(web.legendItem))
                .children(
                  h.span
                    .class(css(web.legendDot))
                    .style({ backgroundColor: GALAXY_HEALTH_COLORS[name] }),
                  name,
                ),
            ),
            h.span
              .class(css(web.legendItem))
              .children(
                h.span.class(css(web.sizeDotSm)),
                h.span.class(css(web.sizeDotMd)),
                h.span.class(css(web.sizeDotLg)),
                'Size shows monthly revenue',
              ),
          ),
        h.div.class(css(web.mainGrid)).children(
          h.div.class(css(web.stageWrap)).children(
            h.canvas
              .key('stage')
              .attrs({
                role: 'application',
                tabindex: '0',
                'aria-label':
                  'Account map. Left and right fly between clusters, up and down step through accounts, plus and minus zoom, Escape goes back.',
              })
              .class(css(web.stageCanvas))
              .on('keydown', onStageKey, { preventDefault: true })
              .onMount(
                customerGalaxyCanvas({
                  group: model.group,
                  cluster: model.cluster,
                  account: model.account,
                  yaw: model.yaw,
                  pitch: model.pitch,
                  zoom: model.zoom,
                }),
              ),
            h.p.class(css(web.hint)).children('Drag to turn, click a cluster to fly in.'),
            h.div
              .attrs({ role: 'group', 'aria-label': 'View' })
              .class(css(web.zoomGroup))
              .children(
                zoomButton('Zoom out', Minus, Message.Zoom({ dir: 'out' })),
                zoomButton('Zoom in', Plus, Message.Zoom({ dir: 'in' })),
                zoomButton('Show every account', Maximize, Message.Back()),
              ),
          ),
          h.div.class(css(web.aside)).children(
            h.div
              .class(css(web.kpis))
              .children(
                h.div.children(
                  h.p.class(css(web.kpiLabel)).children('Monthly revenue'),
                  h.p
                    .class(css(web.kpiValue))
                    .children(
                      RollingNumber(h, { key: 'cg-revenue', text: galaxyUsd(galaxyTotalRevenue) }),
                    ),
                ),
                h.div.children(
                  h.p.class(css(web.kpiLabel)).children('Accounts'),
                  h.p
                    .class(css(web.kpiValue))
                    .children(RollingNumber(h, { key: 'cg-accounts', text: fmtInt(GALAXY_N) })),
                ),
              ),
            BlockRangePicker(h, {
              key: 'customer-galaxy-rank',
              label: 'Rank by',
              options: [
                { value: 'revenue', label: 'Revenue' },
                { value: 'accounts', label: 'Accounts' },
              ],
              value: model.rank,
              onChange: (rank) => Message.SetRank({ rank }),
            }),
            h.ul
              .class(css(web.rankList))
              .attr('aria-label', `Clusters ranked by ${model.rank}`)
              .children(
                ...ranked.map((r) => {
                  const value = model.rank === 'revenue' ? r.c.revenue : r.c.count;
                  const active = model.cluster === r.c.key;
                  return h.li.key(r.c.key).children(
                    h.button
                      .attrs({
                        type: 'button',
                        'aria-pressed': active ? 'true' : 'false',
                        'aria-label':
                          model.rank === 'revenue'
                            ? `${r.c.label} ${galaxyUsd(r.c.revenue)}, ${fmtInt(r.c.count)} accounts`
                            : `${r.c.label} ${fmtInt(r.c.count)}, ${galaxyUsd(r.c.revenue)} a month`,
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
                              text: model.rank === 'revenue' ? galaxyUsd(value) : fmtInt(value),
                            }),
                          ),
                        ),
                        h.span
                          .attr('aria-hidden', 'true')
                          .class(css(web.rankBar))
                          .style({ width: `${(value / top) * 100}%`, backgroundColor: r.color }),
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
              .attr('aria-label', `Largest accounts in ${flown.label}`)
              .children(
                ...flown.members.slice(0, 12).map((id) => {
                  const a = galaxyAccounts[id];
                  if (a === undefined) {
                    return null;
                  }
                  return h.li.key(`big-${id}`).children(
                    h.button
                      .attr('type', 'button')
                      .on('click', Message.Pick({ account: id }))
                      .children(
                        `${a.name}, ${galaxyUsd(a.revenue)} a month, ${a.health.toLowerCase()}`,
                      ),
                  );
                }),
              ),
      );
  },
});

export function BlockCustomerGalaxy<M>(h: Html.H<M>, options: BlockCustomerGalaxyOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
