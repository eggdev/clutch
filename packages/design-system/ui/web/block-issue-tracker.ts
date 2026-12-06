import { defaultIssues, issueDotColors } from '@repo/design-system/ui/block-issue-tracker-data';
import type { BlockIssueTrackerOptions } from '@repo/design-system/ui/block-issue-tracker-options';
import { Avatar } from '@repo/design-system/ui/web/avatar';
import { blockIssueTrackerWeb as web } from '@repo/design-system/ui/web/internal/block-issue-tracker.stylex';
import { Table, TableBody, TableCell, TableRow } from '@repo/design-system/ui/web/table';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

export function BlockIssueTracker<M>(h: Html.H<M>, options: BlockIssueTrackerOptions = {}) {
  const issues = options.issues ?? defaultIssues;
  const tableClass = [css(web.table), options.className].filter(Boolean).join(' ');

  return Table(h, { className: tableClass })
    .attr('aria-label', 'Issues')
    .children(
      TableBody(h).children(
        ...issues.map((issue) => {
          const done = issue.status === 'Done';
          const dotColor = issue.tone === 'muted' ? undefined : issueDotColors[issue.tone];
          return TableRow(h, { className: css(web.row) })
            .key(issue.key)
            .children(
              TableCell(h, { className: css(web.keyCell) }).children(
                h.div.class(css(web.keyWrap)).children(
                  h.span
                    .class(css(web.dot, issue.tone === 'muted' && web.dotMuted))
                    .style(dotColor === undefined ? {} : { backgroundColor: dotColor })
                    .attr('aria-hidden', 'true'),
                  h.span.class(css(web.keyText)).children(issue.key),
                ),
              ),
              TableCell(h, { className: css(web.titleCell) }).children(
                h.span.class(css(web.title, done && web.titleDone)).children(issue.title),
              ),
              TableCell(h, { className: css(web.statusCell) }).children(issue.status),
              TableCell(h, { className: css(web.avatarCell) }).children(
                Avatar(h, {
                  key: `${options.key ?? 'issue'}-avatar-${issue.key}`,
                  view: (a) =>
                    a
                      .root({ className: css(web.avatarRoot) })
                      .children(
                        a
                          .fallback({ className: css(web.avatarFallback) })
                          ?.children(issue.assignee),
                      ),
                }),
              ),
            );
        }),
      ),
    );
}
