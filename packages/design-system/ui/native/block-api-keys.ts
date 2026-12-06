import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import {
  KEY_ICON,
  PILL,
  REVEAL_WASH,
  SCOPES,
  dayWord,
  formatDay,
  maskedSecret,
} from '@repo/design-system/ui/block-api-keys-data';
import type { ApiKey } from '@repo/design-system/ui/block-api-keys-data';
import type { BlockApiKeysOptions } from '@repo/design-system/ui/block-api-keys-options';
import {
  BlockApiKeysMessage as Message,
  blockApiKeysSpec,
  blockApiKeysState,
  keyView,
} from '@repo/design-system/ui/block-api-keys-state';
import { Checkbox } from '@repo/design-system/ui/native/checkbox';
import { Icon } from '@repo/design-system/ui/native/icon';
import { Input } from '@repo/design-system/ui/native/input';
import { IconButton, PillTabs, TextButton } from '@repo/design-system/ui/native/internal/agent-kit';
import {
  CodeRow,
  StatusPill,
  pillText,
} from '@repo/design-system/ui/native/internal/block-api-keys-parts';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { RollingNumber } from '@repo/design-system/ui/native/rolling-number';
import {
  blockApiKeys,
  blockApiKeysNative,
} from '@repo/design-system/ui/native/styles/block-api-keys';
import {
  blockApiKeysForm,
  blockApiKeysFormNative,
} from '@repo/design-system/ui/native/styles/block-api-keys-form';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ChevronDown, ChevronUp, CircleCheck, KeyRound, Plus, TriangleAlert } from 'lucide';

const Control = Native.component({ ...blockApiKeysSpec, reads: nativeThemeReads }).make({
  ...blockApiKeysState,
  view: (h, model) => {
    const { theme } = h.reads;
    const own = blockApiKeys(theme);
    const over = blockApiKeysNative(theme);
    const fm = blockApiKeysForm(theme);
    const formOver = blockApiKeysFormNative(theme);
    const mergedForm = <K extends keyof typeof fm & keyof typeof formOver>(name: K) => ({
      ...fm[name].view,
      ...formOver[name].view,
    });
    const chrome = blockChrome(theme);
    const merged = <K extends keyof typeof own & keyof typeof over>(name: K) => ({
      ...own[name].view,
      ...over[name].view,
    });
    const busy = model.creating || model.secret !== null;

    /** A text button of the page's own look: its label tells it apart from the others. */
    const looksButton = (
      look: 'secondary' | 'revoke',
      label: string,
      onPress: typeof Message.Type,
    ) => {
      const base = look === 'revoke' ? chrome.primary : chrome.secondary;
      const extra = look === 'revoke' ? fm.revokeNow : undefined;
      return Pressable(h, { onPress, props: { pressedStyle: { opacity: 0.85 } } })
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', label)
        .style({ ...chrome.button.view, ...own.h9.view, ...base.view, ...extra?.view })
        .children(
          h.text
            .style({
              ...chrome.button.text,
              ...chrome.semibold.text,
              ...base.text,
              ...extra?.text,
            })
            .children(look === 'revoke' ? 'Revoke now' : 'I saved it'),
        );
    };

    const form = h.view
      .key('form')
      .prop('accessibilityLabel', 'Create an API key')
      .style(fm.form.view)
      .children(
        h.view.style(mergedForm('formTop')).children(
          h.view.style(mergedForm('nameCol')).children(
            h.text.style(fm.fieldLabel.text).children('Key name'),
            Input(h)
              .prop('accessibilityLabel', 'Key name')
              .prop('placeholder', 'Front desk tablet')
              .prop('autoFocus', true)
              .prop('autoCorrect', false)
              .prop('autoCapitalize', 'none')
              .value(model.name)
              .on('input', ({ value }: { readonly value: string }) => Message.TypedName({ value }))
              .on('submit', () => Message.Submitted()),
            model.nameError
              ? h.text
                  .prop('accessibilityLiveRegion', 'assertive')
                  .style(fm.errorText.text)
                  .children('Name the key so you can tell it apart later.')
              : null,
          ),
          h.view.style(fm.envCol.view).children(
            h.text.style(fm.fieldLabel.text).children('Environment'),
            PillTabs(h, {
              key: 'api-keys-env',
              label: 'Environment',
              value: model.env,
              tabs: [
                { value: 'test', label: 'Test' },
                { value: 'live', label: 'Live' },
              ],
              raised: true,
              onChange: (value) => Message.PickedEnv({ value }),
            }),
          ),
        ),
        h.view.style(fm.fieldset.view).children(
          h.text.prop('accessibilityRole', 'header').style(fm.fieldLabel.text).children('Scopes'),
          h.view.style(fm.scopeGrid.view).children(
            SCOPES.map((scope) =>
              Checkbox(h, {
                key: `api-keys-scope-${scope.id}`,
                card: true,
                label: scope.id,
                description: scope.note,
                checked: model.scopes.includes(scope.id),
                onCheckedChange: (on) => Message.ToggledScope({ id: scope.id, on }),
              }),
            ),
          ),
          model.scopeError
            ? h.text
                .prop('accessibilityLiveRegion', 'assertive')
                .style(fm.errorText.text)
                .children('Pick at least one scope.')
            : null,
        ),
        h.view.style(fm.actions.view).children(
          TextButton(h, {
            label: 'Cancel',
            variant: 'ghost',
            onPress: Message.ClosedForm(),
          }),
          TextButton(h, {
            label: 'Create key from form',
            text: 'Create key',
            variant: 'primary',
            onPress: Message.Submitted(),
          }),
        ),
      );

    const reveal = (secret: { readonly name: string; readonly value: string }) =>
      h.view
        .key('reveal')
        .prop('accessibilityLabel', 'New secret')
        .style({ ...fm.reveal.view, backgroundColor: nativeColor(REVEAL_WASH) })
        .children(
          h.view
            .style(fm.revealTitle.view)
            .children(
              Icon(h, { icon: CircleCheck, size: 15, color: nativeColor(PILL.success.ink) }),
              h.text
                .prop('accessibilityRole', 'header')
                .style(fm.revealTitle.text)
                .children(`${secret.name} is ready`),
            ),
          h.text
            .style(fm.revealText.text)
            .children('Copy the secret now. Fernhill shows it only once.'),
          CodeRow(h, { key: 'api-keys-secret', text: secret.value, label: 'Copy secret' }),
          h.view
            .style(fm.revealEnd.view)
            .children(looksButton('secondary', 'I saved it', Message.SavedSecret())),
        );

    const row = (k: ApiKey) => {
      const open = model.expanded === k.id;
      const { idle, stale } = keyView(k);
      const dateText = {
        ...own.date.text,
        textAlign: 'left' as const,
      };
      return h.view
        .key(k.id)
        .style(own.row.view)
        .children(
          h.view.style(merged('rowTop')).children(
            h.view.style(own.rowLead.view).children(
              h.view.style(own.nameLine.view).children(
                h.text.style(own.keyName.text).children(k.name),
                StatusPill(h, k.env === 'live' ? 'success' : 'info').children(
                  pillText(h, k.env === 'live' ? 'success' : 'info').children(
                    k.env === 'live' ? 'Live' : 'Test',
                  ),
                ),
                stale
                  ? StatusPill(h, 'warning').children(
                      Icon(h, {
                        icon: TriangleAlert,
                        size: 12,
                        color: nativeColor(PILL.warning.ink),
                      }),
                      pillText(h, 'warning').children(`Unused for ${idle} days`),
                    )
                  : null,
              ),
              h.text.prop('selectable', true).style(own.masked.text).children(maskedSecret(k)),
              h.view
                .prop('accessibilityLabel', `Scopes of ${k.name}`)
                .style(own.scopes.view)
                .children(
                  k.scopes.map((scope) =>
                    h.view
                      .key(scope)
                      .style(own.tag.view)
                      .children(h.text.style(own.tag.text).children(scope)),
                  ),
                ),
            ),
            h.view.style(merged('rowRight')).children(
              h.view.style(merged('dates')).children(
                h.text
                  .style({
                    ...dateText,
                    ...(stale && { color: nativeColor(PILL.warning.ink) }),
                  })
                  .children(k.used === null ? 'Never used' : `Used ${dayWord(idle ?? 0)}`),
                h.text.style(dateText).children(`Created ${formatDay(k.created)}`),
              ),
              IconButton(h, {
                label: `${open ? 'Hide' : 'Show'} details for ${k.name}`,
                onPress: Message.ToggledRow({ id: k.id }),
                variant: 'ghost',
                px: 8,
              })
                .prop('accessibilityState', { expanded: open })
                .children(
                  Icon(h, { icon: open ? ChevronUp : ChevronDown, size: 16, color: theme.fgMuted }),
                ),
            ),
          ),
          open
            ? h.view.style(merged('details')).children(
                h.view
                  .style(merged('facts'))
                  .children(
                    h.view
                      .style(own.fact.view)
                      .children(
                        h.text.style(own.factTerm.text).children('Created by'),
                        h.text.style(own.factValue.text).children(k.creator),
                      ),
                    h.view
                      .style(own.fact.view)
                      .children(
                        h.text.style(own.factTerm.text).children('Calls, last 7 days'),
                        h.text
                          .style({ ...own.factValue.text, fontVariant: ['tabular-nums'] })
                          .children(k.calls.toLocaleString('en-US')),
                      ),
                  ),
                model.revoking === k.id
                  ? h.view.style(mergedForm('confirm')).children(
                      TextButton(h, {
                        label: `Keep ${k.name}`,
                        text: 'Keep key',
                        variant: 'ghost',
                        onPress: Message.KeptKey(),
                      }),
                      looksButton('revoke', `Revoke ${k.name} now`, Message.Revoked({ id: k.id })),
                    )
                  : TextButton(h, {
                      label: `Revoke ${k.name}`,
                      text: 'Revoke',
                      variant: 'outline',
                      onPress: Message.AskedRevoke({ id: k.id }),
                    }),
              )
            : null,
        );
    };

    let panel = null;
    if (model.creating) {
      panel = form;
    } else if (model.secret !== null) {
      panel = reveal(model.secret);
    }

    return h.view
      .key('api-keys')
      .prop('accessibilityLabel', 'API keys')
      .style({ ...chrome.card.view, ...own.card.view })
      .children(
        h.view.style(merged('head')).children(
          h.view
            .style(own.headLead.view)
            .children(
              h.view
                .style(own.titleRow.view)
                .children(
                  Icon(h, { icon: KeyRound, size: 14, color: nativeColor(KEY_ICON) }),
                  h.text
                    .prop('accessibilityRole', 'header')
                    .style(own.titleRow.text)
                    .children('API keys'),
                ),
              h.text
                .style(own.lede.text)
                .children(
                  'Keys act as your clinic group. Keep them on your server, never in a browser or in source control.',
                ),
            ),
          h.view.style(merged('headRight')).children(
            h.view
              .prop('accessible', true)
              .prop('accessibilityLiveRegion', 'polite')
              .prop('accessibilityLabel', `${model.keys.length} active`)
              .style(own.count.view)
              .children(
                h.text
                  .style({ ...own.countNumber.text, ...own.count.text })
                  .children(
                    RollingNumber(h, { key: 'api-keys-count', text: String(model.keys.length) }),
                  ),
                h.text.style(own.count.text).children('active'),
              ),
            TextButton(h, {
              label: 'Create key',
              variant: 'primary',
              icon: Plus,
              iconColor: theme.onAccent,
              disabled: busy,
              onPress: Message.OpenedForm(),
            }),
          ),
        ),
        panel,
        model.keys.length === 0
          ? h.text.style(own.empty.text).children('No keys yet. Create one to connect a tool.')
          : h.view
              .prop('accessibilityLabel', 'Keys')
              .style(own.list.view)
              .children(model.keys.map(row)),
        h.text
          .prop('accessibilityLiveRegion', 'polite')
          .style({ height: 0, width: 0, opacity: 0 })
          .children(model.notice),
      );
  },
});

/**
 * API keys: create a scoped key, copy its secret once, and revoke keys nobody
 * uses. The secret shows until the reader says they saved it, then it is masked.
 */
export function BlockApiKeys<M>(h: ThemedH<M>, options: BlockApiKeysOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
