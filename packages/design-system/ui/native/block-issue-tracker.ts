import { defaultIssues, issueDotColors } from '@repo/design-system/ui/block-issue-tracker-data';
import type { BlockIssueTrackerOptions } from '@repo/design-system/ui/block-issue-tracker-options';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Avatar } from '@repo/design-system/ui/native/avatar';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export function BlockIssueTracker<M>(h: ThemedH<M>, options: BlockIssueTrackerOptions = {}) {
  const { theme } = h.reads;
  const sp = nativeMetrics.spacing;
  const issues = options.issues ?? defaultIssues;

  return h.view
    .prop('role', 'table')
    .prop('accessible', true)
    .prop('accessibilityLabel', 'Issues')
    .style({ width: '100%', flexDirection: 'column' })
    .children(
      ...issues.map((issue) => {
        const done = issue.status === 'Done';
        const dotColor =
          issue.tone === 'muted' ? theme.fgMuted : nativeColor(issueDotColors[issue.tone]);

        return h.view
          .key(issue.key)
          .prop('role', 'row')
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            paddingVertical: 8.5,
            paddingHorizontal: sp * 1.5,
            gap: sp * 2,
          })
          .children(
            h.view
              .prop('role', 'cell')
              .style({
                width: 72,
                flexDirection: 'row',
                alignItems: 'center',
                gap: sp * 3,
              })
              .children(
                h.view.style({
                  width: sp * 2,
                  height: sp * 2,
                  borderRadius: nativeMetrics.radiusPill,
                  backgroundColor: dotColor,
                  opacity: issue.tone === 'muted' ? 0.6 : 1,
                }),
                h.text
                  .style({
                    fontFamily: nativeMetrics.monoFamily,
                    fontSize: 11,
                    color: theme.fgMuted,
                  })
                  .children(issue.key),
              ),
            h.view
              .prop('role', 'cell')
              .style({ flex: 1, minWidth: 0, paddingHorizontal: sp })
              .children(
                h.text
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: 13,
                    color: done ? theme.fgMuted : theme.fg,
                    ...(done ? { textDecorationLine: 'line-through' } : {}),
                  })
                  .children(issue.title),
              ),
            h.view
              .prop('role', 'cell')
              .style({ width: 84, alignItems: 'flex-end' })
              .children(
                h.text
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: 11,
                    color: theme.fgMuted,
                  })
                  .children(issue.status),
              ),
            h.view
              .prop('role', 'cell')
              .style({ width: 24, alignItems: 'flex-end' })
              .children(
                Avatar(h, {
                  key: `${options.key ?? 'issue'}-avatar-${issue.key}`,
                  view: (a) =>
                    a
                      .root()
                      .style({
                        width: 18,
                        height: 18,
                        borderRadius: nativeMetrics.radiusPill,
                        backgroundColor: theme.accent,
                        alignItems: 'center',
                        justifyContent: 'center',
                      })
                      .children(
                        a
                          .fallback()
                          ?.style({
                            fontFamily: nativeMetrics.fontFamily,
                            fontSize: 10,
                            fontWeight: '600',
                            color: theme.onAccent,
                          })
                          .children(issue.assignee),
                      ),
                }),
              ),
          );
      }),
    );
}
