import { app } from '@repo/design-system/fixtures/agent-apps';
import { toneColors } from '@repo/design-system/ui/agent-kit';
import {
  TEAMS,
  inTeam,
  installsText,
  searchAgents,
  whereName,
} from '@repo/design-system/ui/block-agent-gallery-data';
import type { Agent } from '@repo/design-system/ui/block-agent-gallery-data';
import { defaultGalleryBeatMs } from '@repo/design-system/ui/block-agent-gallery-options';
import type { AgentGalleryOptions } from '@repo/design-system/ui/block-agent-gallery-options';
import {
  GalleryMessage as Message,
  galleryState,
  gallerySpec,
} from '@repo/design-system/ui/block-agent-gallery-state';
import type { GalleryModel } from '@repo/design-system/ui/block-agent-gallery-state';
import { agentKit as kit } from '@repo/design-system/ui/styles/agent-kit';
import { blockAgentGallery as styles } from '@repo/design-system/ui/styles/block-agent-gallery';
import { textField } from '@repo/design-system/ui/styles/text-field';
import { icon } from '@repo/design-system/ui/web/icon';
import {
  appTile,
  pillTabs,
  agentButton,
  css,
  srOnly,
} from '@repo/design-system/ui/web/internal/agent-kit';
import { agentKitWeb as kitWeb } from '@repo/design-system/ui/web/internal/agent-kit.stylex';
import { FocusMover } from '@repo/design-system/ui/web/internal/block-agent-gallery-focus';
import {
  allowPanel,
  previewPanel,
  wherePanel,
} from '@repo/design-system/ui/web/internal/block-agent-gallery-panels';
import { blockAgentGalleryWeb as web } from '@repo/design-system/ui/web/internal/block-agent-gallery.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Check, Download, Star } from 'lucide';

type H = Html.H<typeof Message.Type>;
type Model = GalleryModel;
type Escape = (e: { readonly key: string }) => typeof Message.Type | undefined;

const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

const panel = (h: H, model: Model, a: Agent, escape: Escape) => {
  const { preview, flow } = model;
  if (preview?.id === a.id) {
    return previewPanel(h, a, preview, escape);
  }
  if (flow?.id !== a.id) {
    return null;
  }
  return flow.step === 'where' ? wherePanel(h, a, flow, escape) : allowPanel(h, a, flow, escape);
};

const actions = (h: H, model: Model, a: Agent) => {
  const where = model.installed[String(a.id)];
  return h.div.class(css(styles.actions)).children(
    agentButton(h, { variant: 'ghost', height: 9, pad: 3, ink: true })
      .key(`preview-${a.id}`)
      .attr('data-focus', `preview-${a.id}`)
      .attr('aria-label', `Preview ${a.name}`)
      .on('click', Message.Preview({ id: a.id }))
      .children('Preview'),
    where === undefined
      ? agentButton(h, { variant: 'outline', height: 9, pad: 3.5, ink: true })
          .key(`install-${a.id}`)
          .attr('data-focus', `install-${a.id}`)
          .attr('aria-label', `Install ${a.name}`)
          .on('click', Message.Install({ id: a.id }))
          .children('Install')
      : agentButton(h, { variant: 'outline', height: 9, pad: 3.5, ink: true })
          .key(`installed-${a.id}`)
          .attr('data-focus', `install-${a.id}`)
          .attr('aria-label', `Installed in ${whereName(where)}. Remove ${a.name}`)
          .attr('title', `Installed in ${whereName(where)}. Select to remove.`)
          .on('click', Message.Remove({ id: a.id }))
          .children(icon(h, { icon: Check, size: 16, color: toneColors.green.solid }), 'Installed'),
  );
};

const card = (h: H, model: Model, a: Agent, escape: Escape) => {
  const open = panel(h, model, a, escape);
  const installed = model.installed[String(a.id)] === undefined ? 0 : 1;
  return h.li
    .key(`agent-${a.id}`)
    .class(css(styles.card))
    .children(
      h.div.class(css(styles.cardTop)).children(
        h.span
          .attr('aria-hidden', 'true')
          .class(css(styles.tiles))
          .children(
            a.apps.map((id, i) =>
              appTile(h, app(id), 5, false, true)
                .key(`tile-${a.id}-${id}`)
                .class(css(kit.tile, kit.tile5, i < a.apps.length - 1 && styles.overlap)),
            ),
          ),
        h.span.class(css(styles.model)).children(a.model),
      ),
      h.h3.class(css(styles.name)).children(a.name),
      h.p.class(css(styles.desc)).children(a.desc),
      open ??
        h.div
          .class(css(styles.foot))
          .children(
            h.p
              .class(css(styles.stats, web.tabular))
              .children(
                h.span.class(srOnly).children('Rated'),
                h.span
                  .class(css(styles.stat))
                  .children(
                    icon(h, { icon: Star, size: 14, color: toneColors.pink.solid }),
                    a.rating.toFixed(1),
                  ),
                h.span
                  .class(css(styles.stat))
                  .children(
                    icon(h, { icon: Download, size: 14 }),
                    installsText(a.installs + installed),
                  ),
                h.span.class(srOnly).children('installs'),
              ),
            actions(h, model, a),
          ),
    );
};

const top = (h: H, model: Model, searched: ReadonlyArray<Agent>, escape: Escape) => {
  const count = (team: string) => inTeam(searched, team).length;
  const onEscape = (key: string) =>
    model.query === '' ? escape({ key }) : Message.Query({ value: '' });
  return h.div.class(css(styles.top)).children(
    h.div.class(css(styles.topRow)).children(
      h.div
        .class(css(kit.headerText))
        .children(
          h.h2.class(css(kit.title, kitWeb.title)).children('Agent templates'),
          h.p
            .class(css(kit.sub))
            .children('Ready-made agents that work in the tools your clinic already uses.'),
        ),
      h.input
        .class(stylex.props(textField.field, styles.search, web.search).className ?? '')
        .attr('type', 'search')
        .attr('aria-label', 'Search agents or apps')
        .attr('placeholder', 'Search agents or apps')
        .attr('autocomplete', 'off')
        .value(model.query)
        .on('input', ({ value }: { readonly value: string }) => Message.Query({ value }))
        .on(
          'keydown',
          ({ key }: { readonly key: string }) => (key === 'Escape' ? onEscape(key) : undefined),
          { preventDefault: false },
        ),
    ),
    h.div.class(css(styles.tabsWrap)).children(
      pillTabs(h, {
        key: 'gallery-teams',
        label: 'Team',
        value: model.tab,
        tabs: [
          { value: 'all', label: 'All', count: count('all') },
          ...TEAMS.map((t) => ({ value: t, label: t, count: count(t) })),
        ],
        onChange: (v) => Message.Tab({ value: v }),
        bar: styles.tabsBar,
        pill: [kit.pillTall, styles.tabsPill],
      }),
    ),
  );
};

const body = (h: H, model: Model, shown: ReadonlyArray<Agent>, escape: Escape) =>
  h.div
    .class(css(styles.body))
    .onMount(FocusMover({ seq: model.focusSeq, target: model.focusTarget }))
    .children(
      shown.length === 0
        ? h.div
            .class(css(styles.empty))
            .children(
              h.p
                .class(css(styles.emptyText))
                .children(
                  model.query.trim() === ''
                    ? 'No agent in this team yet.'
                    : `No agent matches "${model.query.trim()}".`,
                ),
              agentButton(h, { variant: 'outline', height: 9, pad: 3.5, ink: true })
                .on('click', Message.ClearFilters())
                .children('Clear search and team'),
            )
        : h.ul
            .attr('aria-label', 'Agents')
            .class(css(styles.grid, web.grid))
            .children(shown.map((a) => card(h, model, a, escape))),
    );

const Control = Html.component(gallerySpec).make({
  ...galleryState,
  view: (h, model) => {
    const searched = searchAgents(model.query);
    const shown = inTeam(searched, model.tab);
    const open = model.preview !== null || model.flow !== null;
    const escape: Escape = ({ key }) => (key === 'Escape' && open ? Message.Close() : undefined);
    return h.section
      .attr('aria-label', 'Agent gallery')
      .class(css(kit.surface, web.container), h.props.className)
      .on('keydown', escape, { preventDefault: false })
      .children(
        top(h, model, searched, escape),
        body(h, model, shown, escape),
        h.p
          .attr('role', 'status')
          .class(srOnly)
          .children(`${plural(shown.length, 'agent')}. ${model.note}`),
      );
  },
});

/**
 * Search ready-made agents by team, preview a sample run and install one in two
 * steps: where, then which apps it may use. Nothing is installed for real. A
 * sample run, an Allow and an install each take a few Effect sleeps, and Back,
 * Cancel or Escape ends the open panel at once.
 */
export function agentGallery<M>(h: Html.H<M>, options: AgentGalleryOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      beatMs: options.beatMs ?? defaultGalleryBeatMs,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
  });
}
