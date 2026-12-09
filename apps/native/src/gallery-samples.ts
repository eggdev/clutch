import type { GalleryName } from '@repo/application/ui/gallery';
import { badgeVariants, galleryPalette, galleryIcons } from '@repo/application/ui/gallery';
import { Alert } from '@repo/design-system/ui/native/alert';
import { Badge } from '@repo/design-system/ui/native/badge';
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
  BreadcrumbEllipsis,
} from '@repo/design-system/ui/native/breadcrumb';
import { Button } from '@repo/design-system/ui/native/button';
import { ButtonGroup, ButtonGroupItem } from '@repo/design-system/ui/native/button-group';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from '@repo/design-system/ui/native/card';
import { ColorSwatch, ColorPalette } from '@repo/design-system/ui/native/color-swatch';
import { Empty } from '@repo/design-system/ui/native/empty';
import { EmptyState } from '@repo/design-system/ui/native/empty-state';
import { Icon } from '@repo/design-system/ui/native/icon';
import { Input } from '@repo/design-system/ui/native/input';
import { Kbd } from '@repo/design-system/ui/native/kbd';
import { SectionHeader } from '@repo/design-system/ui/native/section-header';
import { Spinner } from '@repo/design-system/ui/native/spinner';
import { Text } from '@repo/design-system/ui/native/text';
import { Textarea } from '@repo/design-system/ui/native/textarea';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Toggle } from '@repo/design-system/ui/native/toggle';
import { Typography } from '@repo/design-system/ui/native/typography';

import { galleryAvatar } from '@/src/gallery-avatar';
import { galleryAvatarGroup } from '@/src/gallery-avatar-group';
import { galleryChartPorts } from '@/src/gallery-chart-ports';
import { galleryChecks } from '@/src/gallery-checks';
import { galleryChoiceGroups } from '@/src/gallery-choice-groups';
import { galleryClipboard } from '@/src/gallery-clipboard';
import { galleryCombobox } from '@/src/gallery-combobox';
import { galleryDisclosures } from '@/src/gallery-disclosures';
import { galleryDrawer } from '@/src/gallery-drawer';
import { galleryFields } from '@/src/gallery-fields';
import { galleryGauge } from '@/src/gallery-gauge';
import { galleryIconButton } from '@/src/gallery-icon-button';
import { galleryInputGroup } from '@/src/gallery-input-group';
import { galleryIxIconStack } from '@/src/gallery-ix-icon-stack';
import { galleryIxIconTile } from '@/src/gallery-ix-icon-tile';
import { galleryMultiSelect } from '@/src/gallery-multi-select';
import { galleryNativeSelect } from '@/src/gallery-native-select';
import { galleryNotification } from '@/src/gallery-notification';
import { galleryOnboarding } from '@/src/gallery-onboarding';
import { galleryOverlays } from '@/src/gallery-overlays';
import { galleryPagination } from '@/src/gallery-pagination';
import { galleryRanges } from '@/src/gallery-ranges';
import { gallerySelect } from '@/src/gallery-select';
import { gallerySkeleton } from '@/src/gallery-skeleton';
import { gallerySpecialtyInputs } from '@/src/gallery-specialty-inputs';
import { galleryStatCard } from '@/src/gallery-stat-card';
import { galleryStatusIndicator } from '@/src/gallery-status-indicator';
import { gallerySteps } from '@/src/gallery-steps';
import { galleryTable } from '@/src/gallery-table';
import { galleryTabs } from '@/src/gallery-tabs';
import { galleryTimeline } from '@/src/gallery-timeline';
import { galleryUiPorts } from '@/src/gallery-ui-ports';

export function gallerySamples<M>(
  h: ThemedH<M>,
  press: M,
  pressed: boolean,
  onPressedChange: (value: boolean) => M,
) {
  return {
    ...gallerySpecialtyInputs(h),
    ...galleryRanges(h),
    ...galleryTable(h),
    ...galleryOverlays(h),
    ...galleryNativeSelect(h),
    ...gallerySkeleton(h),
    ...galleryStatusIndicator(h),
    ...gallerySelect(h),
    ...galleryAvatar(h),
    ...galleryMultiSelect(h),
    ...galleryAvatarGroup(h),
    ...galleryInputGroup(h),
    ...galleryIconButton(h),
    ...galleryCombobox(h),
    ...gallerySteps(h),
    ...galleryTimeline(h),
    ...galleryDrawer(h),
    ...galleryStatCard(h),
    ...galleryIxIconStack(h),
    ...galleryNotification(h),
    ...galleryIxIconTile(h),
    ...galleryGauge(h),
    ...galleryClipboard(h),
    ...galleryTabs(h),
    ...galleryPagination(h),
    ...galleryOnboarding(h),
    ...galleryDisclosures(h),
    ...galleryChecks(h),
    ...galleryFields(h),
    ...galleryChoiceGroups(h),
    ...galleryChartPorts(h),
    ...galleryUiPorts(h),
    alert: () =>
      h.view.style({ gap: 16, width: '100%', maxWidth: 480 }).children(
        Alert(h, {
          icon: galleryIcons.alert,
          title: 'Heads up',
          description: 'You can add components to your app using the CLI.',
        }),
        Alert(h, {
          variant: 'destructive',
          icon: galleryIcons.error,
          title: 'Error',
          description: 'Your session has expired. Please log in again.',
        }),
      ),
    'button-group': () =>
      h.view.style({ alignItems: 'flex-start', gap: 24 }).children(
        ButtonGroup(h).children(
          ...['Years', 'Months', 'Days'].map((label) =>
            Button(h, { variant: 'outline', label, onPress: press }).key(label),
          ),
        ),
        ButtonGroup(h, { orientation: 'vertical' })
          .style({ width: 160 })
          .children(
            ...['Top', 'Middle', 'Bottom'].map((label) =>
              Button(h, { variant: 'outline', label, onPress: press }).key(label),
            ),
          ),
        ButtonGroup(h, { attached: false }).children(
          ButtonGroupItem(h).children(
            Button(h, { variant: 'secondary', label: 'Cancel', onPress: press }),
          ),
          ButtonGroupItem(h).children(Button(h, { label: 'Save', onPress: press })),
        ),
      ),
    breadcrumb: () =>
      h.view
        .style({ gap: 24 })
        .children(
          Breadcrumb(h).children(
            BreadcrumbList(h).children(
              BreadcrumbItem(h).children(BreadcrumbLink(h, { href: '/' }).children('Home')),
              BreadcrumbSeparator(h),
              BreadcrumbItem(h).children(
                BreadcrumbLink(h, { href: '/gallery' }).children('Components'),
              ),
              BreadcrumbSeparator(h),
              BreadcrumbItem(h).children(BreadcrumbPage(h).children('Breadcrumb')),
            ),
          ),
          Breadcrumb(h).children(
            BreadcrumbList(h).children(
              BreadcrumbItem(h).children(BreadcrumbLink(h, { href: '/gallery' }).children('Docs')),
              BreadcrumbSeparator(h, { children: '/' }),
              BreadcrumbItem(h).children(BreadcrumbEllipsis(h)),
              BreadcrumbSeparator(h, { children: '/' }),
              BreadcrumbItem(h).children(BreadcrumbPage(h).children('Install')),
            ),
          ),
        ),
    input: () =>
      h.view
        .style({ gap: 16 })
        .children(
          Input(h)
            .prop('keyboardType', 'email-address')
            .prop('accessibilityLabel', 'Email')
            .placeholder('Email'),
          Input(h, { disabled: true })
            .prop('accessibilityLabel', 'Disabled')
            .placeholder('Disabled'),
          Input(h, { size: 'sm' })
            .prop('accessibilityLabel', 'Small input')
            .placeholder('Small input'),
          Input(h).prop('accessibilityLabel', 'Invalid value').value('Invalid value'),
        ),
    textarea: () =>
      h.view
        .style({ gap: 16 })
        .children(
          Textarea(h)
            .prop('accessibilityLabel', 'Message')
            .placeholder('Type your message here.')
            .prop('numberOfLines', 3),
          Textarea(h, { disabled: true })
            .prop('accessibilityLabel', 'Disabled notes')
            .placeholder('Disabled notes'),
          Textarea(h)
            .prop('accessibilityLabel', 'Notes')
            .style({ minHeight: 112 })
            .value('Ship the port before Friday.'),
        ),
    button: () =>
      h.view.style({ gap: 16 }).children(
        ...(['default', 'secondary', 'outline', 'ghost', 'destructive', 'link'] as const).map(
          (variant) =>
            h.view
              .style({ flexDirection: 'row', flexWrap: 'wrap', gap: 12 })
              .key(variant)
              .children(
                ...(['sm', 'default', 'lg'] as const).map((size) =>
                  Button(h, { variant, size, label: `${variant} ${size}`, onPress: press }).key(
                    size,
                  ),
                ),
                Button(h, { variant, size: 'icon', onPress: press, label: '+' }),
              ),
        ),
        h.view
          .style({ flexDirection: 'row', flexWrap: 'wrap', gap: 12 })
          .children(
            Button(h, { loading: true, label: 'Saving' }),
            Button(h, { disabled: true, label: 'Disabled' }),
            Button(h, { label: 'Custom width', onPress: press }),
          ),
      ),
    badge: () =>
      h.view
        .style({ flexDirection: 'column', gap: 16 })
        .children(
          h.view
            .style({ flexDirection: 'row', flexWrap: 'wrap', gap: 8 })
            .children(
              badgeVariants.map((variant) => Badge(h, { variant }).key(variant).children(variant)),
            ),
          h.view
            .style({ flexDirection: 'row', alignItems: 'center', gap: 8 })
            .children(
              ...(['sm', 'default', 'lg'] as const).map((size, i) =>
                Badge(h, { size, variant: 'primary' })
                  .key(size)
                  .children(['Small', 'Default', 'Large'][i]),
              ),
            ),
        ),
    card: () =>
      Card(h).children(
        CardHeader(h).children(
          CardTitle(h).children('Project activity'),
          CardDescription(h).children('Updates from your workspace.'),
        ),
        CardContent(h).children(Text(h).children('No recent updates.')),
        CardFooter(h).children(Button(h, { label: 'Refresh', small: true, onPress: press })),
      ),
    'color-swatch': () =>
      h.view
        .style({ flexDirection: 'column', gap: 24 })
        .children(
          ColorPalette(h, { colors: galleryPalette, showHex: true }),
          h.view
            .style({ flexDirection: 'row', alignItems: 'flex-end', gap: 16 })
            .children(
              ColorSwatch(h, { color: '#5e6ad2', size: 'sm' }),
              ColorSwatch(h, { color: '#5e6ad2', size: 'md', label: 'Medium' }),
              ColorSwatch(h, { color: '#5e6ad2', size: 'lg', label: 'Large', showHex: true }),
              ColorSwatch(h, { color: 'oklch(0.7 0.15 150)', size: 'lg', showHex: true }),
            ),
        ),
    empty: () =>
      h.view.children(
        Empty(h, {
          title: 'No results',
          icon: Icon(h, { icon: galleryIcons.empty, size: 24, color: h.reads.theme.fgMuted }),
          description: 'Try adjusting your search or filters.',
          action: Button(h, {
            label: 'Clear filters',
            variant: 'outline',
            small: true,
            onPress: press,
          }),
        }),
      ),
    'empty-state': () =>
      h.view.children(
        EmptyState(h, {
          title: 'No files yet',
          icon: Icon(h, { icon: galleryIcons.emptyState, size: 24, color: h.reads.theme.fgMuted }),
          description: 'Upload a file to get started.',
          action: Button(h, { label: 'Upload', small: true, onPress: press }),
        }),
        EmptyState(h, { title: 'Nothing here', description: 'This list has no items.' }),
        EmptyState(h, {
          tone: 'error',
          headingLevel: 3,
          title: 'Files did not load',
          icon: Icon(h, { icon: galleryIcons.error, size: 24, color: h.reads.theme.errorFg }),
          description: 'The connection dropped. Your files are safe.',
          action: Button(h, { label: 'Retry', variant: 'outline', small: true, onPress: press }),
        }),
      ),
    kbd: () =>
      h.view
        .style({ flexDirection: 'column', gap: 12 })
        .children(
          h.view
            .style({ flexDirection: 'row', alignItems: 'center', gap: 8 })
            .children(
              Kbd(h).children('⌘'),
              Kbd(h).children('K'),
              Text(h).children('Open the command menu'),
            ),
          h.view
            .style({ flexDirection: 'row', alignItems: 'center', gap: 8 })
            .children(
              Kbd(h).children('Shift'),
              Kbd(h).children('Enter'),
              Kbd(h).style({ fontSize: 16 }).children('Esc'),
            ),
        ),
    'section-header': () =>
      h.view.style({ flexDirection: 'column', gap: 32 }).children(
        SectionHeader(h, {
          title: 'Properties',
          size: 'lg',
          description: 'Manage the properties in your portfolio.',
          action: Button(h, { label: 'Add property', small: true, onPress: press }),
        }),
        SectionHeader(h, {
          title: 'Residents',
          size: 'md',
          description: 'Leases and move-in dates.',
        }),
        SectionHeader(h, { title: 'Recent activity', size: 'sm' }),
      ),
    spinner: () =>
      h.view
        .style({ flexDirection: 'row', alignItems: 'center', gap: 24 })
        .children(
          (['sm', 'md', 'lg', 'xl'] as const).map((size) => Spinner(h, { size }).key(size)),
        ),
    toggle: () =>
      h.view.style({ flexDirection: 'column', gap: 16 }).children(
        h.view
          .style({ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 12 })
          .children(
            Toggle(h, {
              key: 'bold',
              attrs: { 'aria-label': 'Toggle bold' },
              children: ['Bold'],
            }),
            Toggle(h, {
              key: 'italic',
              variant: 'outline',
              attrs: { 'aria-label': 'Toggle italic' },
              children: ['Italic'],
            }),
            Toggle(h, {
              key: 'small',
              size: 'sm',
              defaultPressed: true,
              attrs: { 'aria-label': 'Toggle small' },
              children: ['Small'],
            }),
            Toggle(h, {
              key: 'large',
              size: 'lg',
              attrs: { 'aria-label': 'Toggle large' },
              children: ['Large'],
            }),
            Toggle(h, {
              key: 'disabled',
              disabled: true,
              attrs: { 'aria-label': 'Toggle disabled' },
              children: ['Disabled'],
            }),
          ),
        h.view
          .style({ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 12 })
          .children(
            Toggle(h, {
              key: 'controlled',
              variant: 'outline',
              pressed,
              onPressedChange,
              attrs: { 'aria-label': 'Toggle controlled' },
              children: [pressed ? 'Controlled: on' : 'Controlled: off'],
            }),
          ),
      ),
    typography: () =>
      h.view
        .style({ flexDirection: 'column' })
        .children(
          Typography.H1(h).children('The Great Gatsby'),
          Typography.H2(h).children('The People of the Valley'),
          Typography.H3(h).children('Chapter One'),
          Typography.H4(h).children('Who gets the best'),
          Typography.P(h).children(
            "The king's ransom was paid in full, and the road was quiet for a time.",
          ),
          Typography.Blockquote(h).children(
            '"After all," said the old woman, "the road remembers everyone."',
          ),
          Typography.Lead(h).children('A modal dialog that is open and waiting for a reply.'),
          Typography.Large(h).children('Are you absolutely sure?'),
          Typography.Small(h).children('Email address'),
          Typography.Muted(h).children('Enter your email address.'),
          Typography.P(h).children(
            'Run ',
            Typography.InlineCode(h).children('bun run dev'),
            ' to start the server.',
          ),
          Typography.Code(h).children('const greeting = "hello"\nconsole.log(greeting)'),
        ),
  } satisfies Record<
    Exclude<GalleryName, 'aspect-ratio' | 'button-link' | 'sidebar-group-label' | 'separator'>,
    () => unknown
  >;
}
