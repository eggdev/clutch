import {
  DELIVERY_GREEN,
  DELIVERY_GREEN_BORDER,
  DELIVERY_ITEMS,
  DELIVERY_NOTES,
  DELIVERY_STEPS,
  LAST_DELIVERY_STAGE,
} from '@repo/design-system/ui/block-delivery-tracker-data';
import type { BlockDeliveryTrackerOptions } from '@repo/design-system/ui/block-delivery-tracker-options';
import {
  BlockDeliveryTrackerMessage as Message,
  blockDeliveryTrackerSpec,
  blockDeliveryTrackerState,
  blockDeliveryTrackerView,
} from '@repo/design-system/ui/block-delivery-tracker-state';
import { Button } from '@repo/design-system/ui/web/button';
import { Icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import {
  ContactFocus,
  SupplyArt,
} from '@repo/design-system/ui/web/internal/block-delivery-tracker-art';
import { blockDeliveryTrackerWeb as web } from '@repo/design-system/ui/web/internal/block-delivery-tracker.stylex';
import { RadioGroup } from '@repo/design-system/ui/web/radio-group';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Check, MapPin, MessageSquare, Phone, RefreshCw, Truck, X } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const stop = (i: number) => `${i * 25}%`;

function stepSrText(i: number, current: number): string {
  if (i < current) {
    return ', done';
  }
  if (i === current) {
    return ', latest';
  }
  return ', to come';
}

const Control = Html.component(blockDeliveryTrackerSpec).make({
  ...blockDeliveryTrackerState,
  view: (h, model) => {
    const { stage, shown } = blockDeliveryTrackerView(model);

    const header = h.header.class(css(web.header)).children(
      h.div
        .attrs({ 'aria-live': 'polite', 'aria-atomic': 'true' })
        .class(css(web.headerTitleWrap))
        .children(
          h.h2.attr('id', 'delivery-tracker-title').class(css(web.title)).children(stage.title),
          h.p.class(css(web.subtitle)).children(stage.detail),
        ),
      h.div.class(css(web.etaWrap)).children(
        h.p.class(css(web.subtitle)).children(stage.label),
        RollingNumber(h, {
          key: 'delivery-tracker-eta',
          text: stage.eta,
          className: css(web.etaNum),
        }),
        h.p.class(css(web.etaWindow)).children(stage.window),
      ),
    );

    const track = h.div.class(css(web.trackWrap)).children(
      h.div.class(css(web.trackInner)).children(
        h.div
          .attr('aria-hidden', 'true')
          .class(css(web.railBox))
          .children(
            h.span.key('rail').class(css(web.rail)),
            h.span
              .key('fill')
              .class(css(web.fill))
              .style({ width: stop(model.stage), backgroundColor: DELIVERY_GREEN }),
            DELIVERY_STEPS.map((_, i) =>
              i === model.stage
                ? ''
                : h.span
                    .key(`stop-${i}`)
                    .class(css(web.stop, i >= model.stage && web.stopPending))
                    .style({
                      left: stop(i),
                      ...(i < model.stage
                        ? { backgroundColor: DELIVERY_GREEN, color: '#ffffff' }
                        : {}),
                    })
                    .children(i < model.stage ? Icon(h, { icon: Check, size: 12 }) : ''),
            ),
            h.span
              .key('marker')
              .class(css(web.marker))
              .style({
                left: stop(model.stage),
                borderColor: DELIVERY_GREEN_BORDER,
                color: DELIVERY_GREEN,
              })
              .children(Icon(h, { icon: Truck, size: 16 })),
          ),
        h.ol.class(css(web.stepsList)).children(
          DELIVERY_STEPS.map((name, i) =>
            h.li
              .key(name)
              .attr('aria-current', i === model.stage ? 'step' : undefined)
              .class(css(web.stepItem, i <= model.stage && web.stepItemReached))
              .children(
                h.span.class(css(i === model.stage && web.stepCurrentText)).children(name),
                h.span.class(css(blockChromeWeb.srOnly)).children(stepSrText(i, model.stage)),
              ),
          ),
        ),
      ),
    );

    const updates = h.section
      .attr('aria-labelledby', 'delivery-tracker-updates')
      .class(css(web.updatesSection))
      .children(
        h.div.class(css(web.updatesHeader)).children(
          h.h3
            .attr('id', 'delivery-tracker-updates')
            .class(css(web.sectionTitle))
            .children('Updates'),
          Button(h, {
            variant: 'outline',
            size: 'sm',
            onPress: Message.PlayedNext(),
          }).children(
            Icon(h, { icon: RefreshCw, size: 16 }),
            model.stage >= LAST_DELIVERY_STAGE ? 'Replay from the order' : 'Play the next update',
          ),
        ),
        h.ol.class(css(web.updatesList)).children(
          shown.map((u, i) => {
            const latest = i === 0;
            return h.li.key(u.text).children(
              h.div.class(css(web.updateRow)).children(
                h.span
                  .attr('aria-hidden', 'true')
                  .class(css(web.updateRail))
                  .children(
                    h.span
                      .class(css(latest ? web.updateDotLatest : web.updateDotOld))
                      .style(latest ? { backgroundColor: DELIVERY_GREEN } : {}),
                    i < shown.length - 1 ? h.span.class(css(web.updateLine)) : '',
                  ),
                h.span
                  .class(css(web.updateCopy))
                  .children(
                    h.span
                      .class(css(web.updateText, latest && web.updateTextLatest))
                      .children(u.text),
                    h.span.class(css(web.etaWindow)).children(u.when),
                  ),
              ),
            );
          }),
        ),
        h.p.class(css(web.etaWindow)).children(`Last checked ${stage.checked}`),
      );

    const contactPanel = h.div
      .key('contact-panel')
      .attrs({ role: 'region', 'aria-label': 'Contact the courier' })
      .class(css(web.contactPanel))
      .on('keydown', ({ key }: { readonly key: string }) => {
        let msg: typeof Message.Type | undefined;
        if (key === 'Escape') {
          msg = Message.ClosedContact();
        }
        return msg;
      })
      .children(
        h.div.class(css(web.contactHeader)).children(
          h.div.children(
            h.p.class(css(web.sectionTitle)).children('Dani Hartwell, Swiftway Couriers'),
            h.p.class(css(web.etaWindow)).children('Van 7, Whitby depot'),
          ),
          Button(h, {
            variant: 'ghost',
            size: 'icon-sm',
            onPress: Message.ClosedContact(),
          })
            .attr('aria-label', 'Close contact options')
            .children(Icon(h, { icon: X, size: 16 })),
        ),
        h.div.class(css(web.contactActions)).children(
          Button(h, {
            variant: 'outline',
            size: 'sm',
            onPress: Message.Called(),
          })
            .key('call')
            .attr('data-first', '')
            .children(Icon(h, { icon: Phone, size: 16 }), 'Call'),
          Button(h, {
            variant: 'outline',
            size: 'sm',
            onPress: Message.Messaged(),
          })
            .key('message')
            .children(Icon(h, { icon: MessageSquare, size: 16 }), 'Message'),
        ),
        h.div.class(css(web.notesGroup)).children(
          h.p
            .attr('id', 'delivery-tracker-note')
            .class(css(web.etaWindow))
            .children('Note for the driver'),
          RadioGroup(h, {
            key: 'delivery-tracker-note',
            value: model.note,
            attrs: { 'aria-labelledby': 'delivery-tracker-note' },
            onValueChange: (note) => Message.PickedNote({ note }),
            view: (g) =>
              g
                .root({})
                .children(
                  DELIVERY_NOTES.map((n) =>
                    h.label.key(n).class(css(web.noteLabel)).children(g.item(n, {}), n),
                  ),
                ),
          }),
        ),
        h.div.class(css(web.contactFooter)).children(
          h.p.attr('role', 'status').class(css(web.etaWindow)).children(model.status),
          Button(h, {
            size: 'sm',
            disabled: model.sent,
            onPress: Message.SentNote(),
          }).children(model.sent ? 'Note sent' : 'Send note'),
        ),
      );

    const aside = h.aside
      .attr('aria-label', 'Order details')
      .class(css(web.aside))
      .children(
        h.div.class(css(web.itemsGroup)).children(
          h.h3.class(css(web.sectionTitle)).children('From Lindengrove Medical Supply'),
          h.ul.class(css(web.itemsList)).children(
            DELIVERY_ITEMS.map((item) =>
              h.li
                .key(item.name)
                .class(css(web.itemRow))
                .children(
                  h.span.class(css(web.itemThumb)).children(SupplyArt(h, item.kind)),
                  h.span
                    .class(css(web.itemText))
                    .children(
                      h.span
                        .class(css(web.updateText, blockChromeWeb.truncate))
                        .children(item.name),
                      h.span.class(css(web.etaWindow)).children(item.note),
                    ),
                ),
            ),
          ),
        ),
        h.div
          .class(css(web.addressRow))
          .children(
            Icon(h, { icon: MapPin, size: 16 }),
            h.address
              .class(css(web.address))
              .children(
                h.span
                  .class(css(web.updateText, web.updateTextLatest))
                  .children('Fernhill, Harbour Street clinic'),
                h.span.class(css(web.subtitle)).children('4 Quayside, Whitby YO21 1DH'),
              ),
          ),
        h.div
          .class(css(web.contactBox, model.contact && web.contactBoxOpen))
          .onMount(ContactFocus({ open: model.contact, token: model.toggled }))
          .children(
            model.contact
              ? contactPanel
              : Button(h, {
                  variant: 'ghost',
                  className: css(web.fullBtn),
                  onPress: Message.OpenedContact(),
                })
                  .key('contact-open')
                  .attrs({ 'data-open-contact': '', 'aria-expanded': 'false' })
                  .children(Icon(h, { icon: Phone, size: 16 }), 'Contact the courier'),
          ),
      );

    return h.section
      .attr('aria-labelledby', 'delivery-tracker-title')
      .class(css(web.root))
      .children(header, track, h.div.class(css(web.bodyGrid)).children(updates, aside));
  },
});

export function BlockDeliveryTracker<M>(h: Html.H<M>, options: BlockDeliveryTrackerOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
