import {
  CLINICS,
  LAYOUTS,
  ONLINE,
  SIDEBAR_HUE_RING,
} from '@repo/design-system/ui/block-sidebar-data';
import type { SidebarHue } from '@repo/design-system/ui/block-sidebar-data';
import type { BlockSidebarOptions } from '@repo/design-system/ui/block-sidebar-options';
import {
  BlockSidebarMessage as Message,
  blockSidebarSpec,
  blockSidebarState,
  blockSidebarView,
} from '@repo/design-system/ui/block-sidebar-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { DropdownMenu } from '@repo/design-system/ui/web/dropdown-menu';
import { Icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import {
  BracketKey,
  renderSidebarNav,
} from '@repo/design-system/ui/web/internal/block-sidebar-nav';
import {
  renderSidebarDocsPage,
  renderSidebarMailPage,
  renderSidebarStatsPage,
} from '@repo/design-system/ui/web/internal/block-sidebar-pages';
import { blockSidebarWeb as web } from '@repo/design-system/ui/web/internal/block-sidebar.stylex';
import { Sidebar } from '@repo/design-system/ui/web/sidebar';
import { Tabs } from '@repo/design-system/ui/web/tabs';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ChevronsUpDown, Menu, PanelLeft, X } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(blockSidebarSpec).make({
  ...blockSidebarState,
  view: (h, model) => {
    const { layout, meta, sections, current, clinic, crumbs, brandTitle } = blockSidebarView(model);
    const clinicName = clinic?.name ?? 'Harbour Street';

    const brandBadge = (letter: string, hue: SidebarHue) =>
      h.span
        .attr('aria-hidden', 'true')
        .class(css(web.brandBadge))
        .style({ borderColor: SIDEBAR_HUE_RING[hue] })
        .children(letter);

    const switcher = (folded: boolean) =>
      DropdownMenu(h, {
        key: `clinic-switcher-${folded ? 'folded' : 'full'}`,
        align: 'start',
        trigger: h.button
          .attr('type', 'button')
          .class(
            css(
              blockChromeWeb.buttonReset,
              blockChromeWeb.interactive,
              blockChromeWeb.hoverFill,
              web.switcherTrigger,
            ),
          )
          .children(
            brandBadge(clinic?.initial ?? 'H', clinic?.hue ?? 'blue'),
            folded
              ? h.span
                  .key('sw-name')
                  .class(css(blockChromeWeb.srOnly))
                  .children(`Switch clinic, now ${clinicName}`)
              : h.span
                  .key('sw')
                  .class(css(web.switcherMeta))
                  .children(
                    h.span
                      .class(css(web.switcherName, blockChromeWeb.truncate))
                      .children(clinicName),
                    h.span
                      .class(css(web.switcherDetail, blockChromeWeb.truncate))
                      .children(clinic?.detail ?? ''),
                  ),
            folded ? '' : Icon(h, { icon: ChevronsUpDown, size: 16 }),
          ),
        nodes: [
          {
            kind: 'radioGroup',
            value: model.clinic,
            onValueChange: (id: string) => Message.PickedClinic({ id }),
            nodes: CLINICS.map((c) => ({
              kind: 'radio',
              value: c.id,
              label: c.name,
              disabled: false,
              className: undefined,
            })),
          },
        ],
      });

    const header = (folded: boolean) =>
      h.div
        .class(css(web.navHeader))
        .children(
          layout === 'workspace'
            ? switcher(folded)
            : h.span
                .class(css(web.brandRow, folded && web.brandRowFolded))
                .children(
                  brandBadge('F', 'green'),
                  folded
                    ? ''
                    : h.span
                        .key('brand')
                        .class(css(web.brandName, blockChromeWeb.truncate))
                        .children(brandTitle),
                ),
        );

    const aside = Sidebar(h, {
      collapsed: model.folded,
      className: css(web.aside, model.folded && web.asideFolded),
    })
      .attr('role', 'complementary')
      .attr('aria-label', 'Sidebar')
      .children(
        header(model.folded),
        renderSidebarNav(h, model, sections, current, model.folded, `${brandTitle} navigation`),
      );

    const sheet = model.sheet
      ? h.div.key('sheet').children(
          h.div
            .attr('aria-hidden', 'true')
            .class(css(web.sheetBackdrop))
            .on('click', Message.ClosedSheet()),
          h.div
            .attr('role', 'dialog')
            .attr('aria-modal', 'true')
            .attr('aria-label', `${brandTitle} navigation`)
            .class(css(web.sheetPanel))
            .children(
              h.div.class(css(web.sheetHeader)).children(
                h.span.class(css(web.sheetTitle)).children(brandTitle),
                h.button
                  .attr('type', 'button')
                  .attr('aria-label', 'Close navigation')
                  .class(
                    css(
                      blockChrome.button,
                      blockChromeWeb.buttonReset,
                      blockChromeWeb.interactive,
                      blockChromeWeb.hoverFill,
                      web.iconButton,
                    ),
                  )
                  .on('click', Message.ClosedSheet())
                  .children(Icon(h, { icon: X, size: 16 })),
              ),
              header(false),
              renderSidebarNav(h, model, sections, current, false, `${brandTitle} navigation`),
            ),
        )
      : '';

    const topBar = h.div.class(css(web.topBar)).children(
      h.button
        .attr('type', 'button')
        .attr('aria-label', model.folded ? 'Unfold sidebar' : 'Fold sidebar')
        .attr('aria-pressed', model.folded ? 'true' : 'false')
        .attr('title', 'Fold sidebar ([)')
        .class(
          css(
            blockChrome.button,
            blockChromeWeb.buttonReset,
            blockChromeWeb.interactive,
            blockChromeWeb.hoverFill,
            web.iconButton,
            web.foldButton,
          ),
        )
        .on('click', Message.ToggledFold())
        .children(Icon(h, { icon: PanelLeft, size: 16 })),
      h.button
        .attr('type', 'button')
        .attr('aria-label', 'Open navigation')
        .attr('aria-expanded', model.sheet ? 'true' : 'false')
        .class(
          css(
            blockChrome.button,
            blockChromeWeb.buttonReset,
            blockChromeWeb.interactive,
            blockChromeWeb.hoverFill,
            web.iconButton,
            web.sheetButton,
          ),
        )
        .on('click', Message.ToggledSheet())
        .children(Icon(h, { icon: Menu, size: 16 })),
      h.nav
        .attr('aria-label', 'Breadcrumb')
        .class(css(web.breadcrumbNav))
        .children(
          h.ol.class(css(web.breadcrumbList)).children(
            crumbs.flatMap((c, i) => {
              const last = i === crumbs.length - 1;
              return [
                ...(i > 0
                  ? [
                      h.li
                        .key(`sep-${i}`)
                        .attr('aria-hidden', 'true')
                        .class(css(web.crumbSep))
                        .children('/'),
                    ]
                  : []),
                h.li
                  .key(`crumb-${i}-${c}`)
                  .attr('aria-current', last ? 'page' : undefined)
                  .class(css(blockChromeWeb.truncate, last ? web.crumbCurrent : web.crumbParent))
                  .children(c),
              ];
            }),
          ),
        ),
      h.ul
        .attr('aria-label', 'Online now')
        .class(css(web.onlineList))
        .children(
          ONLINE.map((p) =>
            h.li
              .key(p.initials)
              .attr('title', p.name)
              .children(
                h.span
                  .attr('aria-hidden', 'true')
                  .class(css(web.initialsBadge))
                  .style({ borderColor: SIDEBAR_HUE_RING[p.hue] })
                  .children(p.initials),
                h.span.class(css(blockChromeWeb.srOnly)).children(p.name),
              ),
          ),
        ),
    );

    let body: ReturnType<typeof renderSidebarMailPage>;
    if (layout === 'inbox') {
      body = renderSidebarMailPage(h, model, current);
    } else if (layout === 'docs') {
      body = renderSidebarDocsPage(h, model, current);
    } else {
      body = renderSidebarStatsPage(h, layout, sections, current, clinicName);
    }

    const frame = h.div
      .class(css(web.frame))
      .children(
        aside,
        h.div
          .class(css(web.mainCol))
          .children(topBar, h.main.attr('tabindex', '0').class(css(web.mainScroll)).children(body)),
        sheet,
      );

    return h.section
      .attr('aria-label', 'Sidebars')
      .class(css(blockChrome.card, web.card), h.props.className)
      .onMount(BracketKey({}))
      .children(
        Tabs(h, {
          key: 'sidebar-layouts',
          value: layout,
          onValueChange: (value) => Message.SetLayout({ layout: value }),
          tabs: LAYOUTS.map((l) => l.id),
          view: (t) =>
            t.root({ className: css(web.tabsRoot) }).children(
              h.div.class(css(web.headerRow)).children(
                h.div
                  .class(css(web.headerLead))
                  .children(
                    h.h2.class(css(blockChrome.title)).children('Sidebars'),
                    h.p.class(css(blockChrome.subtitle)).children(meta?.blurb ?? ''),
                  ),
                t
                  .list({
                    className: css(web.tabList, blockChromeWeb.noScrollbar),
                  })
                  .attr('aria-label', 'Sidebar layout')
                  .children(
                    LAYOUTS.map((l) =>
                      t.trigger(l.id, { className: css(web.tabTrigger) }).children(l.label),
                    ),
                  ),
              ),
              t.content(layout, { className: css(web.tabContent) })?.children(frame) ?? '',
            ),
        }),
      );
  },
});

export function BlockSidebar<M>(h: Html.H<M>, options: BlockSidebarOptions = {}) {
  return Control(h, { key: options.key, props: { className: options.className } });
}
